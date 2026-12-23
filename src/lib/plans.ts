/**
 * Eloq Premium: the three ways to pay for it.
 *
 * NO PRICES LIVE IN THE CODE. In the apps every price comes from the store
 * (App Store Connect / Play Console); on the website, from Lemon Squeezy
 * (/api/lemonsqueezy/checkout). To change a price, change it there.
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

export function formatEuros(amount: number, locale: keyof typeof LOCALE_TAGS): string {
  return formatPrice(amount, locale, "EUR");
}

/** An amount in the given currency (the store's own, in the apps). */
export function formatPrice(amount: number, locale: keyof typeof LOCALE_TAGS, currency = "EUR"): string {
  try {
    return new Intl.NumberFormat(LOCALE_TAGS[locale], { style: "currency", currency }).format(amount);
  } catch {
    return new Intl.NumberFormat(LOCALE_TAGS[locale], { style: "currency", currency: "EUR" }).format(amount);
  }
}

/* The prices the app last loaded: from the store (App Store / Google Play)
 * in the apps, from Lemon Squeezy on the website. Used for the price hints
 * outside the paywall (Home, Profile, Settings). */
export const STORE_PRICES_KEY = "eloq-store-prices";

export type StoredPrices = Partial<Record<PlanId, { price: number; currency?: string }>>;

export function storedStorePrices(): StoredPrices | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORE_PRICES_KEY);
    return raw ? (JSON.parse(raw) as StoredPrices) : null;
  } catch {
    return null;
  }
}

export function rememberPrices(prices: StoredPrices) {
  if (Object.keys(prices).length === 0) return;
  try {
    window.localStorage.setItem(STORE_PRICES_KEY, JSON.stringify(prices));
  } catch {
    // Storage unavailable: the hints simply show no price.
  }
}

/** "From X a week": the yearly plan per week, at the last price loaded.
 *  Null until a price has been loaded — callers then show no price. */
export function lowestWeeklyPrice(locale: keyof typeof LOCALE_TAGS): string | null {
  const yearly = storedStorePrices()?.yearly;
  if (!yearly?.price) return null;
  return formatPrice(pricePerWeek(yearly.price, "yearly"), locale, yearly.currency ?? "EUR");
}

/** The Premium hint under a button: with "from X a week" once a price is
 *  known, without a price otherwise. */
export function premiumHint(
  premium: { profileHint: string; profileHintNoPrice: string },
  locale: keyof typeof LOCALE_TAGS,
): string {
  const price = lowestWeeklyPrice(locale);
  return price ? premium.profileHint.replace("{price}", price) : premium.profileHintNoPrice;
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

/** Below this, a saving is not worth pointing out. */
const MIN_SAVING = 0.1;

/** How much cheaper a plan is per week than the dearest of the plans on
 *  offer, as a whole percent. 0 when there is nothing worth showing. */
export function planSaving(plan: PlanId, prices: Partial<Record<PlanId, { price: number }>>): number {
  const own = prices[plan];
  if (!own) return 0;
  const dearest = Math.max(...PLAN_IDS.flatMap((id) => (prices[id] ? [pricePerWeek(prices[id].price, id)] : [])));
  const saving = dearest > 0 ? 1 - pricePerWeek(own.price, plan) / dearest : 0;
  return saving < MIN_SAVING ? 0 : Math.round(saving * 100);
}
