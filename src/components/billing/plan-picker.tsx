"use client";

import { Check } from "lucide-react";
import { useDict, useLocale } from "@/lib/i18n";
import { PAYWALL_COPY, storeCopy } from "@/lib/paywall-copy";
import { fill } from "@/lib/challenges";
import { formatPrice, PLAN_IDS, pricePerWeek, savingVsWeekly, type PlanId } from "@/lib/plans";
import { cn } from "@/utils/cn";

export interface PlanPrice {
  price: number;
  /** As it should be shown, currency included. */
  priceString: string;
  /** The store's currency (ISO code); euros when absent (the website). */
  currency?: string;
  /** Free-trial days this person can still get on the plan. */
  trialDays?: number;
}

/**
 * The three Premium plans as a single choice: price per period, what it
 * comes to per week, its free trial and how much it saves against paying
 * weekly. What will be charged (the full price of the period) is always the
 * most prominent of them: App Store rule 3.1.2.
 */
export function PlanPicker({
  prices,
  selected,
  onSelect,
  disabled,
}: {
  /** Only the plans present here are offered. */
  prices: Partial<Record<PlanId, PlanPrice>>;
  selected: PlanId;
  onSelect: (plan: PlanId) => void;
  disabled?: boolean;
}) {
  const d = useDict();
  const m = d.premium;
  const { locale } = useLocale();
  const p = storeCopy(PAYWALL_COPY[locale]);
  const weekly = prices.weekly?.price ?? 0;
  const offered = PLAN_IDS.filter((plan) => prices[plan]);
  const best = offered.reduce<PlanId | null>(
    (top, plan) =>
      top === null || pricePerWeek(prices[plan]!.price, plan) < pricePerWeek(prices[top]!.price, top) ? plan : top,
    null,
  );

  return (
    <div role="radiogroup" aria-label={m.choosePlan} className="space-y-2.5">
      {offered.map((plan) => {
        const price = prices[plan]!;
        const active = plan === selected;
        const saving = savingVsWeekly(price.price, plan, weekly);
        return (
          <button
            key={plan}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onSelect(plan)}
            className={cn(
              "relative flex w-full cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors disabled:opacity-60",
              active ? "border-accent bg-accent-soft" : "border-border bg-surface",
            )}
          >
            {plan === best && offered.length > 1 && (
              <span className="absolute -top-2.5 right-3 rounded-full bg-[#facc15] px-2.5 py-0.5 text-[11px] font-bold text-[#422006]">
                {m.best}
              </span>
            )}
            <span
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                active ? "border-accent bg-accent text-white" : "border-border",
              )}
            >
              {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2">
                <span className="text-[15.5px] font-bold">{m.plans[plan]}</span>
                {saving > 0 && (
                  <span className="whitespace-nowrap rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-bold text-success">
                    {fill(m.save, { n: saving })}
                  </span>
                )}
              </span>
              {plan !== "weekly" && (
                <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">
                  {fill(m.perWeek, { price: formatPrice(pricePerWeek(price.price, plan), locale, price.currency) })}
                </span>
              )}
              {price.trialDays ? (
                <span className="block text-[12.5px] leading-snug text-muted">
                  {fill(p.trialPlanHint, { n: price.trialDays })}
                </span>
              ) : null}
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-[22px] font-extrabold leading-tight tracking-tight tabular-nums">{price.priceString}</span>
              <span className="block text-[11.5px] text-muted">{m.per[plan]}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
