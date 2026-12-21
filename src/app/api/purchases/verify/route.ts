import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { getSessionUser } from "@/lib/firebase/session";
import { signPass } from "@/services/billing/entitlement";
import { getSubscription, savePurchase } from "@/services/billing/subscriptions";
import {
  StoreNotConfigured,
  verifyReceipt,
  type StoreReceipt,
  type VerifiedPurchase,
} from "@/services/billing/store-verify";

export const runtime = "nodejs";

const MAX_RECEIPTS = 10;

function cleanReceipts(value: unknown): StoreReceipt[] {
  if (!Array.isArray(value)) return [];
  const out: StoreReceipt[] = [];
  for (const item of value.slice(0, MAX_RECEIPTS)) {
    const r = item as Record<string, unknown>;
    const text = (v: unknown) => (typeof v === "string" && v.length > 0 && v.length < 4096 ? v : undefined);
    if (r?.store === "google" && text(r.purchaseToken)) {
      out.push({ store: "google", purchaseToken: text(r.purchaseToken), productId: text(r.productId) });
    } else if (r?.store === "apple" && text(r.transactionId)) {
      out.push({ store: "apple", transactionId: text(r.transactionId), productId: text(r.productId) });
    }
  }
  return out;
}

function better(a: VerifiedPurchase | null, b: VerifiedPurchase | null): VerifiedPurchase | null {
  if (!a) return b;
  if (!b) return a;
  if (a.active !== b.active) return a.active ? a : b;
  return (a.expiresAt ?? "") >= (b.expiresAt ?? "") ? a : b;
}

/**
 * POST /api/purchases/verify  { receipts: [{ store, purchaseToken | transactionId, productId }] }
 *
 * The apps call this after a purchase, after "Restore purchases" and each
 * time they open. Each proof is checked directly with Google Play or the
 * App Store; the phone's word is never taken. When someone is signed in,
 * the answer is saved on their account (Premium, until when, which store,
 * which plan), so any phone they sign in on — Android or iPhone — sees it.
 * With no receipts, a signed-in account's saved purchase is checked again.
 *
 * Answers { active, plan, expiresAt, store, pass }: pass lets the app use
 * the voice analysis before an account exists (see billing/entitlement).
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { receipts?: unknown } | null;
  const receipts = cleanReceipts(body?.receipts);

  const user = getAdminDb() ? await getSessionUser(request) : null;
  const saved = user ? await getSubscription(user.id) : null;

  // The account's own saved purchase is checked again too (renewals,
  // cancellations), unless this phone sent it already.
  const savedId = saved?.purchaseId;
  if (savedId && !receipts.some((r) => (r.purchaseToken ?? r.transactionId) === savedId)) {
    if (saved.store === "google") receipts.push({ store: "google", purchaseToken: savedId });
    if (saved.store === "apple") receipts.push({ store: "apple", transactionId: savedId });
  }

  let best: VerifiedPurchase | null = null;
  let notConfigured = false;
  let failed = 0;
  for (const receipt of receipts) {
    try {
      best = better(best, await verifyReceipt(receipt));
    } catch (error) {
      if (error instanceof StoreNotConfigured) notConfigured = true;
      else failed++;
      console.error("[purchases/verify]", receipt.store, error instanceof Error ? error.message : error);
    }
  }
  if (!best && notConfigured) return NextResponse.json({ error: "store-not-configured" }, { status: 503 });
  // The store could not be reached: change nothing, the app tries again later.
  if (!best && failed > 0) return NextResponse.json({ error: "store-unreachable" }, { status: 502 });

  let onAccount = false;
  if (user && best) {
    try {
      onAccount = await savePurchase(user.id, {
        pro: best.active,
        expiresAt: best.expiresAt,
        store: best.store,
        plan: best.plan,
        purchaseId: best.storeId,
      });
    } catch (error) {
      console.error("[purchases/verify] saving failed:", error instanceof Error ? error.message : error);
    }
  }

  return NextResponse.json({
    active: Boolean(best?.active),
    plan: best?.plan ?? null,
    expiresAt: best?.expiresAt ?? null,
    store: best?.store ?? null,
    saved: onAccount,
    pass: best?.active && best.expiresAt ? signPass({ store: best.store, storeId: best.storeId, exp: Date.parse(best.expiresAt) }) : null,
  });
}
