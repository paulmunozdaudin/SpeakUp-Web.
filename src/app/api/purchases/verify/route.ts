import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { signPass } from "@/services/billing/entitlement";
import {
  StoreNotConfigured,
  verifyReceipt,
  type Store,
  type StoreReceipt,
  type VerifiedPurchase,
} from "@/services/billing/store-verify";

export const runtime = "nodejs";

const MAX_RECEIPTS = 10;

interface ProfileRow {
  subscription_status: string | null;
  current_period_end: string | null;
  lemonsqueezy_subscription_id: string | null;
  store: Store | null;
  store_id: string | null;
}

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

  const supabase = await getSupabaseServerClient();
  const user = (await supabase?.auth.getUser())?.data.user ?? null;
  const admin = getSupabaseAdminClient();

  let profile: ProfileRow | null = null;
  if (user && admin) {
    const { data } = await admin
      .from("profiles")
      .select("subscription_status, current_period_end, lemonsqueezy_subscription_id, store, store_id")
      .eq("id", user.id)
      .maybeSingle();
    profile = (data as ProfileRow | null) ?? null;
  }

  // The account's own saved purchase is checked again too (renewals,
  // cancellations), unless this phone sent it already.
  if (profile?.store && profile.store_id && !receipts.some((r) => (r.purchaseToken ?? r.transactionId) === profile!.store_id)) {
    receipts.push(
      profile.store === "google"
        ? { store: "google", purchaseToken: profile.store_id }
        : { store: "apple", transactionId: profile.store_id },
    );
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

  let saved = false;
  if (user && admin) {
    if (best) {
      if (best.active) {
        // The same subscription on another account moves here.
        await admin
          .from("profiles")
          .update({ store: null, store_plan: null, store_id: null, subscription_status: "free", current_period_end: null })
          .eq("store_id", best.storeId)
          .neq("id", user.id)
          .is("lemonsqueezy_subscription_id", null);
        await admin
          .from("profiles")
          .update({ store: null, store_plan: null, store_id: null })
          .eq("store_id", best.storeId)
          .neq("id", user.id);
      }
      // Premium bought on the website (Lemon Squeezy) is kept up to date by
      // its own webhook: an app purchase never changes it.
      const keepWebPlan = profile?.subscription_status === "pro" && Boolean(profile.lemonsqueezy_subscription_id);
      const ownsIt = best.active || profile?.store_id === best.storeId;
      if (ownsIt) {
        const { error } = await admin
          .from("profiles")
          .update({
            store: best.store,
            store_plan: best.plan,
            store_id: best.storeId,
            ...(keepWebPlan ? {} : { subscription_status: best.active ? "pro" : "free", current_period_end: best.expiresAt }),
          })
          .eq("id", user.id);
        if (error) console.error("[purchases/verify] profile update failed:", error.message);
        saved = !error;
      }
    }
  }

  return NextResponse.json({
    active: Boolean(best?.active),
    plan: best?.plan ?? null,
    expiresAt: best?.expiresAt ?? null,
    store: best?.store ?? null,
    saved,
    pass: best?.active && best.expiresAt ? signPass({ store: best.store, storeId: best.storeId, exp: Date.parse(best.expiresAt) }) : null,
  });
}
