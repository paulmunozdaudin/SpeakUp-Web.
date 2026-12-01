"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Crown, Flame, Lock, Medal, Mic, Settings, Target, Timer, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useMounted } from "@/hooks/use-mounted";
import { useOnboarding } from "@/hooks/use-onboarding";
import { usePremium } from "@/hooks/use-premium";
import { useSessions } from "@/hooks/use-sessions";
import { useUser } from "@/hooks/use-user";
import { useDict, useLocale } from "@/lib/i18n";
import { computeChallengeProgress, fill } from "@/lib/challenges";
import { formatEuros, PLANS, pricePerWeek } from "@/lib/plans";
import { FOCUS_COLORS, weekActivity, EMPTY_WEEK } from "@/lib/app-progress";
import { scoreColor } from "@/components/app/ring";
import { WeekStrip } from "@/components/app/week-strip";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";

/** Same order as d.profile.achievementsList. */
const ACHIEVEMENTS: { icon: LucideIcon; color: string }[] = [
  { icon: Mic, color: "#8b7cf8" },
  { icon: Flame, color: "#fb923c" },
  { icon: Medal, color: "#fbbf24" },
  { icon: Timer, color: "#34d399" },
];

/**
 * The profile inside the app: who you are and how far you have come —
 * level, figures, this week, your plan and your achievements. Everything
 * you can change lives one tap away, in Settings.
 */
export function AppProfile() {
  const d = useDict();
  const a = d.appUi;
  const c = d.challenges;
  const o = d.onboarding;
  const mounted = useMounted();
  const { user, loading: userLoading } = useUser();
  const { sessions, stats, loading } = useSessions();
  const plan = useOnboarding();
  const premium = usePremium();
  const { locale } = useLocale();
  const progress = computeChallengeProgress(sessions);
  const [selected, setSelected] = useState<number | null>(null);

  const name =
    (user?.user_metadata?.full_name as string | undefined) || plan?.name || d.profile.guestName;
  const week = mounted ? weekActivity(sessions) : EMPTY_WEEK;
  const weekDone = week.filter((day) => day.done).length;

  // Matches the fixed order of d.profile.achievementsList: first practice,
  // 7-day streak, 90+ clarity on any session, 50 total practices.
  const unlocked = [
    stats.totalSessions >= 1,
    stats.currentStreakDays >= 7,
    sessions.some((s) => s.analysis.metrics.clarity.score >= 90),
    stats.totalSessions >= 50,
  ];

  const figures = [
    { label: a.practices, value: String(stats.totalSessions), color: undefined },
    {
      label: a.avgScore,
      value: stats.totalSessions ? String(stats.averageScore) : "–",
      color: stats.totalSessions ? scoreColor(stats.averageScore) : undefined,
    },
    { label: a.streak, value: String(stats.currentStreakDays), color: "#fb923c", flame: true },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between pb-1.5">
        <h1 className="text-[34px] font-bold leading-none tracking-tight">{d.profile.title}</h1>
        <Link
          href="/settings"
          aria-label={a.settings}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-foreground"
        >
          <Settings className="h-5 w-5" />
        </Link>
      </div>

      {/* Who you are and your level */}
      <section className="flex items-center gap-4 rounded-3xl bg-[linear-gradient(140deg,#1e1b4b,#131316_70%)] p-[18px]">
        <span className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-full bg-[linear-gradient(140deg,#8b7cf8,#4f46e5)] text-[28px] font-bold text-white">
          {name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[21px] font-bold leading-tight tracking-tight">{name}</p>
          <p className="mt-0.5 truncate text-[13px] font-semibold text-[#a5b4fc]">
            {fill(d.appHome.levelLine, { n: progress.level.index + 1, name: c.levels[progress.level.index] })}
          </p>
          <p className="mt-2 flex items-baseline gap-1 text-[22px] font-extrabold leading-none tabular-nums text-[#facc15]">
            <Zap className="h-4.5 w-4.5 self-center" fill="currentColor" />
            {progress.xp}
            <span className="text-xs font-bold">XP</span>
            {progress.level.next !== null && (
              <span className="ml-1 text-xs font-medium text-muted">/ {progress.level.next}</span>
            )}
          </p>
          <span className="mt-2 block h-2 overflow-hidden rounded-full bg-white/10">
            <span
              className="block h-full rounded-full bg-[linear-gradient(90deg,#f59e0b,#facc15)]"
              style={{ width: `${Math.max(4, Math.round(progress.level.progress * 100))}%` }}
            />
          </span>
        </div>
      </section>

      {/* Premium: the offer, or the status once subscribed */}
      {!premium.loading && (
        <Link
          href="/premium"
          className={cn(
            "flex items-center gap-3.5 rounded-3xl px-4 py-3.5",
            premium.isPremium
              ? "border border-[#facc15]/25 bg-[linear-gradient(140deg,rgba(250,204,21,0.12),#131316_60%)]"
              : "bg-[linear-gradient(120deg,#fde047,#f59e0b)] text-[#422006]",
          )}
        >
          <span
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
              premium.isPremium ? "bg-[#facc15] text-[#422006]" : "bg-[#422006]/15",
            )}
          >
            <Crown className="h-5.5 w-5.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-bold leading-tight">
              {premium.isPremium ? d.premium.profileActive : d.premium.profileCta}
            </span>
            <span className={cn("mt-0.5 block text-[12.5px] leading-snug", premium.isPremium ? "text-muted" : "opacity-80")}>
              {premium.isPremium
                ? d.premium.profileActiveHint
                : fill(d.premium.profileHint, {
                    price: formatEuros(pricePerWeek(PLANS.yearly.price, "yearly"), locale),
                  })}
            </span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 opacity-70" />
        </Link>
      )}

      {/* Guests: what an account adds */}
      {!userLoading && !user && (
        <Link href="/signup" className="flex items-center gap-3 rounded-3xl bg-surface px-4 py-3.5">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">{a.guestCta}</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-muted">{a.guestHint}</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
        </Link>
      )}

      {/* Figures */}
      {loading ? (
        <Skeleton className="h-[78px] rounded-3xl" />
      ) : (
        <div className="grid grid-cols-3 gap-2.5 text-center">
          {figures.map((figure) => (
            <div key={figure.label} className="rounded-3xl bg-surface px-1.5 py-3.5">
              <p
                className="flex items-center justify-center gap-1 text-2xl font-bold tabular-nums"
                style={{ color: figure.color }}
              >
                {figure.flame && <Flame className="h-5 w-5" />}
                {figure.value}
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted">{figure.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* This week */}
      <section className="rounded-3xl bg-surface px-4 py-[15px]">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">{a.thisWeek}</h2>
          <span className="text-[11.5px] text-muted">{fill(a.weekCount, { n: weekDone })}</span>
        </div>
        <WeekStrip days={week} className="mt-3" />
      </section>

      {/* Plan from the welcome questions */}
      <Link href="/welcome?edit=1" className="block rounded-3xl bg-surface px-4 py-[15px]">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">{o.profileTitle}</h2>
          <span className="text-[13px] font-semibold text-[#818cf8]">{o.edit}</span>
        </div>
        {plan?.goal || plan?.focus?.length ? (
          <>
            {plan.goal && <p className="mt-2 font-semibold">{o.goals[plan.goal]}</p>}
            {plan.focus && plan.focus.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {plan.focus.map((area) => (
                  <span
                    key={area}
                    className="rounded-full px-3 py-1.5 text-[13px] font-semibold"
                    style={{
                      backgroundColor: `color-mix(in srgb, ${FOCUS_COLORS[area]} 15%, transparent)`,
                      color: FOCUS_COLORS[area],
                    }}
                  >
                    {o.focus[area]}
                  </span>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="mt-2 flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-[#a5b4fc]">
              <Target className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-semibold">{a.definePlan}</span>
              <span className="block text-[13px] text-muted">{a.definePlanHint}</span>
            </span>
          </div>
        )}
      </Link>

      {/* Achievements */}
      <section className="pt-1.5">
        <h2 className="px-0.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted">
          {d.profile.achievements}
        </h2>
        <div className="mt-2.5 grid grid-cols-4 gap-2 text-center">
          {d.profile.achievementsList.map((achievement, index) => {
            const { icon: Icon, color } = ACHIEVEMENTS[index];
            const got = unlocked[index];
            return (
              <button
                key={achievement.name}
                type="button"
                onClick={() => setSelected(selected === index ? null : index)}
                className="flex cursor-pointer flex-col items-center gap-1.5"
              >
                <span
                  className={cn(
                    "flex h-[62px] w-[62px] items-center justify-center rounded-full border-2",
                    !got && "border-border bg-surface text-[#52525b]",
                    selected === index && "ring-2 ring-white/25 ring-offset-2 ring-offset-background",
                  )}
                  style={
                    got
                      ? { borderColor: color, color, backgroundColor: `color-mix(in srgb, ${color} 20%, transparent)` }
                      : undefined
                  }
                >
                  <Icon className="h-6.5 w-6.5" />
                </span>
                <span className={cn("text-[11.5px] font-semibold leading-tight", !got && "text-muted")}>
                  {achievement.name}
                </span>
              </button>
            );
          })}
        </div>
        {selected !== null && (
          <p className="mt-3 flex items-center gap-2 rounded-2xl bg-surface px-4 py-3 text-[13px]">
            {!unlocked[selected] && <Lock className="h-3.5 w-3.5 shrink-0 text-muted" />}
            <span className="flex-1">{d.profile.achievementsList[selected].description}</span>
            <span className={cn("shrink-0 font-semibold", unlocked[selected] ? "text-success" : "text-muted")}>
              {unlocked[selected] ? a.unlocked : a.locked}
            </span>
          </p>
        )}
      </section>
    </div>
  );
}
