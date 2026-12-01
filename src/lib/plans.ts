/**
 * Eloq Premium: the three ways to pay for it. One place for the prices
 * shown on the website and as a fallback in the app — inside the iOS app
 * the price actually charged (and shown) is the one set for each product
 * in App Store Connect, which StoreKit reports at runtime.
 */

export const PLAN_IDS = ["yearly", "monthly", "weekly"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export interface Plan {
  /** Price in euros per billing period. */
  price: number;
  /** Billing periods of this plan in one year. */
  periodsPerYear: number;
  /** Auto-renewable subscription id in App Store Connect. */
  appleProductId: string;
}

export const PLANS: Record<PlanId, Plan> = {
  weekly: { price: 5.99, periodsPerYear: 52, appleProductId: "com.eloqoral.app.premium.weekly" },
  monthly: { price: 12.99, periodsPerYear: 12, appleProductId: "com.eloqoral.app.premium.monthly" },
  yearly: { price: 59.99, periodsPerYear: 1, appleProductId: "com.eloqoral.app.premium.yearly" },
};

/** The plan highlighted and preselected on the paywall. */
export const DEFAULT_PLAN: PlanId = "yearly";

/** Free practices per week. Everything counts — presentations, interviews,
 *  exams and challenges — except the first go at the challenge of the day,
 *  which stays free every day so the habit (and the streak) doesn't sit
 *  behind the paywall. */
export const FREE_WEEKLY_PRACTICES = 2;

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && (PLAN_IDS as readonly string[]).includes(value);
}

export function planForAppleProduct(productId: string): PlanId | null {
  return PLAN_IDS.find((id) => PLANS[id].appleProductId === productId) ?? null;
}

const LOCALE_TAGS = { es: "es-ES", fr: "fr-FR", en: "en-IE" } as const;

export function formatEuros(amount: number, locale: keyof typeof LOCALE_TAGS): string {
  return new Intl.NumberFormat(LOCALE_TAGS[locale], { style: "currency", currency: "EUR" }).format(amount);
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
