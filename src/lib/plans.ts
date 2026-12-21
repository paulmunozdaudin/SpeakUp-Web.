/**
 * Eloq Premium: the three ways to pay for it.
 *
 * There are no prices in the code, on purpose. They are set only in the
 * stores and read from there at runtime:
 * - in the apps, from App Store Connect / Google Play (lib/purchases.ts);
 * - on the website, from Lemon Squeezy (lib/lemonsqueezy/prices.ts).
 * When a price can't be read, that plan is not shown: never a made-up one.
 */

export const PLAN_IDS = ["yearly", "monthly", "weekly"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export interface Plan {
  /** Billing periods of this plan in one year. */
  periodsPerYear: number;
  /** Auto-renewable subscription id in App Store Connect. */
  appleProductId: string;
}

export const PLANS: Record<PlanId, Plan> = {
  weekly: { periodsPerYear: 52, appleProductId: "com.eloqoral.app.premium.weekly" },
  monthly: { periodsPerYear: 12, appleProductId: "com.eloqoral.app.premium.monthly" },
  yearly: { periodsPerYear: 1, appleProductId: "com.eloqoral.app.premium.yearly" },
};

/** The plan highlighted and preselected on the paywall. */
export const DEFAULT_PLAN: PlanId = "yearly";

/** Practices a free user can do, ever: the first one (the tutorial leads
 *  into it). After that, practising takes Premium. Everything counts —
 *  challenges, presentations, interviews and exams. */
export const FREE_PRACTICES = 1;

/** Results saved from this moment on show only the score to free users;
 *  the full analysis takes Premium. Earlier results stay open, as they
 *  were when they were made. */
export const LOCKED_RESULTS_FROM = Date.parse("2026-12-06T21:00:00Z");

/** Whether this result's full analysis is for Premium only. */
export function isResultLockable(session: { createdAt: string }): boolean {
  return Date.parse(session.createdAt) >= LOCKED_RESULTS_FROM;
}

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && (PLAN_IDS as readonly string[]).includes(value);
}

export function planForAppleProduct(productId: string): PlanId | null {
  return PLAN_IDS.find((id) => PLANS[id].appleProductId === productId) ?? null;
}

const LOCALE_TAGS = { es: "es-ES", fr: "fr-FR", en: "en-IE" } as const;

/** An amount in the given currency (the store's own, in the apps). */
export function formatPrice(amount: number, locale: keyof typeof LOCALE_TAGS, currency = "EUR"): string {
  try {
    return new Intl.NumberFormat(LOCALE_TAGS[locale], { style: "currency", currency }).format(amount);
  } catch {
    return new Intl.NumberFormat(LOCALE_TAGS[locale], { style: "currency", currency: "EUR" }).format(amount);
  }
}

/* The store's prices (App Store / Google Play), as the app last loaded them.
 * In the apps these are the real prices: whatever is set in App Store
 * Connect or Play Console shows up everywhere without a code change. */
export const STORE_PRICES_KEY = "eloq-store-prices";

export type StoredPrices = Partial<Record<PlanId, { price: number; currency?: string }>>;

/** The website's prices as Lemon Squeezy has them (see /api/lemonsqueezy/checkout). */
export type WebPrices = Partial<Record<PlanId, { price: number; currency: string }>>;

/* The website's prices, as the website last loaded them from Lemon Squeezy. */
export const WEB_PRICES_KEY = "eloq-web-prices";

export function storedStorePrices(): StoredPrices | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORE_PRICES_KEY);
    return raw ? (JSON.parse(raw) as StoredPrices) : null;
  } catch {
    return null;
  }
}

function storedWebPrices(): WebPrices | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WEB_PRICES_KEY);
    return raw ? (JSON.parse(raw) as WebPrices) : null;
  } catch {
    return null;
  }
}

/** "From X a week": the yearly plan per week, at the price last read from
 *  the store (apps) or from Lemon Squeezy (website). Null while no price
 *  is known: then no price is shown at all. */
export function lowestWeeklyPrice(locale: keyof typeof LOCALE_TAGS, native: boolean): string | null {
  const yearly = (native ? storedStorePrices() : storedWebPrices())?.yearly;
  if (!yearly || !(yearly.price > 0)) return null;
  return formatPrice(pricePerWeek(yearly.price, "yearly"), locale, yearly.currency ?? "EUR");
}

/** The line under "Premium" (Home, Settings, Profile): "from X a week"
 *  once a real price is known, without a price otherwise. */
export function premiumHint(
  texts: { profileHint: string; profileHintNoPrice: string },
  locale: keyof typeof LOCALE_TAGS,
): string {
  const native = typeof window !== "undefined" && Boolean((window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
  const price = lowestWeeklyPrice(locale, native);
  return price ? texts.profileHint.replace("{price}", price) : texts.profileHintNoPrice;
}

/** What a plan costs per week, to compare them at a glance. */
export function pricePerWeek(price: number, plan: PlanId): number {
  return (price * PLANS[plan].periodsPerYear) / 52;
}

/** How much cheaper a plan is than paying week by week, as a whole percent. */
export function savingVsWeekly(price: number, plan: PlanId, weeklyPrice: number): number {
  if (plan === "weekly" || weeklyPrice <= 0) return 0;
  return Math.max(0, Math.round((1 - pricePerWeek(price, plan) / weeklyPrice) * 100));
}
