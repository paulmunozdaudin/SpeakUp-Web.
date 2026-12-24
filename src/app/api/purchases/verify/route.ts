import { after, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { getSessionUser } from "@/lib/firebase/session";
import { clientAddress, overLimit, tooManyRequests } from "@/services/rate-limit";
import { signPass } from "@/services/billing/entitlement";
import { reportPurchase } from "@/services/billing/revenuecat";
import { getSubscription, savePurchase } from "@/services/billing/subscriptions";
import {
  StoreNotConfigured,
  verifyReceipt,
  verifySaved,
  type Store,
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
    const text = (v: unknown, max = 4096) => (typeof v === "string" && v.length > 0 && v.length < max ? v : undefined);
    if (r?.store === "google" && text(r.purchaseToken)) {
      out.push({ store: "google", purchaseToken: text(r.purchaseToken), productId: text(r.productId) });
    } else if (r?.store === "apple" && text(r.signedTransaction, 20_000)) {
      out.push({ store: "apple", signedTransaction: text(r.signedTransaction, 20_000), productId: text(r.productId) });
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
 * POST /api/purchases/verify  { receipts: [{ store, purchaseToken | signedTransaction, productId }] }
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

  // checkRevoked: a session of an account deleted from another phone is nobody.
  const user = getAdminDb() ? await getSessionUser(request, { checkRevoked: true }) : null;
  if (!user && receipts.length === 0) {
    return NextResponse.json({ active: false, plan: null, expiresAt: null, store: null, saved: false, pass: null });
  }
  // Generous: many phones share one address on a mobile network.
  if (await overLimit("verify", user?.id ?? clientAddress(request), user ? 40 : 120, 600)) return tooManyRequests();
  const saved = user ? await getSubscription(user.id) : null;

  let notConfigured = false;
  let failed = 0;
  const found: VerifiedPurchase[] = [];
  const check = async (store: Store, answer: () => Promise<VerifiedPurchase | null>) => {
    try {
      const purchase = await answer();
      if (purchase) found.push(purchase);
    } catch (error) {
      if (error instanceof StoreNotConfigured) notConfigured = true;
      else failed++;
      console.error("[purchases/verify]", store, error instanceof Error ? error.message : error);
    }
  };
  for (const receipt of receipts) await check(receipt.store, () => verifyReceipt(receipt));
  // The account's own saved purchase is checked again too (renewals,
  // cancellations), unless this phone sent it already.
  const { store: savedStore, purchaseId: savedId } = saved ?? {};
  if (savedId && !found.some((purchase) => purchase.storeId === savedId) && (savedStore === "google" || savedStore === "apple")) {
    await check(savedStore, () => verifySaved(savedStore, savedId));
  }

  // RevenueCat's charts, once the phone has its answer: it can neither slow
  // down nor break a purchase.
  after(() => Promise.all(found.map(reportPurchase)));

  const best = found.reduce<VerifiedPurchase | null>(better, null);
  // Without an active purchase among the answers, one that is missing
  // could be the active one: nothing is taken away on a guess.
  if (!best?.active && notConfigured) return NextResponse.json({ error: "store-not-configured" }, { status: 503 });
  // The store could not be reached: change nothing, the app tries again later.
  if (!best?.active && failed > 0) return NextResponse.json({ error: "store-unreachable" }, { status: 502 });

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
    pass: best?.active ? signPass({ store: best.store, storeId: best.storeId }) : null,
  });
}
