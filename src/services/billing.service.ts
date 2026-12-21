"use client";

/**
 * Billing service: thin wrapper around our Lemon Squeezy API routes.
 * Components never call /api/lemonsqueezy/* directly, so the
 * request/response shape stays a one-file change.
 */

import { isPlanId, WEB_PRICES_KEY, type PlanId, type WebPrices } from "@/lib/plans";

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
    ...(payload === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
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
export function startProCheckout(plan: PlanId = "monthly"): Promise<BillingResult> {
  return startFlow("/api/lemonsqueezy/checkout", { plan });
}

/** Redirects the browser to the Lemon Squeezy Customer Portal. */
export function openBillingPortal(): Promise<BillingResult> {
  return startFlow("/api/lemonsqueezy/portal");
}

/** The plans the website can sell right now and their prices, as Lemon
 *  Squeezy has them (see GET on the checkout route). Null when the
 *  question can't be asked: then nothing is offered, never a made-up price. */
export async function fetchWebPlans(): Promise<{ plans: PlanId[]; prices: WebPrices } | null> {
  try {
    const response = await fetch("/api/lemonsqueezy/checkout");
    if (!response.ok) return null;
    const body = (await response.json()) as { plans?: unknown; prices?: WebPrices };
    const prices = body.prices ?? {};
    const plans = Array.isArray(body.plans) ? body.plans.filter(isPlanId).filter((plan) => prices[plan]) : [];
    try {
      window.localStorage.setItem(WEB_PRICES_KEY, JSON.stringify(prices));
    } catch {
      // Storage unavailable: the price hints just show no price.
    }
    return { plans, prices };
  } catch {
    return null;
  }
}
