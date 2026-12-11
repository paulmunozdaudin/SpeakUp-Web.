"use client";

import { Check, ChevronRight, Lock, Zap } from "lucide-react";
import { CHALLENGE_TYPES } from "@/types";
import { useMounted } from "@/hooks/use-mounted";
import { useSessions } from "@/hooks/use-sessions";
import { useDict } from "@/lib/i18n";
import {
  computeChallengeProgress,
  DAILY_BONUS_XP,
  dailyChallenge,
  fill,
  LEVEL_THRESHOLDS,
} from "@/lib/challenges";
import { CHALLENGE_ICONS } from "@/components/challenges/challenge-icons";
import { ListRow } from "@/components/app/practice-list";
import { XpCard, XP_COLOR } from "@/components/app/xp-card";
import { FreeQuotaPill } from "@/components/billing/free-quota-pill";
import { useFreeQuota } from "@/hooks/use-free-quota";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";

const SECTION_TITLE = "text-[13px] font-semibold uppercase tracking-[0.06em] text-muted";

/**
 * Challenges, on the website and in the app: the level, the five
 * one-minute exercises as a list that says what each one is (today's
 * first), and the path of levels ahead. Plain lines, no cards.
 */
export function AppChallenges() {
  const d = useDict();
  const a = d.appUi;
  const c = d.challenges;
  const { sessions, loading } = useSessions();
  const progress = computeChallengeProgress(sessions);
  // Out of free practices: the list shows it, and leads to Premium.
  const locked = useFreeQuota()?.left === 0;
  // Today's challenge depends on the device's date, so only once mounted.
  const mounted = useMounted();
  const daily = mounted ? dailyChallenge().type : null;
  const dailyOpen = daily !== null && !loading && !progress.dailyDone;
  // Today's challenge first, then the newest one ("Look at me"), then the rest.
  const rank = (type: string) => (type === daily ? 0 : type === "eyeContact" ? 1 : 2);
  const types = [...CHALLENGE_TYPES].sort((x, y) => rank(x) - rank(y));

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-[34px] font-bold leading-none tracking-tight">{c.title}</h1>
      <p className="mt-3 text-[15px] leading-snug text-muted">{c.subtitle}</p>

      {loading ? <Skeleton className="mt-8 h-[72px] rounded-xl" /> : <XpCard progress={progress} className="mt-8" />}

      <FreeQuotaPill className="mt-6" />

      <section className="mt-9">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className={SECTION_TITLE}>{a.chooseChallenge}</h2>
          <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold" style={{ color: XP_COLOR }}>
            <Zap className="h-3.5 w-3.5" fill="currentColor" />
            {fill(a.xpPerChallenge, { n: 100 })}
          </span>
        </div>
        <div className="mt-1 divide-y divide-border">
          {types.map((type) => {
            const today = type === daily;
            // The first go at today's challenge is always free.
            const closed = locked && !(today && dailyOpen);
            return (
              <ListRow
                key={type}
                href={closed ? "/premium?limit=1" : `/challenges/play?type=${type}${today && dailyOpen ? "&daily=1" : ""}`}
                icon={CHALLENGE_ICONS[type]}
                title={c.types[type].name}
                hint={c.types[type].description}
                tag={today ? (dailyOpen ? fill(a.todayTag, { n: DAILY_BONUS_XP }) : a.today.charAt(0).toUpperCase() + a.today.slice(1)) : type === "eyeContact" ? d.appHome.featureNew : undefined}
                trailing={
                  closed ? (
                    <Lock className="h-[18px] w-[18px] shrink-0" style={{ color: XP_COLOR }} />
                  ) : (
                    <ChevronRight className="h-5 w-5 shrink-0 text-muted/60" />
                  )
                }
              />
            );
          })}
        </div>
      </section>

      {/* The path ahead */}
      {!loading && (
        <section className="mt-10">
          <h2 className={SECTION_TITLE}>{c.pathTitle}</h2>
          <ol className="mt-2">
            {c.levels.map((name, index) => {
              const reached = progress.xp >= LEVEL_THRESHOLDS[index];
              const current = index === progress.level.index;
              return (
                <li key={name} className="flex items-center gap-3 py-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                    {reached ? (
                      <Check className="h-[18px] w-[18px]" strokeWidth={2.6} style={{ color: XP_COLOR }} />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-foreground/25" />
                    )}
                  </span>
                  <span className={cn("flex-1 text-[15px]", current ? "font-semibold" : reached ? "" : "text-muted")}>
                    {name}
                  </span>
                  <span className="text-[13px] tabular-nums text-muted">{LEVEL_THRESHOLDS[index]} XP</span>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-[13px] leading-snug text-muted">{fill(c.xpRule, { bonus: DAILY_BONUS_XP })}</p>
        </section>
      )}
    </div>
  );
}
