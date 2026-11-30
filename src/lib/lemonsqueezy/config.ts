/**
 * Lemon Squeezy environment configuration.
 * Billing degrades gracefully when Lemon Squeezy isn't configured: upgrade
 * buttons are hidden/disabled instead of the app crashing, mirroring how
 * Supabase and OpenAI are handled elsewhere.
 */

import type { PlanId } from "@/lib/plans";

export const LEMONSQUEEZY_API_KEY = process.env.LEMONSQUEEZY_API_KEY ?? "";
export const LEMONSQUEEZY_STORE_ID = process.env.LEMONSQUEEZY_STORE_ID ?? "";
export const LEMONSQUEEZY_WEBHOOK_SECRET =
  process.env.LEMONSQUEEZY_WEBHOOK_SECRET ?? "";
/** One Lemon Squeezy variant per Premium plan. The monthly one falls back
 *  to the original single "Pro" variant, so the existing setup keeps
 *  working until the weekly and yearly variants are created. */
export const LEMONSQUEEZY_VARIANT_IDS: Record<PlanId, string> = {
  weekly: process.env.LEMONSQUEEZY_VARIANT_ID_WEEKLY ?? "",
  monthly:
    process.env.LEMONSQUEEZY_VARIANT_ID_MONTHLY ??
    process.env.LEMONSQUEEZY_VARIANT_ID_PRO ??
    "",
  yearly: process.env.LEMONSQUEEZY_VARIANT_ID_YEARLY ?? "",
};

export const isLemonSqueezyConfigured =
  LEMONSQUEEZY_API_KEY.length > 0 &&
  LEMONSQUEEZY_STORE_ID.length > 0 &&
  Object.values(LEMONSQUEEZY_VARIANT_IDS).some((id) => id.length > 0);
