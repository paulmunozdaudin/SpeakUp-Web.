"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Crown, Flame, Lock, Mic, RotateCcw, Zap } from "lucide-react";
import { useMounted } from "@/hooks/use-mounted";
import { useOnboarding } from "@/hooks/use-onboarding";
import { useSessions } from "@/hooks/use-sessions";
import { useUser } from "@/hooks/use-user";
import { useFreeQuota } from "@/hooks/use-free-quota";
import { paywallHref } from "@/lib/paywall-entry";
import { premiumHint } from "@/lib/plans";
import { GOAL_PRACTICE, onboardingGoals } from "@/lib/onboarding";
import { useDict, useLocale } from "@/lib/i18n";
import { computeChallengeProgress, DAILY_BONUS_XP, dailyChallenge, fill } from "@/lib/challenges";
import { weekActivity, EMPTY_WEEK } from "@/lib/app-progress";
import { ListRow, PracticeList } from "@/components/app/practice-list";
import { XP_COLOR } from "@/components/app/xp-card";
import { FirstRunTutorial, tutorialSeen } from "@/components/app/first-run-tutorial";
import { scoreColor } from "@/components/app/ring";
import { hapticTap } from "@/lib/native";
import { cn } from "@/utils/cn";

const LOCALE_TAGS = { es: "es-ES", fr: "fr-FR", en: "en-US" } as const;

const SECTION_TITLE = "text-[13px] font-semibold uppercase tracking-[0.06em] text-muted";

/**
 * Home, on the website and in the app. It answers one question — what do
 * I do now? — with one thing: today's one-minute challenge and a single
 * button to start talking. Everything else is a plain list underneath:
 * the other ways of practising, then (once there is something to show)
 * how it is going. No cards: type, one button, and lines.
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

  const fullName = plan?.name || user?.fullName;
  const firstName = fullName?.trim().split(" ")[0];
  // Everything they said they want it for, not only the first thing.
  const recommended = onboardingGoals(plan).map((goal) => GOAL_PRACTICE[goal]);
  const last = sessions[0];
  const isNew = !loading && sessions.length === 0;

  // Which challenge is "today's" depends on the device's date, and this page
  // is prerendered when the site is built — so it is filled in once mounted.
  const daily = mounted ? dailyChallenge() : null;
  const done = !loading && progress.dailyDone;
  const week = mounted ? weekActivity(sessions) : EMPTY_WEEK;
  const daysDone = week.filter((day) => day.done).length;
  const { level, xp } = progress;
  const nextLevelName = level.next === null ? null : c.levels[level.index + 1];

  // After the first practice (without Premium) every way in leads to
  // Premium, each with what it would have opened.
  const locked = useFreeQuota()?.left === 0;
  const challengeHref = daily
    ? locked
      ? paywallHref("daily", daily.type)
      : `/challenges/play?type=${daily.type}${done ? "" : "&daily=1"}`
    : "/challenges";

  // The first questions promise the real radar in the first practice, and
  // "Improvise" is the challenge that scores its five points.
  const firstHref = isNew && plan?.radar && !locked ? "/challenges/play?type=improvise" : challengeHref;

  // The first-run tutorial: for someone who hasn't practised yet and hasn't
  // seen it, or on request (?tutorial=1, from Settings or the welcome).
  const [tutorialOpen, setTutorialOpen] = useState(false);
  useEffect(() => {
    if (!mounted || loading) return;
    const asked = new URLSearchParams(window.location.search).get("tutorial") === "1";
    if (asked) window.history.replaceState(null, "", "/home");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (asked || (sessions.length === 0 && !tutorialSeen())) setTutorialOpen(true);
  }, [mounted, loading, sessions.length]);

  function relativeDay(iso: string): string {
    const then = new Date(iso);
    const now = new Date();
    if (then.toDateString() === now.toDateString()) return a.today;
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (then.toDateString() === yesterday.toDateString()) return a.yesterday;
    return then.toLocaleDateString(LOCALE_TAGS[locale], { day: "numeric", month: "short" });
  }

  return (
    <div className="mx-auto max-w-md">
      <header className="flex h-7 items-center justify-between gap-3">
        <Link href="/profile" className="truncate text-[15px] font-medium text-muted">
          {firstName ? fill(d.onboarding.hello, { name: firstName }) : a.hello}
        </Link>
        {!loading && stats.currentStreakDays > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1 text-[15px] font-semibold text-[#f97316]">
            <Flame className="h-[18px] w-[18px]" />
            {stats.currentStreakDays} {stats.currentStreakDays === 1 ? d.dashboard.day : d.dashboard.days}
          </span>
        )}
      </header>

      {/* The one thing to do. */}
      <section className="pt-9 text-center">
        <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-accent">{h.todayEyebrow}</p>
        <h1 className="mt-3 min-h-[37px] text-[34px] font-bold leading-[1.08] tracking-tight">
          {daily ? c.types[daily.type].name : ""}
        </h1>
        <p className="mx-auto mt-3 min-h-[44px] max-w-[19rem] text-[16px] leading-snug text-muted">
          {daily ? c.types[daily.type].description : ""}
        </p>
        <Link
          href={challengeHref}
          onClick={() => void hapticTap()}
          className="group mt-8 inline-flex flex-col items-center"
        >
          <span className="relative flex h-[112px] w-[112px] items-center justify-center rounded-full bg-accent text-white transition-transform duration-150 group-active:scale-95">
            {done ? <RotateCcw className="h-10 w-10" strokeWidth={1.9} /> : <Mic className="h-12 w-12" strokeWidth={1.8} />}
            {locked && (
              <span className="absolute -right-0.5 -top-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-[linear-gradient(140deg,#fde047,#f59e0b)] text-[#422006] shadow-[0_6px_18px_-4px_#f59e0b]">
                <Crown className="h-[18px] w-[18px]" />
              </span>
            )}
          </span>
          <span className="mt-4 text-[17px] font-semibold">{done ? h.againLabel : h.startLabel}</span>
        </Link>
        <p className="mx-auto mt-1 max-w-[19rem] text-[13.5px] leading-snug text-muted">
          {locked
            ? premiumHint(d.premium, locale)
            : done
              ? h.doneNote
              : isNew
                ? h.howItWorks
                : fill(h.bonusNote, { n: DAILY_BONUS_XP })}
        </p>
      </section>

      {/* The most striking challenge, so nobody misses it. */}
      <Link
        href={locked ? paywallHref("challenge", "eyeContact") : "/challenges/play?type=eyeContact"}
        onClick={() => void hapticTap()}
        className="mt-12 block overflow-hidden rounded-3xl bg-[#07061a] text-white active:opacity-80"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/home/mirame.webp"
          alt=""
          width={600}
          height={300}
          className="aspect-[2/1] w-full object-cover"
        />
        <span className="flex items-center gap-3 px-5 pb-4.5 pt-1">
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="text-[19px] font-bold tracking-tight">{c.types.eyeContact.name}</span>
              <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#a996fb]">{h.featureNew}</span>
            </span>
            <span className="mt-0.5 block text-[13.5px] leading-snug text-white/70">{h.featureMirame}</span>
          </span>
          {locked ? (
            <Lock className="h-[18px] w-[18px] shrink-0" style={{ color: XP_COLOR }} />
          ) : (
            <ChevronRight className="h-5 w-5 shrink-0 text-white/60" />
          )}
        </span>
      </Link>

      {/* The longer ways of practising. */}
      <section className="mt-10">
        <h2 className={SECTION_TITLE}>{h.orPractice}</h2>
        <PracticeList recommended={recommended} className="mt-1" />
      </section>

      {/* How it is going — only once there is something to show. */}
      {!loading && last && (
        <section className="mt-10">
          <h2 className={SECTION_TITLE}>{h.progressTitle}</h2>
          <div className="mt-1 divide-y divide-border">
            <ListRow
              href={`/results/${last.id}`}
              title={h.lastScore}
              hint={`${last.analysis.challenge ? c.types[last.analysis.challenge.type].name : d.modes[last.mode]} · ${relativeDay(last.createdAt)}`}
              trailing={
                <span className="flex shrink-0 items-center gap-1.5">
                  <span
                    className="text-[24px] font-bold tabular-nums leading-none"
                    style={{ color: scoreColor(last.analysis.overallScore) }}
                  >
                    {Math.round(last.analysis.overallScore)}
                  </span>
                  <ChevronRight className="h-5 w-5 text-muted/60" />
                </span>
              }
            />
            <Link href={locked ? paywallHref("level") : "/challenges"} className="block py-3.5 active:opacity-60">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[16px] font-semibold leading-tight">
                  {fill(h.levelLine, { n: level.index + 1, name: c.levels[level.index] })}
                </span>
                <span
                  className="inline-flex shrink-0 items-center gap-1 text-[16px] font-bold tabular-nums"
                  style={{ color: XP_COLOR }}
                >
                  <Zap className="h-4 w-4" fill="currentColor" />
                  {xp} XP
                </span>
              </span>
              <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-foreground/10">
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${Math.max(3, Math.round(level.progress * 100))}%`, backgroundColor: XP_COLOR }}
                />
              </span>
              <span className="mt-1.5 block text-[13px] text-muted">
                {level.next !== null && nextLevelName
                  ? fill(c.xpToNext, { xp: level.next - xp, level: nextLevelName })
                  : a.xpMaxLevel}
              </span>
            </Link>
            <ListRow
              href="/dashboard"
              title={h.weekRow}
              hint={fill(h.weekDays, { n: daysDone })}
              trailing={
                <span className="flex shrink-0 items-center gap-1.5" aria-hidden>
                  {week.map((day, index) => (
                    <span
                      key={index}
                      className={cn(
                        "h-2.5 w-2.5 rounded-full",
                        day.done ? "bg-[#f97316]" : day.today ? "bg-foreground/40" : "bg-foreground/12",
                      )}
                    />
                  ))}
                </span>
              }
            />
          </div>
        </section>
      )}

      {tutorialOpen && daily && (
        <FirstRunTutorial startHref={firstHref} onClose={() => setTutorialOpen(false)} />
      )}
    </div>
  );
}
