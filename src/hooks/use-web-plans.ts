"use client";

import { useEffect, useState } from "react";
import { DEFAULT_PLAN, PLAN_IDS, type PlanId, type WebPrices } from "@/lib/plans";
import { fetchWebPlans } from "@/services/billing.service";

/**
 * The Premium plans the website can sell right now, their prices (from
 * Lemon Squeezy) and which one is selected. `loading` until the server
 * answers; nothing is offered before that, so no price is ever guessed.
 */
export function useWebPlans(enabled = true) {
  const [plans, setPlans] = useState<PlanId[]>([]);
  const [prices, setPrices] = useState<WebPrices>({});
  const [loading, setLoading] = useState(enabled);
  const [selected, setSelected] = useState<PlanId>(DEFAULT_PLAN);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetchWebPlans().then((answer) => {
      if (cancelled) return;
      const available = answer ? PLAN_IDS.filter((plan) => answer.plans.includes(plan)) : [];
      setPlans(available);
      setPrices(answer?.prices ?? {});
      setLoading(false);
      setSelected((current) => (available.includes(current) || available.length === 0 ? current : available[0]));
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { plans, prices, loading, selected, setSelected };
}
