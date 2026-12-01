"use client";

import Link from "next/link";
import { ChevronRight, Flame, Mic, Trophy } from "lucide-react";
import { useMounted } from "@/hooks/use-mounted";
import { useSessions } from "@/hooks/use-sessions";
import { useDict } from "@/lib/i18n";
import { fill } from "@/lib/challenges";
import { SKILL_COLORS, skillAverages, weekActivity, EMPTY_WEEK } from "@/lib/app-progress";
import { toSummary } from "@/services/sessions.service";
import { Ring, scoreColor } from "@/components/app/ring";
import { SessionRow } from "@/components/app/session-row";
import { WeekStrip } from "@/components/app/week-strip";
import { Skeleton } from "@/components/ui/skeleton";
import { scoreLabelKey } from "@/utils/score";

const CHART = { width: 600, height: 150, pad: 10 };

/**
 * The Progress tab in the app: the average as one big number, this week,
 * each skill as a bar, how the score moves and the latest practices.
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

  const tiles = [
    { icon: Mic, label: a.practices, value: String(stats.totalSessions), color: "#8b7cf8" },
    { icon: Flame, label: a.streak, value: String(stats.currentStreakDays), color: "#fb923c" },
    { icon: Trophy, label: a.bestScore, value: has ? String(Math.round(best)) : "–", color: "#fbbf24" },
  ];

  if (loading) {
    return (
      <div className="space-y-3">
        <h1 className="pb-1.5 text-[34px] font-bold leading-none tracking-tight">{d.nav.dashboard}</h1>
        <Skeleton className="h-[136px] rounded-3xl" />
        <Skeleton className="h-[86px] rounded-3xl" />
        <Skeleton className="h-48 rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h1 className="pb-1.5 text-[34px] font-bold leading-none tracking-tight">{d.nav.dashboard}</h1>

      {/* The average, as the one number that sums it up */}
      <section className="flex items-center gap-5 rounded-3xl bg-[linear-gradient(140deg,#1e1b4b,#131316_70%)] p-5">
        <Ring
          value={has ? stats.averageScore : 0}
          size={96}
          thickness={9}
          color={has ? scoreColor(stats.averageScore) : "#3f3f46"}
        >
          <span
            className="text-[32px] font-extrabold leading-none tabular-nums"
            style={{ color: has ? scoreColor(stats.averageScore) : undefined }}
          >
            {has ? stats.averageScore : "–"}
          </span>
        </Ring>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">{a.avgScore}</p>
          <p className="mt-0.5 text-[22px] font-bold leading-tight tracking-tight">
            {has ? d.scoreLabels[scoreLabelKey(stats.averageScore)] : a.noScoreYet}
          </p>
          {improvement !== null && improvement > 0 && (
            <p className="mt-1.5 inline-block rounded-full bg-[rgba(34,197,94,0.14)] px-2.5 py-1 text-xs font-semibold text-[#4ade80]">
              {fill(a.aboveAverage, { n: improvement })}
            </p>
          )}
          {!has && <p className="mt-1 text-[13px] leading-snug text-muted">{a.chartHint}</p>}
        </div>
      </section>

      <div className="grid grid-cols-3 gap-2.5">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-3xl bg-surface p-3.5">
            <tile.icon className="h-4.5 w-4.5" style={{ color: tile.color }} />
            <p className="mt-2 text-2xl font-bold leading-none tabular-nums">{tile.value}</p>
            <p className="mt-1 text-[11.5px] leading-tight text-muted">{tile.label}</p>
          </div>
        ))}
      </div>

      <section className="rounded-3xl bg-surface px-4 py-[15px]">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">{a.thisWeek}</h2>
          <span className="text-[11.5px] text-muted">
            {fill(a.weekCount, { n: week.filter((day) => day.done).length })}
          </span>
        </div>
        <WeekStrip days={week} className="mt-3" />
      </section>

      {has && (
        <section className="rounded-3xl bg-surface p-4">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">{a.skills}</h2>
            <span className="truncate text-[11.5px] text-muted">{a.skillsHint}</span>
          </div>
          <div className="space-y-[11px]">
            {skills.map(
              (skill) =>
                skill.score !== null && (
                  <div key={skill.key} className="flex items-center gap-2.5 text-[13px]">
                    <span className="w-[132px] shrink-0 truncate">{d.metrics[skill.key]}</span>
                    <span className="block h-2 flex-1 overflow-hidden rounded-full bg-[#27272a]">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${Math.max(3, skill.score)}%`, backgroundColor: SKILL_COLORS[skill.key] }}
                      />
                    </span>
                    <b className="w-7 shrink-0 text-right tabular-nums">{skill.score}</b>
                  </div>
                ),
            )}
          </div>
        </section>
      )}

      {trend.length >= 2 && (
        <section className="rounded-3xl bg-surface p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">{a.evolution}</h2>
            <span className="text-[11.5px] text-muted">
              {trend[0].score} → {trend[trend.length - 1].score}
            </span>
          </div>
          <svg viewBox={`0 0 ${CHART.width} ${CHART.height}`} className="mt-3 w-full" role="img" aria-label={a.evolution}>
            <defs>
              <linearGradient id="app-chart-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6366f1" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon
              points={`${CHART.pad},${CHART.height - CHART.pad} ${line} ${CHART.width - CHART.pad},${CHART.height - CHART.pad}`}
              fill="url(#app-chart-fill)"
            />
            <polyline points={line} fill="none" stroke="#818cf8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            {points.map((p, index) => (
              <circle key={index} cx={p.x} cy={p.y} r="6" fill="#131316" stroke="#818cf8" strokeWidth="3.5" />
            ))}
          </svg>
        </section>
      )}

      <section className="pt-1.5">
        <div className="mb-2.5 flex items-center justify-between px-0.5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-muted">{d.appHome.recentTitle}</h2>
          {sessions.length > 0 && (
            <Link href="/history" className="inline-flex items-center text-[13px] font-semibold text-[#818cf8]">
              {d.dashboard.viewAll}
              <ChevronRight className="h-4 w-4" />
            </Link>
          )}
        </div>
        {recent.length === 0 ? (
          <Link href="/challenges" className="flex items-center gap-3 rounded-3xl bg-surface px-4 py-4">
            <span className="flex-1 text-sm text-muted">{d.challenges.recentEmpty}</span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
          </Link>
        ) : (
          <div className="space-y-2.5">
            {recent.map((session) => (
              <SessionRow key={session.id} session={toSummary(session)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
