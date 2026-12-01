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

  return (
    <Link
      href={out ? "/premium?limit=1" : "/premium"}
      className={cn(
        "flex items-center gap-3 rounded-2xl px-3.5 py-2.5",
        out ? "bg-[#facc15]/15" : "bg-surface",
        className,
      )}
    >
      <span
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]",
          out ? "bg-[#facc15] text-[#422006]" : "bg-[#facc15]/15 text-[#eab308]",
        )}
      >
        <Crown className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-semibold leading-tight">
          {out ? a.freeLeftNone : quota.left === 1 ? a.freeLeftOne : fill(a.freeLeftMany, { n: quota.left })}
        </span>
        <span className="mt-0.5 block text-[11.5px] text-muted">
          {out ? a.freeDaily : a.freeUnlock}
        </span>
      </span>
      {/* How many are left, as dots. */}
      <span className="flex shrink-0 items-center gap-1" aria-hidden>
        {Array.from({ length: quota.limit }, (_, index) => (
          <span
            key={index}
            className={cn("h-2 w-2 rounded-full", index < quota.left ? "bg-[#eab308]" : "bg-white/15")}
          />
        ))}
      </span>
      <ChevronRight className="h-4.5 w-4.5 shrink-0 text-muted" />
    </Link>
  );
}
