"use client";

import { Zap } from "lucide-react";
import { useDict } from "@/lib/i18n";
import { fill, type computeChallengeProgress } from "@/lib/challenges";
import { cn } from "@/utils/cn";

/** The colour of XP everywhere in the app: it reads as a reward. */
export const XP_COLOR = "var(--xp)";

/**
 * Level and XP, without a box: the level's name, the XP total in gold, a
 * thin bar towards the next level and how much is left.
 */
export function XpCard({
  progress,
  className,
}: {
  progress: ReturnType<typeof computeChallengeProgress>;
  className?: string;
}) {
  const d = useDict();
  const c = d.challenges;
  const { level, xp } = progress;
  const nextLevelName = level.next === null ? null : c.levels[level.index + 1];

  return (
    <section className={cn(className)}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="truncate text-[17px] font-semibold leading-tight">
          {fill(d.appHome.levelLine, { n: level.index + 1, name: c.levels[level.index] })}
        </p>
        <p
          className="inline-flex shrink-0 items-center gap-1 text-[20px] font-bold leading-none tabular-nums"
          style={{ color: XP_COLOR }}
        >
          <Zap className="h-[18px] w-[18px]" fill="currentColor" />
          {xp} XP
        </p>
      </div>
      <span className="mt-3 block h-2 overflow-hidden rounded-full bg-foreground/10">
        <span
          className="block h-full rounded-full transition-[width] duration-700"
          style={{ width: `${Math.max(3, Math.round(level.progress * 100))}%`, backgroundColor: XP_COLOR }}
        />
      </span>
      <p className="mt-2 text-[13px] text-muted">
        {level.next !== null && nextLevelName
          ? fill(c.xpToNext, { xp: level.next - xp, level: nextLevelName })
          : d.appUi.xpMaxLevel}
      </p>
    </section>
  );
}
