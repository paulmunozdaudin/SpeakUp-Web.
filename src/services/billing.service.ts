"use client";

/**
 * Billing service: thin wrapper around our Lemon Squeezy API routes.
 * Components never call /api/lemonsqueezy/* directly, so the
 * request/response shape stays a one-file change.
 */

import { logEvent } from "@/lib/analytics";
import { authHeaders } from "@/lib/firebase/client";
import { isPlanId, PLAN_IDS, type PlanId } from "@/lib/plans";

export interface BillingResult {
  ok: boolean;
  error?: string;
  /** True when the API's own "Lemon Squeezy isn't configured yet" guard
   *  fired (HTTP 503) — callers show manual-payment instructions instead
   *  of a generic error for this specific case. */
  notConfigured?: boolean;
}

/**
 * The billing account is owned and operated by the founder's mother (an
 * autónoma), since payment processors require an adult account holder.
 * Upgrade CTAs start a real checkout instead of the Pro waitlist.
 */
export const PRO_CHECKOUT_ENABLED = true;

async function startFlow(path: string, payload?: unknown): Promise<BillingResult> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify(payload ?? {}),
  });
  const body = await response.json().catch(() => null);

  if (!response.ok) {
    return {
      ok: false,
      error: body?.error ?? "Something went wrong.",
      notConfigured: response.status === 503,
    };
  }

  if (typeof body?.url === "string") {
    window.location.href = body.url;
    return { ok: true };
  }

  return { ok: false, error: "Something went wrong." };
}

/** Redirects the browser to Lemon Squeezy Checkout for a Premium plan. */
export async function startProCheckout(plan: PlanId = "monthly"): Promise<BillingResult> {
  const result = await startFlow("/api/lemonsqueezy/checkout", { plan });
  if (result.ok) {
    try {
      localStorage.setItem(CHECKOUT_KEY, plan);
    } catch {
      // Storage unavailable: the purchase just isn't counted.
    }
  }
  return result;
}

const CHECKOUT_KEY = "eloq-checkout";

/** Back from a finished checkout (/profile?checkout=success): counts the
 *  purchase, once, and only for a checkout started in this browser. */
export function countFinishedCheckout(): void {
  if (new URLSearchParams(window.location.search).get("checkout") !== "success") return;
  try {
    const plan = localStorage.getItem(CHECKOUT_KEY);
    localStorage.removeItem(CHECKOUT_KEY);
    if (plan) logEvent("subscription_start", { plan });
  } catch {
    // Nothing to count.
  }
}

/** Redirects the browser to the Lemon Squeezy Customer Portal. */
export function openBillingPortal(): Promise<BillingResult> {
  return startFlow("/api/lemonsqueezy/portal");
}

/** The plans the website can sell right now (see GET on the checkout
 *  route). Falls back to all of them if the question can't be asked. */
export interface WebPlans {
  plans: PlanId[];
  /** The store currency and each plan's price, as set in Lemon Squeezy. */
  currency?: string;
  prices: Partial<Record<PlanId, number>>;
}

export async function fetchWebPlans(): Promise<WebPlans> {
  try {
    const response = await fetch("/api/lemonsqueezy/checkout");
    const body = (await response.json()) as { plans?: unknown; currency?: unknown; prices?: unknown };
    const plans = Array.isArray(body.plans) ? body.plans.filter(isPlanId) : [];
    const prices: WebPlans["prices"] = {};
    if (body.prices && typeof body.prices === "object") {
      for (const plan of PLAN_IDS) {
        const value = (body.prices as Record<string, unknown>)[plan];
        if (typeof value === "number" && value > 0) prices[plan] = value;
      }
    }
    return {
      plans: plans.length > 0 ? plans : [...PLAN_IDS],
      currency: typeof body.currency === "string" ? body.currency : undefined,
      prices,
    };
  } catch {
    return { plans: [...PLAN_IDS], prices: {} };
  }
}
