"use client";

import { useState } from "react";
import Link from "next/link";
import { Crown, Flame, Lock, Medal, Mic, Settings, Target, Timer, UserPlus } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useMounted } from "@/hooks/use-mounted";
import { useOnboarding } from "@/hooks/use-onboarding";
import { onboardingGoals } from "@/lib/onboarding";
import { usePremium } from "@/hooks/use-premium";
import { useSessions } from "@/hooks/use-sessions";
import { useUser } from "@/hooks/use-user";
import { useDict, useLocale } from "@/lib/i18n";
import { computeChallengeProgress, fill } from "@/lib/challenges";
import { formatEuros, PLANS, pricePerWeek } from "@/lib/plans";
import { weekActivity, EMPTY_WEEK } from "@/lib/app-progress";
import { ListRow } from "@/components/app/practice-list";
import { Figures, SectionTitle } from "@/components/app/plain";
import { XpCard } from "@/components/app/xp-card";
import { scoreColor } from "@/components/app/ring";
import { WeekStrip } from "@/components/app/week-strip";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";

/** Same order as d.profile.achievementsList. */
const ACHIEVEMENTS: LucideIcon[] = [Mic, Flame, Medal, Timer];

/**
 * The profile inside the app: who you are and how far you have come —
 * level, figures, then Premium, the account, the plan and Settings as one
 * list, this week and your achievements. Plain sections, no cards.
 */
export function AppProfile() {
  const d = useDict();
  const a = d.appUi;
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

  const planSummary = [...onboardingGoals(plan).map((g) => o.goals[g]), ...(plan?.focus ?? []).map((area) => o.focus[area])]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto max-w-md">
      <div className="flex items-center justify-between">
        <h1 className="text-[34px] font-bold leading-none tracking-tight">{d.profile.title}</h1>
        <Link
          href="/settings"
          aria-label={a.settings}
          className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-foreground active:opacity-60"
        >
          <Settings className="h-[22px] w-[22px]" strokeWidth={1.8} />
        </Link>
      </div>

      {/* Who you are */}
      <section className="mt-7 flex items-center gap-4">
        <span className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full bg-accent text-[26px] font-bold text-white">
          {name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[22px] font-bold leading-tight tracking-tight">{name}</p>
          {!userLoading && <p className="mt-0.5 truncate text-[14px] text-muted">{user?.email ?? d.profile.guestBadge}</p>}
        </div>
      </section>

      {/* Level and XP */}
      {loading ? <Skeleton className="mt-7 h-[72px] rounded-xl" /> : <XpCard progress={progress} className="mt-7" />}

      {/* Figures */}
      {!loading && (
        <Figures
          className="mt-8"
          items={[
            { label: a.practices, value: stats.totalSessions },
            {
              label: a.avgScore,
              value: stats.totalSessions ? stats.averageScore : "–",
              color: stats.totalSessions ? scoreColor(stats.averageScore) : undefined,
            },
            {
              // At zero, an invitation rather than a cold "0".
              label: stats.currentStreakDays > 0 ? a.streak : a.streakStart,
              value: (
                <>
                  <Flame className="h-5 w-5" />
                  {stats.currentStreakDays}
                </>
              ),
              color: stats.currentStreakDays > 0 ? "#f97316" : undefined,
            },
          ]}
        />
      )}

      {/* Premium, the account and the plan: one list */}
      <div className="mt-8 divide-y divide-border border-y border-border">
        {!premium.loading && (
          <ListRow
            href="/premium"
            icon={Crown}
            title={premium.isPremium ? d.premium.profileActive : d.premium.profileCta}
            hint={
              premium.isPremium
                ? d.premium.profileActiveHint
                : fill(d.premium.profileHint, { price: formatEuros(pricePerWeek(PLANS.yearly.price, "yearly"), locale) })
            }
          />
        )}
        {!userLoading && !user && <ListRow href="/signup" icon={UserPlus} title={a.guestCta} hint={a.guestHint} />}
        <ListRow
          href="/welcome?edit=1"
          icon={Target}
          title={planSummary ? o.profileTitle : a.definePlan}
          hint={planSummary || a.definePlanHint}
        />
        <ListRow href="/settings" icon={Settings} title={a.settings} />
      </div>

      {/* This week */}
      <section className="mt-10">
        <SectionTitle aside={fill(a.weekCount, { n: weekDone })}>{a.thisWeek}</SectionTitle>
        <WeekStrip days={week} className="mt-4" />
      </section>

      {/* Achievements */}
      <section className="mt-10">
        <SectionTitle>{d.profile.achievements}</SectionTitle>
        <div className="mt-4 grid grid-cols-4 gap-2 text-center">
          {d.profile.achievementsList.map((achievement, index) => {
            const Icon = ACHIEVEMENTS[index];
            const got = unlocked[index];
            return (
              <button
                key={achievement.name}
                type="button"
                onClick={() => setSelected(selected === index ? null : index)}
                className="flex cursor-pointer flex-col items-center gap-2"
              >
                <span
                  className={cn(
                    "flex h-[58px] w-[58px] items-center justify-center rounded-full border-2",
                    got ? "border-[var(--xp)] text-[var(--xp)]" : "border-border text-muted/50",
                    selected === index && "ring-2 ring-foreground/20 ring-offset-2 ring-offset-background",
                  )}
                >
                  <Icon className="h-6 w-6" strokeWidth={1.8} />
                </span>
                <span className={cn("text-[12px] font-medium leading-tight", !got && "text-muted")}>
                  {achievement.name}
                </span>
              </button>
            );
          })}
        </div>
        {selected !== null && (
          <p className="mt-4 flex items-baseline gap-2 text-[13.5px] leading-snug">
            <span className="flex-1 text-muted">{d.profile.achievementsList[selected].description}</span>
            <span className={cn("inline-flex shrink-0 items-center gap-1 font-semibold", unlocked[selected] ? "text-success" : "text-muted")}>
              {!unlocked[selected] && <Lock className="h-3.5 w-3.5" />}
              {unlocked[selected] ? a.unlocked : a.locked}
            </span>
          </p>
        )}
      </section>
    </div>
  );
}
