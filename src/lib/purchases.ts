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
}

const STORE_READY_KEY = "eloq-store-ready";

/** Whether this build of the app can actually sell Premium (the App Store
 *  returned the products the last time it was asked). The free limit for
 *  guests only applies when it can — never a wall without a door. */
export function isStoreReady(): boolean {
  try {
    return window.localStorage.getItem(STORE_READY_KEY) === "1";
  } catch {
    return false;
  }
}

function setStoreReady(ready: boolean) {
  try {
    if (ready) window.localStorage.setItem(STORE_READY_KEY, "1");
    else window.localStorage.removeItem(STORE_READY_KEY);
  } catch {
    // Storage unavailable: treated as not ready.
  }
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
      if (plan) result[plan] = { price: product.price, priceString: product.priceString };
    }
    const found = Object.keys(result).length > 0;
    setStoreReady(found);
    return found ? result : null;
  } catch {
    setStoreReady(false);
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
