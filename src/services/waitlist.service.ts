"use client";

/**
 * Pro waitlist: captures interest while checkout is disabled
 * (PRO_CHECKOUT_ENABLED in billing.service.ts). Never requires an account.
 * The server keeps the list (api/waitlist); nobody can read it through the
 * app, only in the Firebase console.
 */

import { track } from "@vercel/analytics";
import { authHeaders } from "@/lib/firebase/client";
import { DICTIONARIES, getLocale } from "@/lib/i18n";

export interface WaitlistResult {
  ok: boolean;
  error?: string;
}

export async function joinProWaitlist(email: string): Promise<WaitlistResult> {
  const response = await fetch("/api/waitlist", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ email }),
  }).catch(() => null);
  if (!response?.ok) return { ok: false, error: DICTIONARIES[getLocale()].auth.genericError };
  track("pro_waitlist_joined");
  return { ok: true };
}
