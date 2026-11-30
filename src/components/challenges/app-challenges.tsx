"use client";

import Link from "next/link";
import { Check, ChevronRight, Crown, Lock, Zap } from "lucide-react";
import { CHALLENGE_TYPES } from "@/types";
import type { ChallengeType } from "@/types";
import { useSessions } from "@/hooks/use-sessions";
import { useDict } from "@/lib/i18n";
import {
  computeChallengeProgress,
  DAILY_BONUS_XP,
  fill,
  LEVEL_THRESHOLDS,
} from "@/lib/challenges";
import { CHALLENGE_ICONS } from "@/components/challenges/challenge-icons";
import { DailyHero } from "@/components/app/daily-hero";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";

/** One colour per challenge, so the list reads at a glance. */
const CHALLENGE_COLORS: Record<ChallengeType, string> = {
  improvise: "#8b7cf8",
  reading: "#38bdf8",
  explain: "#fbbf24",
  noFillers: "#f472b6",
  story: "#34d399",
};

/**
 * The Challenges tab in the app: today's challenge, the five exercises as
 * a list that says what each one is, and the level with the path ahead.
 * (Scores over time and past challenges live in the Progress tab.)
 */
export function AppChallenges() {
  const d = useDict();
  const a = d.appUi;
  const c = d.challenges;
  const { sessions, loading } = useSessions();
  const progress = computeChallengeProgress(sessions);
  const nextLevelName = progress.level.next === null ? null : c.levels[progress.level.index + 1];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-[34px] font-bold leading-none tracking-tight">{c.title}</h1>
        {!loading && (
          <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1.5 text-[13px] font-semibold text-[#a5b4fc]">
            <Zap className="h-3.5 w-3.5" />
            {progress.xp} XP
          </span>
        )}
      </div>

      <DailyHero done={progress.dailyDone} loading={loading} />

      <section>
        <h2 className="mb-2.5 px-0.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted">
          {c.chooseTitle}
        </h2>
        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-3xl bg-surface">
          {CHALLENGE_TYPES.map((type) => {
            const Icon = CHALLENGE_ICONS[type];
            const color = CHALLENGE_COLORS[type];
            return (
              <Link key={type} href={`/challenges/play?type=${type}`} className="flex items-center gap-3.5 px-4 py-3.5">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px]"
                  style={{ backgroundColor: `color-mix(in srgb, ${color} 18%, transparent)`, color }}
                >
                  <Icon className="h-5.5 w-5.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15.5px] font-semibold">{c.types[type].name}</span>
                  <span className="mt-0.5 line-clamp-2 block text-[12.5px] leading-snug text-muted">
                    {c.types[type].description}
                  </span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-[#71717a]" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Level and the path ahead */}
      {loading ? (
        <Skeleton className="h-64 rounded-3xl" />
      ) : (
        <section>
          <h2 className="mb-2.5 px-0.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted">
            {a.yourLevel}
          </h2>
          <div className="rounded-3xl bg-surface p-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="truncate text-xl font-bold tracking-tight">
                {fill(d.appHome.levelLine, { n: progress.level.index + 1, name: c.levels[progress.level.index] })}
              </p>
              <span className="shrink-0 text-[13px] font-semibold tabular-nums text-[#a5b4fc]">{progress.xp} XP</span>
            </div>
            <span className="mt-3 block h-2.5 overflow-hidden rounded-full bg-surface-muted">
              <span
                className="block h-full rounded-full bg-[linear-gradient(90deg,#818cf8,#6366f1)]"
                style={{ width: `${Math.max(4, Math.round(progress.level.progress * 100))}%` }}
              />
            </span>
            <p className="mt-2 text-[12.5px] leading-snug text-muted">
              {progress.level.next !== null && nextLevelName
                ? `${fill(c.xpToNext, { xp: progress.level.next - progress.xp, level: nextLevelName })}. `
                : ""}
              {progress.level.isMax ? c.maxLevel : fill(c.xpRule, { bonus: DAILY_BONUS_XP })}
            </p>

            <ol className="mt-4 space-y-0.5 border-t border-white/[0.06] pt-3">
              {c.levels.map((name, index) => {
                const reached = progress.xp >= LEVEL_THRESHOLDS[index];
                const current = index === progress.level.index;
                return (
                  <li key={name} className="flex items-center gap-3 py-1.5">
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                        reached ? "bg-[#6366f1] text-white" : "bg-surface-muted text-[#71717a]",
                      )}
                    >
                      {reached ? (
                        index === LEVEL_THRESHOLDS.length - 1 ? (
                          <Crown className="h-3 w-3" />
                        ) : (
                          <Check className="h-3 w-3" strokeWidth={3} />
                        )
                      ) : (
                        <Lock className="h-3 w-3" />
                      )}
                    </span>
                    <span
                      className={cn(
                        "flex-1 text-sm",
                        current ? "font-semibold text-[#a5b4fc]" : reached ? "font-medium" : "text-muted",
                      )}
                    >
                      {name}
                    </span>
                    <span className="text-xs tabular-nums text-muted">{LEVEL_THRESHOLDS[index]} XP</span>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}
    </div>
  );
}
