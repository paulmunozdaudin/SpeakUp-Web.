"use client";

/**
 * In-app purchases for the native iOS app. Apple requires subscriptions
 * sold inside an iOS app to go through StoreKit; the website keeps using
 * Lemon Squeezy.
 *
 * Two ways to reach the store, chosen at runtime by what the installed app
 * includes:
 *
 * - The store directly (@capgo/native-purchases): StoreKit on iPhone,
 *   Google Play Billing on Android. The entitlement follows the Apple ID /
 *   Google account and lives on the device. Apps built with this plugin
 *   always use it, so it never shares transactions with RevenueCat.
 * - RevenueCat (@revenuecat/purchases-capacitor), for a build without the
 *   plugin above, when its public key for the platform is set
 *   (NEXT_PUBLIC_REVENUECAT_IOS_KEY / NEXT_PUBLIC_REVENUECAT_ANDROID_KEY).
 *   Purchases are tied to the Eloq account (the Firebase user id is the
 *   RevenueCat app user id), so Premium follows the person to any device
 *   and to the website, and RevenueCat tells the server about every
 *   renewal, cancellation or refund (api/revenuecat/webhook).
 *
 * Either way, the answer is cached in localStorage so the rest of the app
 * can check it synchronously, and guests can subscribe too.
 */

import { Capacitor } from "@capacitor/core";
import { isNativeApp } from "@/lib/native";
import { savePass } from "@/lib/ai-access";
import { authHeaders } from "@/lib/firebase/client";
import { PLAN_IDS, PLANS, planForAppleProduct, STORE_PRICES_KEY, type PlanId, type StoredPrices } from "@/lib/plans";
import type { CustomerInfo, PurchasesStoreProduct } from "@revenuecat/purchases-capacitor";

const STORAGE_KEY = "eloq-premium";
export const PREMIUM_CHANGE_EVENT = "eloq-premium-change";

/** RevenueCat's public keys: iOS ("appl_…") and Google Play ("goog_…").
 *  They are meant to ship inside the app, so they are not secrets. Empty:
 *  RevenueCat is off on that platform. */
const REVENUECAT_IOS_KEY = process.env.NEXT_PUBLIC_REVENUECAT_IOS_KEY ?? "";
const REVENUECAT_ANDROID_KEY = process.env.NEXT_PUBLIC_REVENUECAT_ANDROID_KEY ?? "";

function revenueCatKey(): string {
  return Capacitor.getPlatform() === "android" ? REVENUECAT_ANDROID_KEY : REVENUECAT_IOS_KEY;
}

/** Our plan for a store product id. Google Play adds the base plan after a
 *  colon ("com.eloqoral.app.premium.yearly:yearly"); it is ignored. */
function planFor(productId: string | null | undefined): PlanId | null {
  return productId ? planForAppleProduct(productId.split(":")[0]) : null;
}

/** Days in an ISO 8601 period such as "P3D", "P1W" or "P1M". */
function isoDays(period: string | undefined): number | undefined {
  const match = period?.match(/^P(\d+)([DWMY])$/);
  if (!match) return undefined;
  const unit = { D: "day", W: "week", M: "month", Y: "year" }[match[2] as "D" | "W" | "M" | "Y"];
  return trialLength(unit, Number(match[1]), 1);
}

export interface DevicePremium {
  plan: PlanId;
  /** ISO date the current period ends; null when the store didn't say. */
  expiresAt: string | null;
}

export interface StoreProduct {
  price: number;
  priceString: string;
  /** The store's currency for this person (ISO code, e.g. "EUR", "USD"). */
  currency?: string;
  /** Length of the free trial this person can still get on this plan
   *  (an introductory offer set up in App Store Connect); absent when there
   *  is none or it was already used. */
  trialDays?: number;
}

const DAYS_PER_UNIT = { day: 1, week: 7, month: 30, year: 365 } as const;
type Unit = keyof typeof DAYS_PER_UNIT;

function trialLength(unit: string | undefined, units: number, cycles: number): number | undefined {
  const key = unit?.toLowerCase() as Unit | undefined;
  if (!key || !(key in DAYS_PER_UNIT)) return undefined;
  const days = units * DAYS_PER_UNIT[key] * Math.max(1, cycles);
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

/** The active subscription known on this device, if any. */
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

/** Tells the server to re-read this account's subscription, so the
 *  website and other devices see it at once (the webhook may lag). Only
 *  does something for a signed-in person. */
function syncAccount() {
  void authHeaders()
    .then((headers) => fetch("/api/revenuecat/sync", { method: "POST", headers }))
    .catch(() => {});
}

/* ── Checked by our server ───────────────────────────────────────────── */

interface StoreTransaction {
  transactionId: string;
  productIdentifier: string;
  purchaseToken?: string;
}

function receiptFor(t: StoreTransaction) {
  return Capacitor.getPlatform() === "android"
    ? { store: "google", purchaseToken: t.purchaseToken ?? t.transactionId, productId: t.productIdentifier }
    : { store: "apple", transactionId: t.transactionId, productId: t.productIdentifier };
}

/**
 * Sends the store's proof of these purchases to our server, which checks
 * it directly with Google Play or the App Store and, for a signed-in
 * person, saves it on the account (so any phone they sign in on has
 * Premium). The server's answer is what the app keeps. Null when the
 * server could not answer: then the store's own answer on this phone
 * stands until the next try.
 */
async function verifyWithServer(transactions: StoreTransaction[]): Promise<DevicePremium | null | undefined> {
  try {
    const response = await fetch("/api/purchases/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ receipts: transactions.map(receiptFor) }),
    });
    if (!response.ok) return undefined;
    const body = (await response.json()) as { active?: boolean; plan?: PlanId | null; expiresAt?: string | null; pass?: string | null };
    savePass(body.active ? (body.pass ?? null) : null);
    return body.active && body.plan ? { plan: body.plan, expiresAt: body.expiresAt ?? null } : null;
  } catch {
    return undefined;
  }
}

/* ── RevenueCat ──────────────────────────────────────────────────────── */

function revenueCatAvailable(): boolean {
  return (
    Boolean(revenueCatKey()) &&
    isNativeApp() &&
    Capacitor.isPluginAvailable("Purchases") &&
    // A build that includes the direct store plugin always uses it.
    !Capacitor.isPluginAvailable("NativePurchases")
  );
}

async function revenueCat() {
  const { Purchases } = await import("@revenuecat/purchases-capacitor");
  return Purchases;
}

/** Who the purchases belong to: the Eloq account's id, or null for a guest
 *  (RevenueCat then uses an anonymous id, merged into the account when the
 *  person signs in). Set by identifyPurchaser before or after setup. */
let wantedUser: string | null = null;
let currentUser: string | null = null;
let ready: Promise<boolean> | null = null;

function premiumFromCustomer(info: CustomerInfo): DevicePremium | null {
  // Any active entitlement backed by one of our plans counts, whatever the
  // entitlement is called in the RevenueCat dashboard.
  const active = Object.values(info.entitlements.active)
    .filter((entitlement) => entitlement.isActive && planFor(entitlement.productIdentifier))
    .sort((a, b) => (b.expirationDate ?? "").localeCompare(a.expirationDate ?? ""))[0];
  if (active) return { plan: planFor(active.productIdentifier)!, expiresAt: active.expirationDate };
  const subscription = info.activeSubscriptions.find((id) => planFor(id));
  return subscription ? { plan: planFor(subscription)!, expiresAt: info.latestExpirationDate } : null;
}

function ensureRevenueCat(): Promise<boolean> {
  if (!revenueCatAvailable()) return Promise.resolve(false);
  ready ??= (async () => {
    try {
      const Purchases = await revenueCat();
      await Purchases.configure({ apiKey: revenueCatKey(), appUserID: wantedUser });
      currentUser = wantedUser;
      await Purchases.addCustomerInfoUpdateListener((info) => write(premiumFromCustomer(info)));
      return true;
    } catch (error) {
      console.error("[purchases] RevenueCat setup failed:", error);
      ready = null;
      return false;
    }
  })();
  return ready;
}

/** Links purchases to the signed-in Eloq account (or back to a guest).
 *  Call whenever the signed-in user is known or changes. */
export async function identifyPurchaser(userId: string | null): Promise<void> {
  wantedUser = userId;
  if (!(await ensureRevenueCat())) return;
  if (currentUser === userId) return;
  try {
    const Purchases = await revenueCat();
    if (userId) {
      const { customerInfo } = await Purchases.logIn({ appUserID: userId });
      write(premiumFromCustomer(customerInfo));
      syncAccount();
    } else {
      const { customerInfo } = await Purchases.logOut();
      write(premiumFromCustomer(customerInfo));
    }
    currentUser = userId;
  } catch (error) {
    console.error("[purchases] RevenueCat identify failed:", error);
  }
}

async function revenueCatProducts(): Promise<PurchasesStoreProduct[]> {
  const Purchases = await revenueCat();
  const { products } = await Purchases.getProducts({ productIdentifiers: PLAN_IDS.map((id) => PLANS[id].appleProductId) });
  return products;
}

/* ── StoreKit directly (installs without RevenueCat) ─────────────────── */

/** StoreKit's numeric units, for builds that don't send unitString. */
const UNIT_NAMES = ["day", "week", "month", "year"] as const;

interface IntroOffer {
  price: number;
  paymentMode: number;
  numberOfPeriods: number;
  subscriptionPeriod: { numberOfUnits: number; unit: number; unitString?: string };
}

/** Google Play base plan of each subscription, as the store reports it
 *  (the defaults are the ones set up in Play Console). */
const ANDROID_BASE_PLANS: Record<PlanId, string> = { weekly: "semanal", monthly: "mensual", yearly: "anual" };

async function storeKit() {
  const { NativePurchases, PURCHASE_TYPE } = await import("@capgo/native-purchases");
  return { NativePurchases, PURCHASE_TYPE };
}

/* ── What the app calls ──────────────────────────────────────────────── */

/** Prices as the App Store reports them, per plan. Null when the store
 *  has none of the products (not set up yet, or no connection). */
export async function loadStoreProducts(): Promise<Partial<Record<PlanId, StoreProduct>> | null> {
  if (!isNativeApp()) return null;
  const result: Partial<Record<PlanId, StoreProduct>> = {};
  try {
    if (await ensureRevenueCat()) {
      const Purchases = await revenueCat();
      const products = await revenueCatProducts();
      const eligibility: Record<string, { status: number } | undefined> = await Purchases.checkTrialOrIntroductoryPriceEligibility({
        productIdentifiers: products.map((product) => product.identifier),
      }).catch(() => ({}));
      for (const product of products) {
        const plan = planFor(product.identifier);
        if (!plan) continue;
        const intro = product.introPrice;
        // iOS: an introductory offer at 0 that this person can still use
        // (2 = eligible). Google Play only offers a free phase to people
        // who are eligible, so its presence is the answer.
        const trialDays =
          Capacitor.getPlatform() === "android"
            ? isoDays(product.defaultOption?.freePhase?.billingPeriod.iso8601)
            : intro && intro.price === 0 && eligibility[product.identifier]?.status === 2
              ? trialLength(intro.periodUnit, intro.periodNumberOfUnits, intro.cycles)
              : undefined;
        result[plan] = { price: product.price, priceString: product.priceString, currency: product.currencyCode || undefined, ...(trialDays ? { trialDays } : {}) };
      }
    } else {
      const { NativePurchases, PURCHASE_TYPE } = await storeKit();
      const { products } = await NativePurchases.getProducts({
        productIdentifiers: PLAN_IDS.map((id) => PLANS[id].appleProductId),
        productType: PURCHASE_TYPE.SUBS,
      });
      const android = Capacitor.getPlatform() === "android";
      for (const product of products) {
        // Google Play: `identifier` is the base plan, `planIdentifier` the
        // subscription, and there is one entry per offer the person can get.
        const plan = planForAppleProduct((android ? product.planIdentifier : product.identifier) ?? "");
        if (!plan) continue;
        if (android) ANDROID_BASE_PLANS[plan] = product.identifier;
        const offer = product.introductoryPrice as IntroOffer | null;
        // introEligibility 1 = this Apple ID already used its trial;
        // paymentMode 2 = free trial (a price of 0 means the same).
        const free = offer && product.introEligibility !== 1 && (offer.paymentMode === 2 || offer.price === 0);
        const trialDays = free
          ? trialLength(
              offer.subscriptionPeriod.unitString ?? UNIT_NAMES[offer.subscriptionPeriod.unit],
              offer.subscriptionPeriod.numberOfUnits,
              offer.numberOfPeriods,
            )
          : undefined;
        // Keep the entry that carries the free trial when there is one.
        if (result[plan]?.trialDays && !trialDays) continue;
        result[plan] = { price: product.price, priceString: product.priceString, currency: product.currencyCode || undefined, ...(trialDays ? { trialDays } : {}) };
      }
    }
  } catch {
    return null;
  }
  if (Object.keys(result).length === 0) return null;
  // Remembered for the price hints elsewhere in the app (Home, Settings…).
  try {
    const stored: StoredPrices = {};
    for (const plan of PLAN_IDS) {
      const product = result[plan];
      if (product) stored[plan] = { price: product.price, currency: product.currency };
    }
    window.localStorage.setItem(STORE_PRICES_KEY, JSON.stringify(stored));
  } catch {
    // Storage unavailable: the hints fall back to the website prices.
  }
  return result;
}

/** Asks the store what is active right now and updates the cached answer.
 *  On failure the cache is left as it was. */
export async function syncDevicePremium(): Promise<DevicePremium | null> {
  if (!isNativeApp()) return null;
  try {
    if (await ensureRevenueCat()) {
      const { customerInfo } = await (await revenueCat()).getCustomerInfo();
      const value = premiumFromCustomer(customerInfo);
      write(value);
      return value;
    }
    const { NativePurchases, PURCHASE_TYPE } = await storeKit();
    const { purchases } = await NativePurchases.getPurchases({
      productType: PURCHASE_TYPE.SUBS,
      onlyCurrentEntitlements: true,
    });
    const ours = purchases.filter((t) => planForAppleProduct(t.productIdentifier) && !t.revocationDate);
    const active = ours
      .filter((t) => t.isActive !== false)
      .sort((a, b) => (b.expirationDate ?? "").localeCompare(a.expirationDate ?? ""))[0];
    const onPhone: DevicePremium | null = active
      ? { plan: planForAppleProduct(active.productIdentifier)!, expiresAt: active.expirationDate ?? null }
      : null;
    // The server's check with the store decides; the phone's own answer
    // only stands in while the server can't be reached.
    const checked = await verifyWithServer(ours);
    const value = checked === undefined ? onPhone : checked;
    write(value);
    return value;
  } catch {
    return getDevicePremium();
  }
}

export type PurchaseOutcome = "purchased" | "cancelled" | "failed";

function cancelled(error: unknown): boolean {
  const e = error as { userCancelled?: boolean | null; code?: string; message?: string } | null;
  return Boolean(e?.userCancelled) || e?.code === "1" || /cancel/i.test(e?.message ?? String(error));
}

/** Google Play: which offer of a plan to buy. Play lists the base plan and
 *  each of its offers (the free trial is one) as separate entries, and
 *  only lists an offer to people who can still get it. Buying with the base
 *  plan alone lets the plugin take whichever entry Play lists first, so the
 *  free trial could be skipped. This picks the entry with a free first
 *  phase when there is one, else the base plan itself (the full price).
 *  Asked right before buying, since an offer token belongs to the query
 *  that returned it. Null on failure: the purchase then falls back to the
 *  base plan id. */
async function androidOfferToken(plan: PlanId): Promise<string | null> {
  try {
    const { NativePurchases, PURCHASE_TYPE } = await storeKit();
    const { products } = await NativePurchases.getProducts({
      productIdentifiers: [PLANS[plan].appleProductId],
      productType: PURCHASE_TYPE.SUBS,
    });
    const entries = products.filter(
      (product) => planForAppleProduct(product.planIdentifier ?? "") === plan && product.identifier === ANDROID_BASE_PLANS[plan] && product.offerToken,
    );
    const trial = entries.find((product) => product.offerId && product.introductoryPrice?.price === 0);
    const base = entries.find((product) => !product.offerId);
    return (trial ?? base)?.offerToken ?? null;
  } catch (error) {
    console.error("[purchases] Google Play offers failed:", error);
    return null;
  }
}

/** Opens Apple's purchase sheet for a plan. */
export async function purchasePlan(plan: PlanId): Promise<PurchaseOutcome> {
  if (!isNativeApp()) return "failed";
  try {
    if (await ensureRevenueCat()) {
      const product = (await revenueCatProducts()).find((p) => planFor(p.identifier) === plan);
      if (!product) return "failed";
      const { customerInfo } = await (await revenueCat()).purchaseStoreProduct({ product });
      // Trust what was just bought even if the entitlement isn't mapped yet.
      write(premiumFromCustomer(customerInfo) ?? { plan, expiresAt: null });
      syncAccount();
      return "purchased";
    }
    const { NativePurchases, PURCHASE_TYPE } = await storeKit();
    const android = Capacitor.getPlatform() === "android";
    const offerToken = android ? await androidOfferToken(plan) : null;
    const transaction = await NativePurchases.purchaseProduct({
      productIdentifier: PLANS[plan].appleProductId,
      productType: PURCHASE_TYPE.SUBS,
      ...(android ? { planIdentifier: ANDROID_BASE_PLANS[plan], ...(offerToken ? { offerToken } : {}) } : {}),
    });
    // The server checks the purchase with the store (and saves it on the
    // account when signed in). If it can't be reached right now, the
    // store's own answer unlocks the app and the next opening retries.
    const checked = await verifyWithServer([transaction]);
    write(checked === undefined || checked === null ? { plan, expiresAt: transaction.expirationDate ?? null } : checked);
    void syncDevicePremium();
    return "purchased";
  } catch (error) {
    return cancelled(error) ? "cancelled" : "failed";
  }
}

/** "Restore purchases": re-reads the store. Resolves to whether an active
 *  subscription was found. */
export async function restorePurchases(): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    if (await ensureRevenueCat()) {
      const { customerInfo } = await (await revenueCat()).restorePurchases();
      const value = premiumFromCustomer(customerInfo);
      write(value);
      syncAccount();
      return value !== null;
    }
    const { NativePurchases } = await storeKit();
    await NativePurchases.restorePurchases();
  } catch {
    // Fall through: the sync below still reports what the store knows.
  }
  return (await syncDevicePremium()) !== null;
}

/** Apple's own screen to change or cancel the subscription. */
export async function manageSubscription(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    if (await ensureRevenueCat()) {
      const { customerInfo } = await (await revenueCat()).getCustomerInfo();
      const url = customerInfo.managementURL ?? "https://apps.apple.com/account/subscriptions";
      const { Browser } = await import("@capacitor/browser");
      await Browser.open({ url });
      return;
    }
    const { NativePurchases } = await storeKit();
    await NativePurchases.manageSubscriptions();
  } catch {
    // Not available (e.g. simulator): nothing useful to show.
  }
}
