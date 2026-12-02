"use client";

import Link from "next/link";
import { ChevronRight, Crown } from "lucide-react";
import { useFreeQuota } from "@/hooks/use-free-quota";
import { useDict } from "@/lib/i18n";
import { fill } from "@/lib/challenges";
import { cn } from "@/utils/cn";

/**
 * For free users: how many free practices are left this week, and the way
 * to lift the limit. Renders nothing for Premium (or while that is still
 * unknown), so it can be dropped anywhere a practice starts.
 */
export function FreeQuotaPill({ className }: { className?: string }) {
  const d = useDict();
  const a = d.appUi;
  const quota = useFreeQuota();
  if (!quota) return null;
  const out = quota.left === 0;

  // A quiet line, not a box: it informs, it does not compete with the
  // screen's main action. It only stands out once the free ones are used up.
  return (
    <Link
      href={out ? "/premium?limit=1" : "/premium"}
      className={cn(
        "flex items-center gap-2.5 text-[13px] leading-snug text-muted active:opacity-60",
        out && "rounded-xl bg-[color-mix(in_srgb,var(--xp)_14%,transparent)] px-3.5 py-3 text-foreground",
        className,
      )}
    >
      <Crown className="h-4 w-4 shrink-0 text-[var(--xp)]" />
      <span className="min-w-0 flex-1">
        <span className={cn(out && "font-semibold")}>
          {out ? a.freeLeftNone : quota.left === 1 ? a.freeLeftOne : fill(a.freeLeftMany, { n: quota.left })}
        </span>
        {" · "}
        <span className="font-medium text-foreground underline decoration-foreground/25 underline-offset-2">
          {out ? a.freeDaily : a.freeUnlock}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted/60" />
    </Link>
  );
}
