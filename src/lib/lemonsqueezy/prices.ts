import { getStore, getVariant } from "@lemonsqueezy/lemonsqueezy.js";
import { ensureLemonSqueezyConfigured } from "./client";
import { LEMONSQUEEZY_STORE_ID, LEMONSQUEEZY_VARIANT_IDS } from "./config";
import { PLAN_IDS, type PlanId } from "@/lib/plans";

export interface WebPrices {
  /** ISO code of the Lemon Squeezy store's currency. */
  currency: string;
  /** Price per billing period, in that currency (not cents). */
  prices: Partial<Record<PlanId, number>>;
}

/** Kept for a few minutes per server instance, so every page view doesn't
 *  ask Lemon Squeezy. A price changed there shows up within that time. */
const CACHE_MS = 10 * 60 * 1000;
let cached: { at: number; value: WebPrices } | null = null;

/**
 * The website's prices, read from Lemon Squeezy: the price of each plan's
 * variant and the store's currency. They are never written in the code —
 * change them in Lemon Squeezy. Null when Lemon Squeezy isn't set up or
 * doesn't answer.
 */
export async function getWebPrices(): Promise<WebPrices | null> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  if (!ensureLemonSqueezyConfigured()) return null;
  try {
    const [store, ...variants] = await Promise.all([
      getStore(LEMONSQUEEZY_STORE_ID),
      ...PLAN_IDS.map((plan) =>
        LEMONSQUEEZY_VARIANT_IDS[plan] ? getVariant(LEMONSQUEEZY_VARIANT_IDS[plan]) : Promise.resolve(null),
      ),
    ]);
    const currency = store.data?.data.attributes.currency;
    if (!currency) return cached?.value ?? null;
    const prices: WebPrices["prices"] = {};
    PLAN_IDS.forEach((plan, index) => {
      const cents = variants[index]?.data?.data.attributes.price;
      if (typeof cents === "number" && cents > 0) prices[plan] = cents / 100;
    });
    if (Object.keys(prices).length === 0) return cached?.value ?? null;
    const value = { currency, prices };
    cached = { at: Date.now(), value };
    return value;
  } catch {
    return cached?.value ?? null;
  }
}
