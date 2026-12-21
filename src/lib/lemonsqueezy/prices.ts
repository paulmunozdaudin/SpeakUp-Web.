import { getStore, getVariant, listPrices } from "@lemonsqueezy/lemonsqueezy.js";
import { ensureLemonSqueezyConfigured } from "./client";
import { LEMONSQUEEZY_STORE_ID, LEMONSQUEEZY_VARIANT_IDS } from "./config";
import { PLAN_IDS, type PlanId, type WebPrices } from "@/lib/plans";

/**
 * The website's prices, read from Lemon Squeezy: whatever is set on each
 * plan's variant there is what the website shows. Nothing is written in
 * the code, so a price changed in Lemon Squeezy shows up on its own (within
 * the cache time below). A plan whose price can't be read is left out, and
 * the website then doesn't offer it: it never shows a made-up price.
 *
 * Server-only (uses LEMONSQUEEZY_API_KEY).
 */

const CACHE_MS = 10 * 60 * 1000;
let cache: { at: number; prices: WebPrices } | null = null;
let pending: Promise<WebPrices> | null = null;

/** Current price of a variant in cents: its newest price object, or the
 *  variant's own price for stores without the newer price model. */
async function variantCents(variantId: string): Promise<number | null> {
  const { data: list } = await listPrices({ filter: { variantId }, page: { size: 10 } });
  const newest = list?.data
    .slice()
    .sort((a, b) => b.attributes.created_at.localeCompare(a.attributes.created_at))[0];
  const fromPrice = newest?.attributes.unit_price;
  if (typeof fromPrice === "number" && fromPrice > 0) return fromPrice;
  const { data: variant } = await getVariant(variantId);
  const fromVariant = variant?.data.attributes.price;
  return typeof fromVariant === "number" && fromVariant > 0 ? fromVariant : null;
}

async function load(): Promise<WebPrices> {
  if (!ensureLemonSqueezyConfigured()) return {};
  const { data: store } = await getStore(LEMONSQUEEZY_STORE_ID);
  const currency = store?.data.attributes.currency;
  if (!currency) return {};
  const prices: WebPrices = {};
  await Promise.all(
    PLAN_IDS.map(async (plan: PlanId) => {
      const variantId = LEMONSQUEEZY_VARIANT_IDS[plan];
      if (!variantId) return;
      try {
        const cents = await variantCents(variantId);
        if (cents !== null) prices[plan] = { price: cents / 100, currency };
      } catch (error) {
        console.error(`[lemonsqueezy] price for ${plan} failed:`, error);
      }
    }),
  );
  return prices;
}

/** Each plan's price in Lemon Squeezy. Empty when Lemon Squeezy isn't set
 *  up or doesn't answer. */
export async function getWebPrices(): Promise<WebPrices> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.prices;
  pending ??= load()
    .then((prices) => {
      // Only a full answer is kept; a partial one is asked again next time.
      if (Object.keys(prices).length > 0) cache = { at: Date.now(), prices };
      return prices;
    })
    .catch((error) => {
      console.error("[lemonsqueezy] prices failed:", error);
      return cache?.prices ?? {};
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}
