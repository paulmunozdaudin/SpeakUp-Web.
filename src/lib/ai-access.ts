"use client";

import { Capacitor } from "@capacitor/core";
import { authHeaders } from "@/lib/firebase/client";
import { isNativeApp } from "@/lib/native";

/**
 * Headers for the server's voice analysis. In the apps the server gives it
 * to Premium only (services/billing/entitlement): it needs to know the
 * request comes from the app, who is signed in, and — for someone who paid before having an
 * account — the pass the server gave after checking the purchase with the
 * store. On the website nothing is added and nothing changes.
 */

const PASS_KEY = "eloq-store-pass";

export function savePass(pass: string | null): void {
  try {
    if (pass) window.localStorage.setItem(PASS_KEY, pass);
    else window.localStorage.removeItem(PASS_KEY);
  } catch {
    // Storage unavailable: a signed-in account still works on its own.
  }
}

function storedPass(): string | null {
  try {
    return window.localStorage.getItem(PASS_KEY);
  } catch {
    return null;
  }
}

/** The pass lasts a day. When it is about to end, the purchase is checked
 *  again, which brings a new one (or none, after a refund). At most once
 *  every few minutes, so no connection doesn't slow every recording. */
let renewedAt = 0;
async function renewPass(): Promise<void> {
  const pass = storedPass();
  try {
    const body = pass?.split(".")[0].replace(/-/g, "+").replace(/_/g, "/");
    if (body && (JSON.parse(atob(body)) as { exp: number }).exp > Date.now() + 3_600_000) return;
  } catch {
    // Unreadable: ask for a new one.
  }
  if (renewedAt + 300_000 > Date.now()) return;
  renewedAt = Date.now();
  const { getDevicePremium, syncDevicePremium } = await import("@/lib/purchases");
  if (pass || getDevicePremium()) await syncDevicePremium();
}

export async function aiHeaders(purpose?: "teaser"): Promise<Record<string, string>> {
  if (!isNativeApp()) return {};
  if (purpose !== "teaser") await renewPass().catch(() => {});
  const headers: Record<string, string> = { "x-eloq-client": Capacitor.getPlatform() === "android" ? "android" : "ios", ...(await authHeaders()) };
  const pass = storedPass();
  if (pass) headers["x-eloq-pass"] = pass;
  if (purpose) headers["x-eloq-purpose"] = purpose;
  return headers;
}
