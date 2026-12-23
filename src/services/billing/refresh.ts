import { getSubscription, savePurchase, type AccountSubscription } from "@/services/billing/subscriptions";
import { verifySaved } from "@/services/billing/store-verify";

const DAY = 86_400_000;

/**
 * The account's subscription, asked again to Apple or Google when the last
 * answer is more than a day old: a refund then ends Premium within a day
 * even if the app is never opened again. If the store can't be reached,
 * what is saved stands. Server only.
 */
export async function getFreshSubscription(userId: string): Promise<AccountSubscription> {
  const saved = await getSubscription(userId);
  const { store, purchaseId } = saved;
  if (!saved.pro || (store !== "apple" && store !== "google") || !purchaseId || saved.savedAt + DAY > Date.now()) return saved;
  try {
    const now = await verifySaved(store, purchaseId);
    if (!now) return saved;
    await savePurchase(userId, { pro: now.active, expiresAt: now.expiresAt, store, plan: now.plan, purchaseId: now.storeId });
    return await getSubscription(userId);
  } catch (error) {
    console.error("[billing/refresh]", store, error instanceof Error ? error.message : error);
    return saved;
  }
}
