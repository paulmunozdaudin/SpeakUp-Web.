"use client";

/**
 * In-app purchases for the native iOS app (StoreKit, through the
 * @capgo/native-purchases plugin). Apple requires subscriptions sold inside
 * an iOS app to go through it — the website keeps using Lemon Squeezy.
 *
 * The entitlement is kept on the device: StoreKit is asked which
 * subscription is active (at launch and after every purchase or restore)
 * and the answer is cached in localStorage, so the rest of the app can
 * check it synchronously. It follows the Apple ID, not the Eloq account,
 * so guests can subscribe too and "Restore purchases" brings it back on a
 * new device.
 */

import { isNativeApp } from "@/lib/native";
import { PLAN_IDS, PLANS, planForAppleProduct, type PlanId } from "@/lib/plans";

const STORAGE_KEY = "eloq-premium";
export const PREMIUM_CHANGE_EVENT = "eloq-premium-change";

export interface DevicePremium {
  plan: PlanId;
  /** ISO date the current period ends; null when the store didn't say. */
  expiresAt: string | null;
}

export interface StoreProduct {
  price: number;
  priceString: string;
  /** Length of the free trial this Apple ID can still get on this plan
   *  (an introductory offer set up in App Store Connect); absent when there
   *  is none or it was already used. */
  trialDays?: number;
}

const DAYS_PER_UNIT = { day: 1, week: 7, month: 30, year: 365 } as const;
/** StoreKit's numeric units, for builds that don't send unitString. */
const UNIT_NAMES = ["day", "week", "month", "year"] as const;

interface IntroOffer {
  price: number;
  paymentMode: number;
  numberOfPeriods: number;
  subscriptionPeriod: { numberOfUnits: number; unit: number; unitString?: string };
}

/** Days of free trial in an introductory offer, or undefined when the
 *  offer isn't a free trial (or there's none). */
function freeTrialDays(offer: IntroOffer | null | undefined, ineligible: boolean): number | undefined {
  // paymentMode 2 = free trial (StoreKit); a price of 0 means the same.
  if (!offer || ineligible || (offer.paymentMode !== 2 && offer.price !== 0)) return undefined;
  const unit = (offer.subscriptionPeriod.unitString ?? UNIT_NAMES[offer.subscriptionPeriod.unit]) as
    | keyof typeof DAYS_PER_UNIT
    | undefined;
  if (!unit || !(unit in DAYS_PER_UNIT)) return undefined;
  const days = offer.subscriptionPeriod.numberOfUnits * DAYS_PER_UNIT[unit] * Math.max(1, offer.numberOfPeriods);
  return days > 0 ? days : undefined;
}

function write(value: DevicePremium | null) {
  try {
    if (value) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage unavailable: premium is simply re-checked on next launch.
  }
  window.dispatchEvent(new Event(PREMIUM_CHANGE_EVENT));
}

/** The subscription bought on this device's Apple ID, if still active. */
export function getDevicePremium(): DevicePremium | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as DevicePremium;
    // A day of slack: renewals are confirmed the next time the app opens.
    if (value.expiresAt && new Date(value.expiresAt).getTime() + 86_400_000 < Date.now()) return null;
    return value;
  } catch {
    return null;
  }
}

async function plugin() {
  const { NativePurchases, PURCHASE_TYPE } = await import("@capgo/native-purchases");
  return { NativePurchases, PURCHASE_TYPE };
}

/** Prices as the App Store reports them, per plan. Null when the store
 *  has none of the products (not set up yet, or no connection). */
export async function loadStoreProducts(): Promise<Partial<Record<PlanId, StoreProduct>> | null> {
  if (!isNativeApp()) return null;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await plugin();
    const { products } = await NativePurchases.getProducts({
      productIdentifiers: PLAN_IDS.map((id) => PLANS[id].appleProductId),
      productType: PURCHASE_TYPE.SUBS,
    });
    const result: Partial<Record<PlanId, StoreProduct>> = {};
    for (const product of products) {
      const plan = planForAppleProduct(product.identifier);
      if (!plan) continue;
      // introEligibility 1 = this Apple ID already used its trial.
      const trialDays = freeTrialDays(product.introductoryPrice as IntroOffer | null, product.introEligibility === 1);
      result[plan] = { price: product.price, priceString: product.priceString, ...(trialDays ? { trialDays } : {}) };
    }
    return Object.keys(result).length > 0 ? result : null;
  } catch {
    return null;
  }
}

/** Asks StoreKit what is active right now and updates the cached answer.
 *  On failure the cache is left as it was. */
export async function syncDevicePremium(): Promise<DevicePremium | null> {
  if (!isNativeApp()) return null;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await plugin();
    const { purchases } = await NativePurchases.getPurchases({
      productType: PURCHASE_TYPE.SUBS,
      onlyCurrentEntitlements: true,
    });
    const active = purchases
      .filter((t) => planForAppleProduct(t.productIdentifier) && !t.revocationDate && t.isActive !== false)
      .sort((a, b) => (b.expirationDate ?? "").localeCompare(a.expirationDate ?? ""))[0];
    const value: DevicePremium | null = active
      ? { plan: planForAppleProduct(active.productIdentifier)!, expiresAt: active.expirationDate ?? null }
      : null;
    write(value);
    return value;
  } catch {
    return getDevicePremium();
  }
}

export type PurchaseOutcome = "purchased" | "cancelled" | "failed";

/** Opens Apple's purchase sheet for a plan. */
export async function purchasePlan(plan: PlanId): Promise<PurchaseOutcome> {
  if (!isNativeApp()) return "failed";
  try {
    const { NativePurchases, PURCHASE_TYPE } = await plugin();
    const transaction = await NativePurchases.purchaseProduct({
      productIdentifier: PLANS[plan].appleProductId,
      productType: PURCHASE_TYPE.SUBS,
    });
    // Unlock straight away; the sync below then confirms it with StoreKit.
    write({ plan, expiresAt: transaction.expirationDate ?? null });
    void syncDevicePremium();
    return "purchased";
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return /cancel/i.test(message) ? "cancelled" : "failed";
  }
}

/** "Restore purchases": re-reads the Apple ID's subscriptions. Resolves to
 *  whether an active one was found. */
export async function restorePurchases(): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    const { NativePurchases } = await plugin();
    await NativePurchases.restorePurchases();
  } catch {
    // Fall through: the sync below still reports what StoreKit knows.
  }
  return (await syncDevicePremium()) !== null;
}

/** Apple's own screen to change or cancel the subscription. */
export async function manageSubscription(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const { NativePurchases } = await plugin();
    await NativePurchases.manageSubscriptions();
  } catch {
    // Not available (e.g. simulator): nothing useful to show.
  }
}
