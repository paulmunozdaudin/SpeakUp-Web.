"use client";

/**
 * Lets the founders see the app the way a free user does. Their accounts
 * are marked Premium by hand, which would hide the offer, the paywall and
 * the weekly limit from the very people who need to check them — so for
 * admin accounts the account's Premium is ignored unless they switch it
 * back on in Settings — and with it on they have Premium even if their
 * account isn't marked Premium in the database. Nothing changes for anyone else, and nothing is
 * written to the database: it is a preference of this device.
 */

import { isAdminEmail } from "@/lib/admin";

const STORAGE_KEY = "eloq-admin-premium";
export const ADMIN_PREVIEW_EVENT = "eloq-admin-premium-change";

/** Whether an admin has chosen to use their account's Premium here. */
export function adminUsesPremium(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

export function setAdminUsesPremium(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(STORAGE_KEY, "on");
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage unavailable: the default (seen as free) stays.
  }
  window.dispatchEvent(new Event(ADMIN_PREVIEW_EVENT));
}

/** True when this account's Premium should be left out of the picture. */
export function accountPremiumHidden(email: string | null | undefined): boolean {
  return typeof window !== "undefined" && isAdminEmail(email) && !adminUsesPremium();
}
