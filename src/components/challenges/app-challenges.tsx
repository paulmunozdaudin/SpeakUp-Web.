"use client";

import Link from "next/link";
import { Check, ChevronRight, Crown, Lock, Zap } from "lucide-react";
import { CHALLENGE_TYPES } from "@/types";
import { useSessions } from "@/hooks/use-sessions";
import { useDict } from "@/lib/i18n";
import {
  computeChallengeProgress,
  DAILY_BONUS_XP,
  fill,
  LEVEL_THRESHOLDS,
} from "@/lib/challenges";
import { CHALLENGE_COLORS, CHALLENGE_ICONS } from "@/components/challenges/challenge-icons";
import { DailyHero } from "@/components/app/daily-hero";
import { XpCard } from "@/components/app/xp-card";
import { FreeQuotaPill } from "@/components/billing/free-quota-pill";
import { useFreeQuota } from "@/hooks/use-free-quota";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";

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
  // Out of free practices: the list shows it, and leads to Premium.
  const locked = useFreeQuota()?.left === 0;

  return (
    <div className="space-y-5">
      <h1 className="text-[34px] font-bold leading-none tracking-tight">{c.title}</h1>

      {loading ? <Skeleton className="h-[104px] rounded-3xl" /> : <XpCard progress={progress} />}

      <DailyHero done={progress.dailyDone} loading={loading} />

      <FreeQuotaPill />

      <section>
        <div className="mb-2.5 flex items-baseline justify-between gap-3 px-0.5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">{c.chooseTitle}</h2>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#facc15]">
            <Zap className="h-3.5 w-3.5" fill="currentColor" />
            {fill(a.xpPerChallenge, { n: 100 })}
          </span>
        </div>
        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-3xl bg-surface">
          {CHALLENGE_TYPES.map((type) => {
            const Icon = CHALLENGE_ICONS[type];
            const color = CHALLENGE_COLORS[type];
            return (
              <Link
                key={type}
                href={locked ? "/premium?limit=1" : `/challenges/play?type=${type}`}
                className="flex items-center gap-3.5 px-4 py-3.5"
              >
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
                {locked ? (
                  <Lock className="h-4.5 w-4.5 shrink-0 text-[#eab308]" />
                ) : (
                  <ChevronRight className="h-5 w-5 shrink-0 text-[#71717a]" />
                )}
              </Link>
            );
          })}
        </div>
      </section>

      {/* The path ahead */}
      {!loading && (
        <section>
          <h2 className="mb-2.5 px-0.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted">
            {c.pathTitle}
          </h2>
          <div className="rounded-3xl bg-surface px-4 py-2.5">
            <ol className="space-y-0.5">
              {c.levels.map((name, index) => {
                const reached = progress.xp >= LEVEL_THRESHOLDS[index];
                const current = index === progress.level.index;
                return (
                  <li key={name} className="flex items-center gap-3 py-1.5">
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                        reached ? "bg-[#facc15] text-[#422006]" : "bg-surface-muted text-[#71717a]",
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
                        current ? "font-semibold text-[#facc15]" : reached ? "font-medium" : "text-muted",
                      )}
                    >
                      {name}
                    </span>
                    <span className="text-xs tabular-nums text-muted">{LEVEL_THRESHOLDS[index]} XP</span>
                  </li>
                );
              })}
            </ol>
            <p className="border-t border-white/[0.06] py-2.5 text-[12.5px] leading-snug text-muted">
              {fill(c.xpRule, { bonus: DAILY_BONUS_XP })}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
