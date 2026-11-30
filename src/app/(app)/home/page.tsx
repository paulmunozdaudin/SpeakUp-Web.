"use client";

import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Check,
  ChevronRight,
  Crown,
  Flame,
  GraduationCap,
  Presentation,
  Trophy,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useSessions } from "@/hooks/use-sessions";
import { useDict } from "@/lib/i18n";
import { computeChallengeProgress, dailyChallenge, fill } from "@/lib/challenges";
import { CHALLENGE_ICONS } from "@/components/challenges/challenge-icons";
import { SessionListItem } from "@/components/dashboard/session-list-item";
import { Skeleton } from "@/components/ui/skeleton";
import { toSummary } from "@/services/sessions.service";

/**
 * The app's home screen (the native shell opens here instead of the
 * marketing landing): today's challenge up front, one tap to every way of
 * practising, and the latest results.
 */
export default function HomePage() {
  const d = useDict();
  const h = d.appHome;
  const c = d.challenges;
  const { sessions, loading } = useSessions();
  const progress = computeChallengeProgress(sessions);
  const daily = dailyChallenge();
  const DailyIcon = CHALLENGE_ICONS[daily.type];
  const LevelIcon = progress.level.isMax ? Crown : Trophy;
  const recent = sessions.slice(0, 3);

  const tiles: { href: string; icon: LucideIcon; title: string; hint: string; color: string }[] = [
    { href: "/practice?section=presentation", icon: Presentation, title: h.tilePresentation, hint: h.tilePresentationHint, color: "#8b7cf8" },
    { href: "/interview", icon: Briefcase, title: h.tileInterview, hint: h.tileInterviewHint, color: "#38bdf8" },
    { href: "/challenges", icon: Zap, title: h.tileChallenges, hint: h.tileChallengesHint, color: "#fbbf24" },
    { href: "/exam", icon: GraduationCap, title: h.tileExam, hint: h.tileExamHint, color: "#34d399" },
  ];

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-3">
        <h1 className="text-[34px] font-bold leading-none tracking-tight">{h.title}</h1>
        {!loading && progress.streakDays > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f97316]/15 px-3 py-1.5 text-sm font-semibold text-[#fb923c]">
            <Flame className="h-4 w-4" />
            {progress.streakDays}
          </span>
        )}
      </header>

      {/* Today's challenge */}
      <section className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(140deg,#7c6cf9_0%,#4f46e5_55%,#2563eb_100%)] p-6 text-white shadow-[0_24px_60px_-24px_#4f46e5]">
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10" />
        <div aria-hidden className="pointer-events-none absolute -bottom-16 -right-2 h-36 w-36 rounded-full bg-white/5" />
        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/75">{h.dailyLabel}</span>
            {!loading && progress.dailyDone && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold">
                <Check className="h-3.5 w-3.5" />
                {h.doneToday}
              </span>
            )}
          </div>
          <div className="mt-4 flex items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15">
              <DailyIcon className="h-6 w-6" />
            </span>
            <h2 className="text-2xl font-bold leading-tight tracking-tight">{c.types[daily.type].name}</h2>
          </div>
          <p className="mt-3 text-[15px] leading-snug text-white/80">{c.types[daily.type].description}</p>
          <Link
            href={`/challenges/play?type=${daily.type}${progress.dailyDone ? "" : "&daily=1"}`}
            className="mt-5 flex h-13 items-center justify-center gap-2 rounded-2xl bg-white text-base font-semibold text-[#4338ca]"
          >
            {progress.dailyDone ? h.repeat : h.start}
            <ArrowRight className="h-4.5 w-4.5" />
          </Link>
        </div>
      </section>

      {/* Level */}
      {loading ? (
        <Skeleton className="h-[76px] rounded-3xl" />
      ) : (
        <Link href="/challenges" className="flex items-center gap-4 rounded-3xl bg-surface p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <LevelIcon className="h-5.5 w-5.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-3">
              <span className="truncate text-[15px] font-semibold">
                {fill(h.levelLine, { n: progress.level.index + 1, name: c.levels[progress.level.index] })}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted">
                {progress.level.next === null
                  ? `${progress.xp} XP`
                  : fill(h.xpLine, { xp: progress.xp, next: progress.level.next })}
              </span>
            </span>
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-surface-muted">
              <span
                className="block h-full rounded-full bg-[linear-gradient(90deg,var(--accent-hover),var(--accent))]"
                style={{ width: `${Math.max(3, Math.round(progress.level.progress * 100))}%` }}
              />
            </span>
          </span>
        </Link>
      )}

      {/* Ways to practise */}
      <section>
        <h2 className="mb-3 text-xl font-bold tracking-tight">{h.trainTitle}</h2>
        <div className="grid grid-cols-2 gap-3">
          {tiles.map((tile) => (
            <Link key={tile.href} href={tile.href} className="flex flex-col rounded-3xl bg-surface p-4">
              <span
                className="flex h-11 w-11 items-center justify-center rounded-2xl"
                style={{ backgroundColor: `color-mix(in srgb, ${tile.color} 18%, transparent)`, color: tile.color }}
              >
                <tile.icon className="h-5.5 w-5.5" />
              </span>
              <span className="mt-3.5 text-[15px] font-semibold leading-tight">{tile.title}</span>
              <span className="mt-1 text-xs text-muted">{tile.hint}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Latest sessions */}
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-xl font-bold tracking-tight">{h.recentTitle}</h2>
          {recent.length > 0 && (
            <Link href="/history" className="inline-flex items-center text-sm font-medium text-accent">
              {h.seeAll}
              <ChevronRight className="h-4 w-4" />
            </Link>
          )}
        </div>
        {loading ? (
          <Skeleton className="h-20 rounded-3xl" />
        ) : recent.length === 0 ? (
          <p className="rounded-3xl bg-surface px-5 py-7 text-center text-sm text-muted">{h.recentEmpty}</p>
        ) : (
          <div className="space-y-2.5">
            {recent.map((session) => (
              <SessionListItem key={session.id} session={toSummary(session)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
