"use client";

/**
 * iPhone: tells Google Analytics about each purchase, with its amount. The
 * purchase plugin uses StoreKit 2, which Firebase doesn't count by itself.
 * The later charges (the first one after the trial, and the renewals) are
 * left to Firebase, which counts most of them by itself and doesn't remove
 * duplicates. Nothing on Android: there the amounts come from linking
 * Google Play with Analytics.
 *
 * Only what was bought after the person said yes, and each purchase once.
 * Nothing here throws or makes a purchase wait.
 */

import { logAppleTransaction, measuringSince } from "@/lib/analytics";
import { isIosApp } from "@/lib/native";

export interface AppleTransaction {
  transactionId: string;
  /** The transaction signed by Apple. */
  jwsRepresentation?: string;
}

/** What Apple signs, as far as it is needed here. */
interface Signed {
  /** When it was charged (ms). */
  purchaseDate: number;
  /** 1: introductory offer (the free trial). */
  offerType?: number;
}

function readSigned(jws: string | undefined): Signed | null {
  try {
    const payload = jws!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)) as Signed;
  } catch {
    return null;
  }
}

const COUNTED_KEY = "eloq-charges-counted";

function counted(): string[] {
  try {
    const list: unknown = JSON.parse(window.localStorage.getItem(COUNTED_KEY) ?? "[]");
    return Array.isArray(list) ? (list as string[]) : [];
  } catch {
    return [];
  }
}

/** Whether it could be kept: without that, a charge could go twice. */
function keepCounted(list: string[]): boolean {
  try {
    window.localStorage.setItem(COUNTED_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** Before iOS 17.2 Firebase can't tell that a transaction is a free trial
 *  and would report its full price, though nothing was charged
 *  (firebase-ios-sdk issue 17087, won't be fixed). */
function trialLooksPaid(): boolean {
  const version = /OS (\d+)_(\d+)/.exec(navigator.userAgent);
  if (!version) return true;
  const [major, minor] = [Number(version[1]), Number(version[2])];
  return major < 17 || (major === 17 && minor < 2);
}

/** A purchase that has just gone through. Buying what one already has can
 *  bring back the old transaction: that one doesn't count. */
export function countApplePurchase(transaction: AppleTransaction): void {
  try {
    if (!isIosApp()) return;
    const since = measuringSince();
    const signed = readSigned(transaction.jwsRepresentation);
    if (since === null || !signed || !(signed.purchaseDate >= since)) return;
    if (signed.offerType === 1 && trialLooksPaid()) return;
    const id = transaction.transactionId;
    const list = counted();
    if (list.includes(id) || !keepCounted([...list, id])) return;
    logAppleTransaction(id);
  } catch {
    // Not counted.
  }
}
