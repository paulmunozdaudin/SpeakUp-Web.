"use client";

/**
 * In-app purchases for the iPhone and Android apps, straight with the store
 * that sells them (@capgo/native-purchases): StoreKit on iPhone, Google
 * Play Billing on Android. Our server checks every purchase with Apple or
 * Google and saves it on the signed-in account (api/purchases/verify), so
 * Premium follows the person to any phone. Guests can subscribe too.
 *
 * The answer is cached in localStorage so the rest of the app can check it
 * synchronously.
 */

import { Capacitor } from "@capacitor/core";
import { isNativeApp } from "@/lib/native";
import { savePass } from "@/lib/ai-access";
import { countApplePurchase } from "@/lib/apple-charges";
import { authHeaders } from "@/lib/firebase/client";
import { PLAN_IDS, PLANS, planForAppleProduct, STORE_PRICES_KEY, type PlanId, type StoredPrices } from "@/lib/plans";
import { reportClientError } from "@/utils/report-error";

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

const TRIAL_KEY = "eloq-trial";

/** Remembers on this phone that a plan started with a free trial and until
 *  when: the store only says when the current period ends. Used only to
 *  count people on trial apart (Google Analytics). */
function rememberTrial(plan: PlanId, days: number): void {
  try {
    window.localStorage.setItem(TRIAL_KEY, JSON.stringify({ plan, until: Date.now() + days * 86_400_000 }));
  } catch {
    // Counted as the plan itself.
  }
}

export function inFreeTrial(premium: DevicePremium): boolean {
  try {
    const trial = JSON.parse(window.localStorage.getItem(TRIAL_KEY) ?? "null") as { plan: PlanId; until: number } | null;
    return trial !== null && trial.plan === premium.plan && Date.now() < trial.until;
  } catch {
    return false;
  }
}

/* ── Checked by our server ───────────────────────────────────────────── */

// Each check takes a ticket, and so does a purchase once the store confirms
// it: an answer older than the one already applied is dropped, so a slow
// check never takes away what was just paid.
let asked = 0;
let applied = 0;

interface StoreTransaction {
  transactionId: string;
  productIdentifier: string;
  purchaseToken?: string;
  /** iPhone: the transaction signed by Apple. */
  jwsRepresentation?: string;
}

function receiptFor(t: StoreTransaction) {
  return Capacitor.getPlatform() === "android"
    ? { store: "google", purchaseToken: t.purchaseToken ?? t.transactionId, productId: t.productIdentifier }
    : { store: "apple", signedTransaction: t.jwsRepresentation, productId: t.productIdentifier };
}

/**
 * Sends the store's proof of these purchases to our server, which checks
 * it directly with Google Play or the App Store and, for a signed-in
 * person, saves it on the account (so any phone they sign in on has
 * Premium). The server's answer is what the app keeps. Null when the
 * server could not answer: then the store's own answer on this phone
 * stands until the next try.
 */
async function verifyWithServer(transactions: StoreTransaction[], ticket: number): Promise<DevicePremium | null | undefined> {
  // Without Apple's signature there is nothing the server can check.
  if (Capacitor.getPlatform() === "ios" && transactions.some((t) => !t.jwsRepresentation)) return undefined;
  try {
    const response = await fetch("/api/purchases/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ receipts: transactions.map(receiptFor) }),
    });
    if (!response.ok) return undefined;
    const body = (await response.json()) as { active?: boolean; plan?: PlanId | null; expiresAt?: string | null; pass?: string | null };
    if (ticket >= applied) savePass(body.active ? (body.pass ?? null) : null);
    return body.active && body.plan ? { plan: body.plan, expiresAt: body.expiresAt ?? null } : null;
  } catch {
    return undefined;
  }
}

/* ── The store on this phone ─────────────────────────────────────────── */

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

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Longer than the plugin itself needs to give up on Google Play (two
 *  attempts of 5 s to connect). */
const STORE_TIMEOUT_MS = 15_000;

let turn: Promise<unknown> = Promise.resolve();

/** One question to the store at a time. On Android they all share one
 *  connection to Google Play Billing and each new question closes it, so
 *  two at once (the app asks for prices and for purchases as it opens, and
 *  the Premium screen asks again) can leave the first without an answer.
 *  One that never answers stops holding up the rest after a while. */
function inTurn<T>(ask: () => Promise<T>): Promise<T> {
  const answer = turn.then(ask);
  const settled = answer.then(
    () => {},
    () => {},
  );
  turn = turn.then(() => Promise.race([settled, wait(STORE_TIMEOUT_MS)]));
  return answer;
}

/* ── What the app calls ──────────────────────────────────────────────── */

type StoreProducts = Partial<Record<PlanId, StoreProduct>>;

let lastProducts: StoreProducts | null = null;

/** The store's last answer since the app was opened: the next screen starts
 *  with it instead of an empty one, while it asks again. */
export function lastStoreProducts(): StoreProducts | null {
  return lastProducts;
}

const missingPlans = (products: StoreProducts) => PLAN_IDS.filter((plan) => !products[plan]);

const RETRY_AFTER_MS = 1500;

/** Whether this person can still try the yearly plan for two days or more:
 *  with less there is no reminder before the end, which the screens about the
 *  trial promise. */
export function offersTrial(products: StoreProducts | null | undefined): boolean {
  return (products?.yearly?.trialDays ?? 0) >= 2;
}

/** The query under way, shared by everyone who asks meanwhile. */
let loading: Promise<StoreProducts | null> | null = null;

/** Prices as the App Store or Google Play report them, per plan. Null when
 *  the store has none of the products (not set up yet, or no connection).
 *  A plan the store doesn't report is not offered, so if any is missing the
 *  store is asked once more: the first connection to Google Play after
 *  opening the app sometimes fails. */
export function loadStoreProducts(): Promise<StoreProducts | null> {
  if (!isNativeApp()) return Promise.resolve(null);
  loading ??= askTwice().finally(() => {
    loading = null;
  });
  return loading;
}

async function askTwice(): Promise<StoreProducts | null> {
  const first = await queryStoreProducts();
  let { products, problem } = first;
  if (problem) {
    await wait(RETRY_AFTER_MS);
    const again = await queryStoreProducts();
    products = { ...products, ...again.products };
    // What is still wrong after both, not what the second one fixed.
    problem = missingPlans(products).length > 0 ? (again.problem ?? first.problem) : null;
  }
  // Why, in the store's own words: on the phone's console and in the
  // server's log (Vercel → Logs, "store-prices").
  if (problem) {
    console.error("[purchases] store prices:", problem);
    reportClientError("store-prices", `${Capacitor.getPlatform()}: ${problem}`);
  }
  if (Object.keys(products).length === 0) return lastProducts;
  lastProducts = products;
  // Remembered for the price hints elsewhere in the app (Home, Settings…).
  try {
    const stored: StoredPrices = {};
    for (const plan of PLAN_IDS) {
      const product = products[plan];
      if (product) stored[plan] = { price: product.price, currency: product.currency };
    }
    window.localStorage.setItem(STORE_PRICES_KEY, JSON.stringify(stored));
  } catch {
    // Storage unavailable: the hints just show no price.
  }
  return products;
}

/** One question to the store. `problem`: why some plan has no price. */
async function queryStoreProducts(): Promise<{ products: StoreProducts; problem: string | null }> {
  const result: StoreProducts = {};
  try {
    const { NativePurchases, PURCHASE_TYPE } = await storeKit();
    const { products } = await inTurn(() =>
      Promise.race([
        NativePurchases.getProducts({
          productIdentifiers: PLAN_IDS.map((id) => PLANS[id].appleProductId),
          productType: PURCHASE_TYPE.SUBS,
        }),
        wait(STORE_TIMEOUT_MS).then(() => {
          throw new Error("the store did not answer");
        }),
      ]),
    );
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
  } catch (error) {
    const e = error as { code?: string; message?: string } | null;
    return { products: {}, problem: [e?.code, e?.message ?? String(error)].filter(Boolean).join(": ") };
  }
  const missing = missingPlans(result);
  return { products: result, problem: missing.length > 0 ? `not returned by the store: ${missing.join(", ")}` : null };
}

/** Checks of the purchases under way, and purchases or restores under way. */
let checking = 0;
let buying = 0;

/** Asks the store what is active right now and updates the cached answer.
 *  On failure the cache is left as it was. */
export async function syncDevicePremium(): Promise<DevicePremium | null> {
  if (!isNativeApp()) return null;
  checking++;
  const ticket = ++asked;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await storeKit();
    const { purchases } = await inTurn(() =>
      NativePurchases.getPurchases({
        productType: PURCHASE_TYPE.SUBS,
        onlyCurrentEntitlements: true,
      }),
    );
    const ours = purchases.filter((t) => planForAppleProduct(t.productIdentifier) && !t.revocationDate);
    const active = ours
      .filter((t) => t.isActive !== false)
      .sort((a, b) => (b.expirationDate ?? "").localeCompare(a.expirationDate ?? ""))[0];
    const onPhone: DevicePremium | null = active
      ? { plan: planForAppleProduct(active.productIdentifier)!, expiresAt: active.expirationDate ?? null }
      : null;
    // The server's check with the store decides; the phone's own answer
    // only stands in while the server can't be reached.
    const checked = await verifyWithServer(ours, ticket);
    if (ticket < applied) return getDevicePremium();
    applied = ticket;
    // Server unreachable: the phone's answer stands. In the billing grace
    // period the store still lists the purchase, but with a past date: then
    // what was saved is kept, with its own deadline.
    const value = checked === undefined ? (onPhone ?? (ours.length > 0 ? getDevicePremium() : null)) : checked;
    write(value);
    return value;
  } catch {
    return getDevicePremium();
  } finally {
    checking--;
  }
}

const RESUME_EVERY_MS = 60_000;
let lastResumeCheck = 0;

/** Back from the background: a failed charge may have gone through since,
 *  or the grace period ended. At most once a minute, never on top of another
 *  check, and never during a purchase or a restore: on Android asking the
 *  store again cuts the purchase's connection. */
export function syncOnResume(): void {
  if (checking > 0 || buying > 0 || Date.now() - lastResumeCheck < RESUME_EVERY_MS) return;
  lastResumeCheck = Date.now();
  void syncDevicePremium();
}

export type PurchaseOutcome = "purchased" | "cancelled" | "failed";

function cancelled(error: unknown): boolean {
  const e = error as { userCancelled?: boolean | null; code?: string; message?: string } | null;
  // Google Play says it in the code ("USER_CANCELED"), not in the message.
  return Boolean(e?.userCancelled) || e?.code === "1" || e?.code === "USER_CANCELED" || /cancel/i.test(e?.message ?? String(error));
}

/** Why a purchase failed, short enough for Analytics: the store's code, or
 *  its message when it gives none (the App Store). */
function failureReason(error: unknown): string {
  const e = error as { code?: string; message?: string } | null;
  return (e?.code || e?.message || String(error)).slice(0, 100);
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
    const { products } = await inTurn(() =>
      NativePurchases.getProducts({
        productIdentifiers: [PLANS[plan].appleProductId],
        productType: PURCHASE_TYPE.SUBS,
      }),
    );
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

/** Opens the store's purchase sheet for a plan. `trialDays`: the free trial
 *  it starts with, if any. */
export async function purchasePlan(plan: PlanId, trialDays?: number): Promise<{ outcome: PurchaseOutcome; reason?: string }> {
  if (!isNativeApp()) return { outcome: "failed", reason: "not in the app" };
  buying++;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await storeKit();
    const android = Capacitor.getPlatform() === "android";
    const offerToken = android ? await androidOfferToken(plan) : null;
    const transaction = await inTurn(() =>
      NativePurchases.purchaseProduct({
        productIdentifier: PLANS[plan].appleProductId,
        productType: PURCHASE_TYPE.SUBS,
        ...(android ? { planIdentifier: ANDROID_BASE_PLANS[plan], ...(offerToken ? { offerToken } : {}) } : {}),
      }),
    );
    countApplePurchase(transaction);
    const ticket = (applied = ++asked);
    // The server checks the purchase with the store (and saves it on the
    // account when signed in). If it can't be reached right now, the
    // store's own answer unlocks the app and the next opening retries.
    const checked = await verifyWithServer([transaction], ticket);
    if (trialDays) rememberTrial(plan, trialDays);
    write(checked === undefined || checked === null ? { plan, expiresAt: transaction.expirationDate ?? null } : checked);
    void syncDevicePremium();
    return { outcome: "purchased" };
  } catch (error) {
    if (cancelled(error)) return { outcome: "cancelled" };
    const reason = failureReason(error);
    console.error("[purchases] purchase failed:", error);
    reportClientError("purchase", `${Capacitor.getPlatform()}: ${plan}: ${reason}`);
    return { outcome: "failed", reason };
  } finally {
    buying--;
  }
}

/** "Restore purchases": re-reads the store. Resolves to whether an active
 *  subscription was found. */
export async function restorePurchases(): Promise<boolean> {
  if (!isNativeApp()) return false;
  buying++;
  try {
    try {
      const { NativePurchases } = await storeKit();
      await inTurn(() => NativePurchases.restorePurchases());
    } catch {
      // Fall through: the sync below still reports what the store knows.
    }
    return (await syncDevicePremium()) !== null;
  } finally {
    buying--;
  }
}

/** Apple's own screen to change or cancel the subscription. */
export async function manageSubscription(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const { NativePurchases } = await storeKit();
    await NativePurchases.manageSubscriptions();
  } catch {
    // Not available (e.g. simulator): nothing useful to show.
  }
}
