"use client";

import { Check } from "lucide-react";
import { useDict, useLocale } from "@/lib/i18n";
import { PAYWALL_COPY, storeCopy, trialText } from "@/lib/paywall-copy";
import { fill } from "@/lib/challenges";
import { formatPrice, PLAN_IDS, pricePerWeek, planSaving, type PlanId } from "@/lib/plans";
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
 * comes to per week, its free trial and how much it saves against the
 * dearest plan on offer. What will be charged (the full price of the period) is always the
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
  const offered = PLAN_IDS.filter((plan) => prices[plan]);
  // Long prices (219.900 COP) take a smaller size, the same in every plan so
  // they compare at a glance, and never below the rest of the numbers.
  const longest = Math.max(0, ...offered.map((plan) => prices[plan]!.priceString.length));
  const priceSize = longest > 12 ? "text-[19px]" : longest > 9 ? "text-[21px]" : "text-[24px]";

  return (
    <div role="radiogroup" aria-label={m.choosePlan} className="space-y-2.5">
      {offered.map((plan) => {
        const price = prices[plan]!;
        const active = plan === selected;
        const saving = planSaving(plan, prices);
        return (
          <button
            key={plan}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onSelect(plan)}
            className={cn(
              "block w-full cursor-pointer overflow-hidden rounded-2xl border-2 text-left transition-colors disabled:opacity-60",
              active ? "border-accent bg-accent-soft" : "border-border bg-surface",
            )}
          >
            {/* Only while this person can still get the free trial. */}
            {price.trialDays ? (
              <span
                className={cn(
                  "block px-4 py-1 text-center text-[13px] font-semibold",
                  active ? "bg-accent text-white" : "bg-foreground/10 text-foreground",
                )}
              >
                {trialText(p.trialBand, price.trialDays)}
              </span>
            ) : null}
            <span className="flex items-center gap-3 px-4 py-2.5">
            <span
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                active ? "border-accent bg-accent text-white" : "border-border",
              )}
            >
              {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
            </span>
            <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="min-w-[7.5rem] flex-1">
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
            </span>
            <span className="ml-auto max-w-full text-right">
              <span className={cn("block font-extrabold leading-tight tracking-tight tabular-nums", priceSize)}>{price.priceString}</span>
              <span className="block text-[11.5px] text-muted">{m.per[plan]}</span>
            </span>
            </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
