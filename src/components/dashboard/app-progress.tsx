"use client";

import Link from "next/link";
import { ChevronRight, Crown, Flame } from "lucide-react";
import { useMounted } from "@/hooks/use-mounted";
import { useSessions } from "@/hooks/use-sessions";
import { useFreeQuota } from "@/hooks/use-free-quota";
import { paywallHref } from "@/lib/paywall-entry";
import { computeChallengeProgress } from "@/lib/challenges";
import { useDict } from "@/lib/i18n";
import { fill } from "@/lib/challenges";
import { SKILL_COLORS, skillAverages, weekActivity, EMPTY_WEEK } from "@/lib/app-progress";
import { toSummary } from "@/services/sessions.service";
import { scoreColor } from "@/components/app/ring";
import { Figures, SectionTitle, SkillBars } from "@/components/app/plain";
import { SessionRow } from "@/components/app/session-row";
import { WeekStrip } from "@/components/app/week-strip";
import { Skeleton } from "@/components/ui/skeleton";
import { scoreLabelKey } from "@/utils/score";

const CHART = { width: 600, height: 150, pad: 10 };

/**
 * Progress, on the website and in the app: the average as one big number,
 * three figures, this week, each skill as a bar, how the score moves and
 * the latest practices. Plain sections, no cards.
 */
export function AppProgress() {
  const d = useDict();
  const a = d.appUi;
  const mounted = useMounted();
  const { sessions, stats, loading } = useSessions();

  const has = stats.totalSessions > 0;
  const best = sessions.reduce((max, s) => Math.max(max, s.analysis.overallScore), 0);
  const week = mounted ? weekActivity(sessions) : EMPTY_WEEK;
  const skills = skillAverages(sessions);
  const recent = sessions.slice(0, 4);
  const locked = useFreeQuota()?.left === 0;
  const { level, xp } = computeChallengeProgress(sessions);
  const nextLevel = level.next === null ? null : d.challenges.levels[level.index + 1];

  // Latest practice against the average of the ones before it.
  const improvement =
    sessions.length >= 2
      ? Math.round(
          sessions[0].analysis.overallScore -
            sessions.slice(1).reduce((sum, s) => sum + s.analysis.overallScore, 0) / (sessions.length - 1),
        )
      : null;

  const trend = stats.scoreTrend.slice(-12);
  const points = trend.map((point, index) => ({
    x: CHART.pad + (trend.length < 2 ? 0 : index / (trend.length - 1)) * (CHART.width - CHART.pad * 2),
    y: CHART.height - CHART.pad - (point.score / 100) * (CHART.height - CHART.pad * 2),
  }));
  const line = points.map((p) => `${p.x},${p.y}`).join(" ");

  if (loading) {
    return (
      <div className="mx-auto max-w-md">
        <h1 className="text-[34px] font-bold leading-none tracking-tight">{d.nav.dashboard}</h1>
        <Skeleton className="mt-8 h-[88px] rounded-xl" />
        <Skeleton className="mt-6 h-[56px] rounded-xl" />
        <Skeleton className="mt-6 h-40 rounded-xl" />
      </div>
    );
  }

  // Nothing yet: say so, and give the way to the first one.
  if (!has) {
    return (
      <div className="mx-auto max-w-md">
        <h1 className="text-[34px] font-bold leading-none tracking-tight">{d.nav.dashboard}</h1>
        <p className="mt-3 text-[15px] leading-snug text-muted">{a.chartHint}</p>
        <Link
          href="/home"
          className="mt-8 flex h-[54px] items-center justify-center rounded-2xl bg-accent text-base font-semibold text-white active:opacity-80"
        >
          {d.appHome.startLabel}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-[34px] font-bold leading-none tracking-tight">{d.nav.dashboard}</h1>

      {/* The average, as the one number that sums it up */}
      <section className="mt-8 flex items-center gap-5">
        <span
          className="text-[72px] font-bold leading-[0.9] tracking-tighter tabular-nums"
          style={{ color: scoreColor(stats.averageScore) }}
        >
          {stats.averageScore}
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">{a.avgScore}</p>
          <p className="mt-0.5 text-[22px] font-bold leading-tight tracking-tight">
            {d.scoreLabels[scoreLabelKey(stats.averageScore)]}
          </p>
          {improvement !== null && improvement > 0 && (
            <p className="mt-1 text-[13px] font-semibold text-success">{fill(a.aboveAverage, { n: improvement })}</p>
          )}
        </div>
      </section>

      {locked && nextLevel && level.next !== null && (
        <Link
          href={paywallHref("level")}
          className="mt-8 flex items-center gap-3.5 rounded-3xl bg-[#facc15]/12 p-4 active:opacity-80"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(140deg,#fde047,#f59e0b)] text-[#422006]">
            <Crown className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold leading-tight">{fill(a.levelUpTitle, { level: nextLevel })}</span>
            <span className="mt-0.5 block text-[13.5px] leading-snug text-muted">{fill(a.levelUpText, { xp: level.next - xp })}</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted/60" />
        </Link>
      )}

      <Figures
        className="mt-8"
        items={[
          { label: a.practices, value: stats.totalSessions },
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
          { label: a.bestScore, value: Math.round(best), color: scoreColor(best) },
        ]}
      />

      <section className="mt-10">
        <SectionTitle aside={fill(a.weekCount, { n: week.filter((day) => day.done).length })}>{a.thisWeek}</SectionTitle>
        <WeekStrip days={week} className="mt-4" />
      </section>

      <section className="mt-10">
        <SectionTitle aside={a.skillsHint}>{a.skills}</SectionTitle>
        <SkillBars
          className="mt-4"
          items={skills
            .filter((skill): skill is typeof skill & { score: number } => skill.score !== null)
            .map((skill) => ({ label: d.metrics[skill.key], score: skill.score, color: SKILL_COLORS[skill.key] }))}
        />
      </section>

      {trend.length >= 2 && (
        <section className="mt-10">
          <SectionTitle aside={`${trend[0].score} → ${trend[trend.length - 1].score}`}>{a.evolution}</SectionTitle>
          <svg viewBox={`0 0 ${CHART.width} ${CHART.height}`} className="mt-3 w-full text-accent" role="img" aria-label={a.evolution}>
            <polyline points={line} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            {points.map((p, index) => (
              <circle key={index} cx={p.x} cy={p.y} r="6" fill="var(--background)" stroke="currentColor" strokeWidth="3.5" />
            ))}
          </svg>
        </section>
      )}

      <section className="mt-10">
        <SectionTitle
          aside={
            <Link href="/history" className="inline-flex items-center font-semibold text-accent">
              {d.dashboard.viewAll}
              <ChevronRight className="h-4 w-4" />
            </Link>
          }
        >
          {d.appHome.recentTitle}
        </SectionTitle>
        <div className="mt-1 divide-y divide-border">
          {recent.map((session) => (
            <SessionRow key={session.id} session={toSummary(session)} />
          ))}
        </div>
      </section>
    </div>
  );
}
