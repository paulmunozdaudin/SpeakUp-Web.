"use client";

import { useEffect, useState } from "react";
import { DEFAULT_PLAN, PLAN_IDS, type PlanId } from "@/lib/plans";
import { fetchWebPlans } from "@/services/billing.service";

/**
 * The Premium plans the website can sell right now, and which one is
 * selected. Starts with all three and narrows once the server answers, so
 * a plan without a checkout behind it is never offered.
 */
export function useWebPlans(enabled = true) {
  const [plans, setPlans] = useState<PlanId[]>([...PLAN_IDS]);
  const [selected, setSelected] = useState<PlanId>(DEFAULT_PLAN);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetchWebPlans().then((available) => {
      if (cancelled) return;
      setPlans(available);
      setSelected((current) => (available.includes(current) ? current : available[0]));
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { plans, selected, setSelected };
}
