import { cancelSubscription, getSubscription } from "@lemonsqueezy/lemonsqueezy.js";
import { ensureLemonSqueezyConfigured } from "./client";

/** Stops a website subscription from charging again. Fine when it had
 *  already ended or no longer exists; throws when it could not be done. */
export async function cancelWebSubscription(id: string): Promise<void> {
  if (!ensureLemonSqueezyConfigured()) throw new Error("Lemon Squeezy is not configured");
  const found = await getSubscription(id);
  if (found.statusCode === 404) return;
  const status = found.data?.data.attributes.status;
  if (status === "cancelled" || status === "expired") return;
  const { error } = await cancelSubscription(id);
  if (error) throw error;
}
