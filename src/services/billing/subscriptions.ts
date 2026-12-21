import { createHash } from "node:crypto";
import { Timestamp, type Transaction } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import type { PlanId } from "@/lib/plans";

/**
 * Premium on the account, in Firestore. Server only (firestore.rules let
 * nobody else write it).
 *
 * - subscriptions/{user id}: whether they are pro, until when, which store,
 *   which plan and the purchase number.
 * - purchases/{hash of store + purchase number}: which account that
 *   purchase belongs to. One document per purchase, so a purchase can never
 *   give Premium to two accounts at once.
 */

export type SubscriptionStore =
  | "apple"
  | "google"
  /** The website (Lemon Squeezy). */
  | "web"
  /** Given by hand from /admin. */
  | "manual"
  | "revenuecat";

export interface Subscription {
  pro: boolean;
  /** ISO; null when it has no end date. */
  expiresAt: string | null;
  store: SubscriptionStore | null;
  plan: PlanId | null;
  /** Apple's original transaction id, Google's purchase token or Lemon
   *  Squeezy's subscription id. */
  purchaseId: string | null;
}

export const NO_SUBSCRIPTION: Subscription = { pro: false, expiresAt: null, store: null, plan: null, purchaseId: null };

const DAY = 86_400_000;

/** Whether it gives access now. The website's and the ones given by hand
 *  are kept up to date by whoever writes them; an app one lasts until the
 *  date the store gave, plus a day of slack (each opening of the app checks
 *  it again). */
export function givesPremium(subscription: Subscription): boolean {
  if (!subscription.pro) return false;
  if (subscription.store === "web" || subscription.store === "manual") return true;
  return subscription.expiresAt !== null && Date.parse(subscription.expiresAt) + DAY > Date.now();
}

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured");
  return db;
}

const subscriptionRef = (userId: string) => requireDb().collection("subscriptions").doc(userId);

function purchaseRef(store: SubscriptionStore, purchaseId: string) {
  // Google's tokens are long: the hash makes a short, safe document name.
  const id = createHash("sha256").update(`${store}:${purchaseId}`).digest("hex");
  return requireDb().collection("purchases").doc(id);
}

function read(data: FirebaseFirestore.DocumentData | undefined): Subscription {
  if (!data) return NO_SUBSCRIPTION;
  return {
    pro: data.pro === true,
    expiresAt: data.expiresAt instanceof Timestamp ? data.expiresAt.toDate().toISOString() : null,
    store: data.store ?? null,
    plan: data.plan ?? null,
    purchaseId: data.purchaseId ?? null,
  };
}

function write(tx: Transaction, userId: string, value: Subscription) {
  tx.set(subscriptionRef(userId), {
    ...value,
    expiresAt: value.expiresAt ? Timestamp.fromDate(new Date(value.expiresAt)) : null,
    updatedAt: Timestamp.now(),
  });
}

export async function getSubscription(userId: string): Promise<Subscription> {
  return read((await subscriptionRef(userId).get()).data());
}

/** Which account a purchase belongs to, if any. */
export async function purchaseOwner(store: SubscriptionStore, purchaseId: string): Promise<string | null> {
  return ((await purchaseRef(store, purchaseId).get()).data()?.userId as string | undefined) ?? null;
}

/**
 * Saves a purchase already checked with its store on an account. In one
 * transaction: if the purchase was on another account it moves here, and
 * that account loses the Premium it gave. Returns whether it was saved.
 *
 * - An ended purchase only changes the account it belongs to.
 * - An app purchase never replaces Premium that is active from the website
 *   or given by hand.
 */
export async function savePurchase(
  userId: string,
  purchase: Subscription & { store: SubscriptionStore; purchaseId: string },
): Promise<boolean> {
  const claim = purchaseRef(purchase.store, purchase.purchaseId);
  return requireDb().runTransaction(async (tx) => {
    const current = read((await tx.get(subscriptionRef(userId))).data());
    const owner = (await tx.get(claim)).data()?.userId as string | undefined;
    const isCurrent = current.store === purchase.store && current.purchaseId === purchase.purchaseId;
    if (!purchase.pro && !isCurrent) return false;
    const fromApp = purchase.store === "apple" || purchase.store === "google";
    if (fromApp && current.pro && (current.store === "web" || current.store === "manual")) return false;

    if (owner && owner !== userId) {
      const previous = read((await tx.get(subscriptionRef(owner))).data());
      if (previous.store === purchase.store && previous.purchaseId === purchase.purchaseId) {
        write(tx, owner, NO_SUBSCRIPTION);
      }
    }
    tx.set(claim, { userId, store: purchase.store, purchaseId: purchase.purchaseId, updatedAt: Timestamp.now() });
    write(tx, userId, purchase);
    return true;
  });
}

/** Premium that isn't tied to a store purchase (given by hand from /admin,
 *  or RevenueCat). */
export async function setSubscription(userId: string, value: Subscription): Promise<void> {
  await requireDb().runTransaction(async (tx) => write(tx, userId, value));
}

/** Everything about payments kept for an account being deleted. */
export async function deleteSubscription(userId: string): Promise<void> {
  const db = requireDb();
  const purchases = await db.collection("purchases").where("userId", "==", userId).get();
  const batch = db.batch();
  purchases.forEach((doc) => batch.delete(doc.ref));
  batch.delete(subscriptionRef(userId));
  await batch.commit();
}
