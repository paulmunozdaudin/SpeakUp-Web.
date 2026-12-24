import { createHash } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { PLANS } from "@/lib/plans";
import type { Store, VerifiedPurchase } from "@/services/billing/store-verify";

/**
 * Tells RevenueCat about each app purchase our server has checked, so its
 * charts show trials, renewals and income in one place. Server only.
 *
 * RevenueCat only watches. Who has Premium is still decided by our own
 * check with Apple and Google (store-verify): if RevenueCat is down, wrong
 * or removed, nobody loses anything.
 *
 * Vercel environment variables. Without the one for a store, nothing is
 * sent for that store:
 * - REVENUECAT_APPLE_KEY: public key of the App Store app ("appl_…").
 * - REVENUECAT_GOOGLE_KEY: public key of the Play Store app ("goog_…").
 *
 * After the first time, renewals and cancellations reach RevenueCat from
 * the stores themselves (their server notifications).
 */

const API = "https://api.revenuecat.com/v1/receipts";
const TIMEOUT_MS = 10_000;

const STORES: Record<Store, { platform: string; key: () => string | undefined }> = {
  apple: { platform: "ios", key: () => process.env.REVENUECAT_APPLE_KEY?.trim() },
  google: { platform: "android", key: () => process.env.REVENUECAT_GOOGLE_KEY?.trim() },
};

/** RevenueCat's name for the buyer: a code made from the purchase, the same
 *  one that names it in our `purchases` collection. Not the account, e-mail
 *  or name: many people pay before having an account, and RevenueCat
 *  doesn't need to know who they are. */
function customerId(purchase: VerifiedPurchase): string {
  return createHash("sha256").update(`${purchase.store}:${purchase.storeId}`).digest("hex");
}

/**
 * Sends one purchase, unless RevenueCat already has it (the apps check
 * their purchases each time they open). Never throws: a failure is only
 * logged, and the next opening of the app tries again.
 */
export async function reportPurchase(purchase: VerifiedPurchase): Promise<void> {
  const { platform, key } = STORES[purchase.store];
  const apiKey = key();
  if (!apiKey || !purchase.plan || !purchase.proof) return;
  try {
    const id = customerId(purchase);
    const sent = getAdminDb()?.collection("revenuecat").doc(id);
    if ((await sent?.get())?.exists) return;

    const response = await fetch(API, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "X-Platform": platform },
      body: JSON.stringify({ app_user_id: id, fetch_token: purchase.proof, product_id: PLANS[purchase.plan].appleProductId }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { code?: number; message?: string } | null;
      throw new Error([response.status, body?.code, body?.message].filter(Boolean).join(" "));
    }
    // Only the code and the time: nothing about the person.
    await sent?.set({ at: Timestamp.now() });
  } catch (error) {
    console.error("[revenuecat]", purchase.store, error instanceof Error ? error.message : error);
  }
}
