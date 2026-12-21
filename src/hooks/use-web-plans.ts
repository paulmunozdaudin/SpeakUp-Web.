"use client";

import { useEffect, useState } from "react";
import { DEFAULT_PLAN, formatPrice, PLAN_IDS, rememberPrices, type PlanId } from "@/lib/plans";
import { useLocale } from "@/lib/i18n";
import { fetchWebPlans } from "@/services/billing.service";
import { isNativeApp } from "@/lib/native";
import type { PlanPrice } from "@/components/billing/plan-picker";

/**
 * The Premium plans the website can sell right now, their prices (from
 * Lemon Squeezy — never written in the code) and which one is selected.
 * Until the server answers there are no prices, so nothing is offered; a
 * plan without a checkout or a price behind it is never offered.
 */
export function useWebPlans(enabled = true) {
  const { locale } = useLocale();
  const [plans, setPlans] = useState<PlanId[]>([...PLAN_IDS]);
  const [amounts, setAmounts] = useState<{ currency: string; prices: Partial<Record<PlanId, number>> } | null>(null);
  const [selected, setSelected] = useState<PlanId>(DEFAULT_PLAN);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetchWebPlans().then((web) => {
      if (cancelled) return;
      setPlans(web.plans);
      const currency = web.currency ?? "EUR";
      setAmounts({ currency, prices: web.prices });
      const priced = web.plans.filter((plan) => web.prices[plan]);
      setSelected((current) => (priced.includes(current) ? current : (priced[0] ?? current)));
      // In the apps the store's prices are the ones that count.
      if (!isNativeApp()) rememberPrices(
        Object.fromEntries(priced.map((plan) => [plan, { price: web.prices[plan]!, currency }])),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const prices: Partial<Record<PlanId, PlanPrice>> = {};
  if (amounts) {
    for (const plan of plans) {
      const price = amounts.prices[plan];
      if (price) prices[plan] = { price, priceString: formatPrice(price, locale, amounts.currency), currency: amounts.currency };
    }
  }

  return { plans, prices, loaded: amounts !== null, selected, setSelected };
}
