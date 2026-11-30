"use client";

import Link from "next/link";
import { Target } from "lucide-react";
import { useOnboarding } from "@/hooks/use-onboarding";
import { Card, CardTitle } from "@/components/ui/card";
import { useDict } from "@/lib/i18n";

/** The goal and focus areas chosen in the welcome questions, with a way to
 *  change them. Renders nothing until they have been answered. */
export function PlanCard() {
  const d = useDict();
  const o = d.onboarding;
  const plan = useOnboarding();
  if (!plan?.goal && !plan?.focus?.length) return null;

  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <Target className="h-5 w-5" />
          </div>
          <CardTitle>{o.profileTitle}</CardTitle>
        </div>
        <Link href="/welcome?edit=1" className="text-sm font-medium text-accent">
          {o.edit}
        </Link>
      </div>
      {plan.goal && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{o.planGoal}</p>
          <p className="mt-1 text-[15px] font-semibold">{o.goals[plan.goal]}</p>
        </div>
      )}
      {plan.focus && plan.focus.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{o.planFocus}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {plan.focus.map((value) => (
              <span key={value} className="rounded-full bg-accent-soft px-3 py-1.5 text-sm font-medium text-accent">
                {o.focus[value]}
              </span>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
