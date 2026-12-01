"use client";

import Link from "next/link";
import {
  BookOpen,
  Briefcase,
  Eye,
  Flame,
  Gauge,
  GraduationCap,
  HeartPulse,
  ListOrdered,
  MessageSquareOff,
  Presentation,
  Timer,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useMounted } from "@/hooks/use-mounted";
import { useOnboarding } from "@/hooks/use-onboarding";
import { useSessions } from "@/hooks/use-sessions";
import { useUser } from "@/hooks/use-user";
import { GOAL_PRACTICE, type FocusArea } from "@/lib/onboarding";
import { useDict, useLocale } from "@/lib/i18n";
import { computeChallengeProgress, fill } from "@/lib/challenges";
import { FOCUS_CHALLENGE, FOCUS_COLORS, focusInsight, weekActivity, EMPTY_WEEK } from "@/lib/app-progress";
import { DailyHero } from "@/components/app/daily-hero";
import { XpCard } from "@/components/app/xp-card";
import { FreeQuotaPill } from "@/components/billing/free-quota-pill";
import { Ring, scoreColor } from "@/components/app/ring";
import { WeekStrip } from "@/components/app/week-strip";
import { Skeleton } from "@/components/ui/skeleton";

const LOCALE_TAGS = { es: "es-ES", fr: "fr-FR", en: "en-US" } as const;

const FOCUS_ICONS: Record<FocusArea, LucideIcon> = {
  fillers: MessageSquareOff,
  pace: Gauge,
  nerves: HeartPulse,
  clarity: Eye,
  structure: ListOrdered,
  blanks: Timer,
};

/**
 * The app's home screen (the native shell opens here instead of the
 * marketing landing). It answers two questions at a glance — how am I
 * doing, and what do I do today: the week so far, today's challenge, one
 * tap to every way of practising, what to focus on, level and last score.
 */
export default function HomePage() {
  const d = useDict();
  const a = d.appUi;
  const h = d.appHome;
  const c = d.challenges;
  const { locale } = useLocale();
  const mounted = useMounted();
  const { user } = useUser();
  const { sessions, stats, loading } = useSessions();
  const plan = useOnboarding();
  const progress = computeChallengeProgress(sessions);

  const fullName = plan?.name || (user?.user_metadata?.full_name as string | undefined);
  const firstName = fullName?.trim().split(" ")[0];
  const recommended = plan?.goal ? GOAL_PRACTICE[plan.goal] : null;
  const focus = focusInsight(sessions, plan);
  const last = sessions[0];

  // Only the device knows today's date (and its time zone).
  const today = mounted
    ? new Date().toLocaleDateString(LOCALE_TAGS[locale], { weekday: "long", day: "numeric", month: "long" })
    : "";

  const shortcuts: { id: string; href: string; icon: LucideIcon; label: string; color: string }[] = [
    { id: "presentation", href: "/practice?section=presentation", icon: Presentation, label: h.tilePresentation, color: "#8b7cf8" },
    { id: "interview", href: "/interview", icon: Briefcase, label: h.tileInterview, color: "#38bdf8" },
    { id: "challenges", href: "/challenges", icon: Zap, label: h.tileChallenges, color: "#fbbf24" },
    { id: "reading", href: "/challenges/play?type=reading", icon: BookOpen, label: a.readAloud, color: "#34d399" },
    { id: "exam", href: "/exam", icon: GraduationCap, label: a.exams, color: "#f472b6" },
  ];
  // What fits the user's goal comes first.
  shortcuts.sort((x, y) => Number(y.id === recommended) - Number(x.id === recommended));

  function relativeDay(iso: string): string {
    const then = new Date(iso);
    const now = new Date();
    if (then.toDateString() === now.toDateString()) return a.today;
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (then.toDateString() === yesterday.toDateString()) return a.yesterday;
    return then.toLocaleDateString(LOCALE_TAGS[locale], { day: "numeric", month: "short" });
  }

  const FocusIcon = focus ? FOCUS_ICONS[focus.area] : null;

  return (
    <div className="relative space-y-[18px]">
      {/* A soft glow behind the top of the screen sets it apart from the rest. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-x-4 -top-24 -z-10 h-[420px] bg-[radial-gradient(ellipse_120%_70%_at_50%_0%,#1e1b4b_0%,transparent_72%)]"
      />

      <header className="flex items-center justify-between gap-3">
        <Link href="/profile" className="flex min-w-0 items-center gap-3">
          <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full bg-[linear-gradient(140deg,#8b7cf8,#4f46e5)] text-[19px] font-bold text-white">
            {(firstName ?? "E").charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block h-4 truncate text-[11.5px] font-medium text-muted first-letter:uppercase">
              {today}
            </span>
            <span className="block truncate text-[21px] font-bold leading-tight tracking-tight">
              {firstName ? fill(d.onboarding.hello, { name: firstName }) : a.hello}
            </span>
          </span>
        </Link>
        {!loading && stats.currentStreakDays > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#f97316]/15 px-3 py-1.5 text-[13px] font-semibold text-[#fb923c]">
            <Flame className="h-4 w-4" />
            {stats.currentStreakDays} {stats.currentStreakDays === 1 ? d.dashboard.day : d.dashboard.days}
          </span>
        )}
      </header>

      <WeekStrip days={mounted ? weekActivity(sessions) : EMPTY_WEEK} />

      <DailyHero done={progress.dailyDone} loading={loading} />

      {/* Every way of practising, one tap away. */}
      <nav className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pt-0.5">
        {shortcuts.map((item) => (
          <Link key={item.id} href={item.href} className="flex w-[74px] shrink-0 flex-col items-center gap-1.5 text-center">
            <span
              className="flex h-[58px] w-[58px] items-center justify-center rounded-[20px]"
              style={{
                backgroundColor: `color-mix(in srgb, ${item.color} 18%, transparent)`,
                color: item.color,
                // The one that fits the user's goal is outlined.
                boxShadow: item.id === recommended ? `inset 0 0 0 2px ${item.color}` : undefined,
              }}
            >
              <item.icon className="h-6 w-6" />
            </span>
            <span className="text-[11.5px] font-semibold leading-tight">{item.label}</span>
          </Link>
        ))}
      </nav>

      {/* Free plan: what is left this week */}
      <FreeQuotaPill />

      {/* Level and XP: the scoreboard */}
      {loading ? <Skeleton className="h-[104px] rounded-3xl" /> : <XpCard progress={progress} href="/challenges" />}

      {/* What to work on, and the latest score */}
      {!loading && (
        <div className="grid grid-cols-2 gap-2.5">
          {focus && FocusIcon ? (
            <Link
              href={`/challenges/play?type=${FOCUS_CHALLENGE[focus.area]}`}
              className="flex flex-col rounded-3xl bg-surface p-3.5"
            >
              <span className="flex items-center gap-2">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${FOCUS_COLORS[focus.area]} 16%, transparent)`,
                    color: FOCUS_COLORS[focus.area],
                  }}
                >
                  <FocusIcon className="h-4.5 w-4.5" />
                </span>
                <span
                  className="text-[11.5px] font-bold uppercase tracking-[0.05em]"
                  style={{ color: FOCUS_COLORS[focus.area] }}
                >
                  {a.focusLabel}
                </span>
              </span>
              <span className="mt-2 block truncate font-bold">{d.onboarding.focus[focus.area]}</span>
              <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">
                {focus.value === null
                  ? a.focusNoData
                  : fill(a.focusLines[focus.area], {
                      n: focus.value.toLocaleString(LOCALE_TAGS[locale], { maximumFractionDigits: 1 }),
                    })}
              </span>
            </Link>
          ) : (
            <Link href="/welcome?edit=1" className="flex flex-col rounded-3xl bg-surface p-3.5">
              <span className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-[#a5b4fc]">{a.focusLabel}</span>
              <span className="mt-2 block font-bold">{a.definePlan}</span>
              <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">{a.definePlanHint}</span>
            </Link>
          )}
          <Link
            href={last ? `/results/${last.id}` : "/challenges"}
            className="flex flex-col rounded-3xl bg-surface p-3.5"
          >
            <span className="text-[11.5px] font-bold uppercase tracking-[0.05em] text-muted">{a.lastScore}</span>
            <span className="mt-2 flex items-center gap-3">
              {last ? (
                <Ring value={last.analysis.overallScore} size={50} thickness={5} color={scoreColor(last.analysis.overallScore)}>
                  <span className="text-[15px] font-extrabold tabular-nums" style={{ color: scoreColor(last.analysis.overallScore) }}>
                    {Math.round(last.analysis.overallScore)}
                  </span>
                </Ring>
              ) : (
                <Ring value={0} size={50} thickness={5} color="#3f3f46">
                  <span className="text-[15px] font-extrabold text-muted">–</span>
                </Ring>
              )}
              <span className="min-w-0">
                <span className={`block text-[13px] font-semibold leading-tight ${last ? "truncate" : ""}`}>
                  {last
                    ? last.analysis.challenge
                      ? c.types[last.analysis.challenge.type].name
                      : d.modes[last.mode]
                    : a.noScoreYet}
                </span>
                {last && <span className="block text-[11.5px] text-muted">{relativeDay(last.createdAt)}</span>}
              </span>
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}
