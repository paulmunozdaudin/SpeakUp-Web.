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
  | "web";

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

/** What is saved for an account: its purchase, plus what isn't one. */
export interface AccountSubscription extends Subscription {
  /** Premium given by hand from /admin. Apart from the purchase, so giving
   *  or removing it never loses track of what the person is paying for. */
  manual: boolean;
  /** Unix ms of the last time it was saved. */
  savedAt: number;
}

export const NO_SUBSCRIPTION: Subscription = { pro: false, expiresAt: null, store: null, plan: null, purchaseId: null };

const DAY = 86_400_000;

/** Whether it gives access now. Premium given by hand lasts until it is
 *  removed; the website's is kept up to date by Lemon Squeezy; an app one
 *  lasts until the date the store gave, plus a day of slack (each opening
 *  of the app checks it again). */
export function givesPremium(subscription: AccountSubscription): boolean {
  if (subscription.manual) return true;
  if (!subscription.pro) return false;
  if (subscription.store === "web") return true;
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

function read(data: FirebaseFirestore.DocumentData | undefined): AccountSubscription {
  if (!data) return { ...NO_SUBSCRIPTION, manual: false, savedAt: 0 };
  return {
    pro: data.pro === true,
    expiresAt: data.expiresAt instanceof Timestamp ? data.expiresAt.toDate().toISOString() : null,
    store: data.store ?? null,
    plan: data.plan ?? null,
    purchaseId: data.purchaseId ?? null,
    manual: data.manual === true,
    savedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : 0,
  };
}

function write(tx: Transaction, userId: string, value: Subscription, manual: boolean) {
  tx.set(subscriptionRef(userId), {
    pro: value.pro,
    store: value.store,
    plan: value.plan,
    purchaseId: value.purchaseId,
    manual,
    expiresAt: value.expiresAt ? Timestamp.fromDate(new Date(value.expiresAt)) : null,
    updatedAt: Timestamp.now(),
  });
}

export async function getSubscription(userId: string): Promise<AccountSubscription> {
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
 * - An app purchase never replaces one that is active from the website.
 * - Nothing is saved on an account that was deleted.
 */
export async function savePurchase(
  userId: string,
  purchase: Subscription & { store: SubscriptionStore; purchaseId: string },
): Promise<boolean> {
  const claim = purchaseRef(purchase.store, purchase.purchaseId);
  return requireDb().runTransaction(async (tx) => {
    const current = read((await tx.get(subscriptionRef(userId))).data());
    const owner = (await tx.get(claim)).data()?.userId as string | undefined;
    if ((await tx.get(deletedRef(userId))).exists) return false;
    const isCurrent = current.store === purchase.store && current.purchaseId === purchase.purchaseId;
    if (!purchase.pro && !isCurrent) return false;
    const fromApp = purchase.store === "apple" || purchase.store === "google";
    if (fromApp && current.pro && current.store === "web") return false;

    if (owner && owner !== userId) {
      const previous = read((await tx.get(subscriptionRef(owner))).data());
      if (previous.store === purchase.store && previous.purchaseId === purchase.purchaseId) {
        write(tx, owner, NO_SUBSCRIPTION, previous.manual);
      }
    }
    tx.set(claim, { userId, store: purchase.store, purchaseId: purchase.purchaseId, updatedAt: Timestamp.now() });
    write(tx, userId, purchase, current.manual);
    return true;
  });
}

/** Gives or removes Premium by hand (/admin), without touching what the
 *  person bought. Answers whether they have Premium after it. */
export async function setManualPremium(userId: string, manual: boolean): Promise<boolean> {
  return requireDb().runTransaction(async (tx) => {
    const current = read((await tx.get(subscriptionRef(userId))).data());
    write(tx, userId, current, manual);
    return givesPremium({ ...current, manual });
  });
}

/** The website subscriptions of an account, by Lemon Squeezy's id. */
export async function webPurchases(userId: string): Promise<string[]> {
  const found = await requireDb().collection("purchases").where("userId", "==", userId).get();
  return found.docs.filter((doc) => doc.data().store === "web").map((doc) => doc.data().purchaseId as string);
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

/* ── Deleted accounts ────────────────────────────────────────────────── */

const deletedRef = (userId: string) => requireDb().collection("deletedAccounts").doc(userId);

/** Marks an account as deleted before its data goes, so a phone where it
 *  is still open can't write it back (firestore.rules and savePurchase
 *  look at it). Only the id and the time; marks older than a day, when no
 *  session can be left, are cleared away. */
export async function markDeleted(userId: string): Promise<void> {
  await deletedRef(userId).set({ at: Timestamp.now() });
  const old = await requireDb()
    .collection("deletedAccounts")
    .where("at", "<", Timestamp.fromMillis(Date.now() - DAY))
    .limit(100)
    .get();
  await Promise.all(old.docs.map((doc) => doc.ref.delete()));
}

/** The deletion failed: the account goes on. */
export async function unmarkDeleted(userId: string): Promise<void> {
  await deletedRef(userId).delete();
}
