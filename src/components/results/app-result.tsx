"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, Lock, Share2, Zap } from "lucide-react";
import type { PracticeSession } from "@/types";
import { METRIC_KEYS } from "@/types";
import { useDict } from "@/lib/i18n";
import { computeChallengeProgress, DAILY_BONUS_XP, fill, levelForXp, sessionXp } from "@/lib/challenges";
import { useSessions } from "@/hooks/use-sessions";
import { BAR_PALETTE, SKILL_COLORS, SKILL_KEYS } from "@/lib/app-progress";
import { logEvent } from "@/lib/analytics";
import { shareText } from "@/lib/native";
import { motion } from "framer-motion";
import { Ring, scoreColor } from "@/components/app/ring";
import { XP_COLOR } from "@/components/app/xp-card";
import { SectionTitle, SkillBars } from "@/components/app/plain";
import { RadarChart } from "@/components/app/radar-chart";
import { useNativeApp } from "@/hooks/use-native-app";
import { useOnboarding } from "@/hooks/use-onboarding";
import { radarOf } from "@/lib/radar";
import { practiceAgainHref } from "@/components/results/score-header";
import { formatDate, formatDuration } from "@/utils/format";
import { scoreLabelKey } from "@/utils/score";

/**
 * The result as the app shows it first: the score, what went best, what
 * to improve and the skills as bars — readable in a couple of seconds. The
 * full report stays one tap away ("See details").
 *
 * `locked` (free plan): the score, its label and the XP are shown; the
 * analysis itself is blurred out behind the way to unlock it.
 */
export function AppResult({
  session,
  onSeeDetail,
  locked = false,
}: {
  session: PracticeSession;
  onSeeDetail: () => void;
  locked?: boolean;
}) {
  const d = useDict();
  const a = d.appUi;
  const { analysis } = session;
  const [copied, setCopied] = useState(false);
  const isChallenge = session.mode === "challenge";
  const evaluation = isChallenge ? analysis.challengeEval : undefined;
  const score = Math.round(analysis.overallScore);
  const color = scoreColor(score);

  // Challenges are judged on their own dimensions; everything else on the
  // coaching metrics.
  const bars = evaluation
    ? evaluation.dimensions.map((dim, index) => ({
        label: d.challenges.dimensions[dim.key],
        score: dim.score,
        color: BAR_PALETTE[index % BAR_PALETTE.length],
      }))
    : SKILL_KEYS.map((key) => ({
        label: d.metrics[key],
        score: analysis.metrics[key].score,
        color: SKILL_COLORS[key],
      }));
  const ranked = evaluation
    ? bars
    : METRIC_KEYS.map((key) => ({ label: d.metrics[key], score: analysis.metrics[key].score }));
  // With stops skipped, "pauses" is never the strong point.
  const praise = evaluation?.reading?.stops?.skipped.length
    ? ranked.filter((item) => item.label !== d.challenges.dimensions.pauses)
    : ranked;
  const best = praise.reduce((top, item) => (item.score > top.score ? item : top));
  const worst = ranked.reduce((low, item) => (item.score < low.score ? item : low));
  const tip = evaluation?.nextTip ?? analysis.recommendations[0];

  // XP: what this challenge gave, and where it leaves the level. The bar
  // starts from where it was before this challenge.
  const { sessions, loading: sessionsLoading } = useSessions();
  const progress = computeChallengeProgress(sessions);
  const earned = sessionXp(session);
  const before = levelForXp(Math.max(0, progress.xp - earned));
  const leveledUp = before.index < progress.level.index;
  const nextLevelName =
    progress.level.next === null ? null : d.challenges.levels[progress.level.index + 1];

  // Apps only: the radar of "Improvise" and, the first time, the one that
  // was estimated from the first questions under it.
  const native = useNativeApp();
  const radar = native ? radarOf(evaluation) : null;
  const plan = useOnboarding();
  const isFirst =
    !sessionsLoading &&
    sessions.every((other) => other.analysis.challenge?.type !== "improvise" || other.createdAt >= session.createdAt);
  const estimated = isFirst ? plan?.radar : undefined;

  const back = isChallenge
    ? { href: "/challenges", label: d.nav.challenges }
    : { href: "/dashboard", label: d.nav.dashboard };

  const actions = locked ? (
    <Link
      href="/premium?from=result"
      className="flex h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl bg-accent text-base font-semibold text-white active:opacity-80"
    >
      <Lock className="h-[18px] w-[18px]" />
      {a.resultLockedCta}
    </Link>
  ) : (
    <>
      <Link
        href={practiceAgainHref(session.mode, analysis)}
        className="flex h-[54px] flex-1 items-center justify-center rounded-2xl bg-accent text-base font-semibold text-white active:opacity-80"
      >
        {d.results.practiceAgain}
      </Link>
      <button
        type="button"
        onClick={onSeeDetail}
        className="h-[54px] cursor-pointer rounded-2xl bg-surface-muted px-5 text-base font-semibold active:opacity-80"
      >
        {a.seeDetail}
      </button>
    </>
  );

  return (
    <div className="mx-auto max-w-md">
      <div className="flex items-center justify-between text-[14px] font-medium text-muted">
        <Link href={back.href} className="-ml-1 inline-flex items-center">
          <ChevronLeft className="h-[18px] w-[18px]" />
          {back.label}
        </Link>
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-1.5"
          onClick={async () => {
            const result = await shareText(
              d.results.shareText.replace("{score}", String(score)),
              "https://eloq-oral.com",
            );
            if (result === "shared") logEvent("share", { method: "system", content_type: "result" });
            setCopied(result === "copied");
          }}
        >
          {copied ? d.results.shareCopied : d.results.share}
          <Share2 className="h-4 w-4" />
        </button>
      </div>

      {/* The score */}
      <div className="flex flex-col items-center pt-7 text-center">
        <Ring value={score} size={176} thickness={12} color={color}>
          <span className="text-[62px] font-bold leading-none tracking-tighter tabular-nums" style={{ color }}>
            {score}
          </span>
          <span className="mt-0.5 text-[12px] text-muted">{a.outOf100}</span>
        </Ring>
        <h1 className="mt-5 text-[26px] font-bold leading-tight tracking-tight">{d.scoreLabels[scoreLabelKey(score)]}</h1>
        <p className="mt-1.5 line-clamp-2 px-2 text-[14px] leading-snug text-muted">
          {isChallenge ? session.topic : `${d.modes[session.mode]} · ${session.topic}`}
        </p>
        <p className="mt-1.5 text-[12.5px] text-muted">
          {formatDate(session.createdAt)} · {formatDuration(session.durationSeconds)}
        </p>
      </div>

      {/* What it gave: XP and where the level stands */}
      {!sessionsLoading && (
        <section className="mt-9">
          <div className="flex items-baseline justify-between gap-3">
            <motion.p
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.4 }}
              className="inline-flex origin-left items-center gap-1.5 text-[30px] font-bold leading-none tabular-nums"
              style={{ color: XP_COLOR }}
            >
              <Zap className="h-6 w-6" fill="currentColor" />
              {fill(d.challenges.xpEarned, { xp: earned })}
            </motion.p>
            <p className="truncate text-[15px] font-semibold">
              {fill(d.appHome.levelLine, { n: progress.level.index + 1, name: d.challenges.levels[progress.level.index] })}
            </p>
          </div>
          <span className="mt-3.5 block h-2 overflow-hidden rounded-full bg-foreground/10">
            <motion.span
              className="block h-full rounded-full"
              style={{ backgroundColor: XP_COLOR }}
              initial={{ width: `${leveledUp ? 0 : Math.round(before.progress * 100)}%` }}
              animate={{ width: `${Math.max(4, Math.round(progress.level.progress * 100))}%` }}
              transition={{ duration: 1.1, ease: "easeOut", delay: 0.7 }}
            />
          </span>
          <p className="mt-2 text-[13px] text-muted">
            {analysis.challenge?.daily && `${fill(a.xpDailyIncluded, { bonus: DAILY_BONUS_XP })} · `}
            {progress.level.next !== null && nextLevelName
              ? fill(d.challenges.xpToNext, { xp: progress.level.next - progress.xp, level: nextLevelName })
              : a.xpMaxLevel}
          </p>
          {leveledUp && (
            <p className="mt-3 text-[15px] font-bold" style={{ color: XP_COLOR }}>
              {fill(a.xpLevelUp, { n: progress.level.index + 1, name: d.challenges.levels[progress.level.index] })}
            </p>
          )}
        </section>
      )}

      {locked ? (
        <LockedAnalysis labels={bars.map((bar) => bar.label)} />
      ) : (
      <>
      {/* The two things to remember */}
      <section className="mt-8 divide-y divide-border border-y border-border">
        <div className="flex items-center gap-3 py-3.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-success" />
          <span className="flex-1 text-[14px] text-muted">{a.strongest}</span>
          <span className="text-right text-[16px] font-semibold">{best.label}</span>
        </div>
        <div className="flex items-center gap-3 py-3.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-warning" />
          <span className="flex-1 text-[14px] text-muted">{a.toImprove}</span>
          <span className="text-right text-[16px] font-semibold">{worst.label}</span>
        </div>
      </section>

      {tip && (
        <section className="mt-9">
          <SectionTitle>{a.tip}</SectionTitle>
          <p className="selectable mt-2.5 border-l-2 border-accent pl-3.5 text-[15.5px] leading-relaxed">{tip}</p>
        </section>
      )}

      <section className="mt-9">
        <SectionTitle>{a.skills}</SectionTitle>
        {/* Once it is known whether the estimated one goes with it. */}
        {radar && !sessionsLoading && (
          <>
            <RadarChart real={radar} estimated={estimated} className="w-[min(58vw,15rem)]" />
            {estimated && (
              <p className="mb-7 flex flex-wrap justify-center gap-x-6 gap-y-1 text-[14px] font-medium">
                <span className="inline-flex items-center gap-2 text-muted">
                  <span aria-hidden className="w-6 border-t-2 border-dashed border-muted" />
                  {d.challenges.radar.estimated}
                </span>
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden className="w-6 border-t-[3px] border-accent dark:border-[#a5b4fc]" />
                  {d.challenges.radar.real}
                </span>
              </p>
            )}
          </>
        )}
        <SkillBars className="mt-4" items={bars} />
      </section>
      </>
      )}

      {/* Actions: within reach of the thumb in the app, where this screen
          hides the tab bar; in the flow of the page on the website. */}
      <div className="app-only fixed inset-x-0 bottom-0 z-30 bg-[linear-gradient(to_top,var(--background)_62%,transparent)] px-5 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-7">
        <div className="mx-auto flex max-w-md gap-2.5">{actions}</div>
      </div>
      <div className="web-only mt-10 flex gap-2.5">{actions}</div>
    </div>
  );
}

/** Stand-in widths for the blurred bars — never the real scores, which
 *  stay out of the page while the analysis is locked. */
const PLACEHOLDER = [72, 46, 64, 55, 81, 59];

/**
 * What a free user sees where the analysis would be: its outline, blurred
 * (made-up content, not the real one), and what unlocking gives.
 */
function LockedAnalysis({ labels }: { labels: string[] }) {
  const d = useDict();
  const a = d.appUi;
  return (
    <section className="relative mt-8">
      <div aria-hidden className="pointer-events-none select-none opacity-60 blur-[6px]">
        <div className="divide-y divide-border border-y border-border">
          <div className="flex items-center gap-3 py-3.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-success" />
            <span className="flex-1 text-[14px] text-muted">{a.strongest}</span>
            <span className="h-4 w-24 rounded bg-foreground/25" />
          </div>
          <div className="flex items-center gap-3 py-3.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-warning" />
            <span className="flex-1 text-[14px] text-muted">{a.toImprove}</span>
            <span className="h-4 w-20 rounded bg-foreground/25" />
          </div>
        </div>
        <div className="mt-8 space-y-2 border-l-2 border-accent pl-3.5">
          <span className="block h-3.5 w-full rounded bg-foreground/20" />
          <span className="block h-3.5 w-11/12 rounded bg-foreground/20" />
          <span className="block h-3.5 w-2/3 rounded bg-foreground/20" />
        </div>
        <SkillBars
          className="mt-8"
          items={labels.map((label, index) => ({
            label,
            score: PLACEHOLDER[index % PLACEHOLDER.length],
            color: BAR_PALETTE[index % BAR_PALETTE.length],
          }))}
        />
      </div>

      <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white shadow-[0_12px_40px_-12px_var(--accent)]">
          <Lock className="h-5 w-5" />
        </span>
        <p className="mt-3 text-[19px] font-bold leading-tight tracking-tight">{a.resultLockedTitle}</p>
        <p className="mt-1.5 max-w-[19rem] text-[14px] leading-snug text-muted">{a.resultLockedText}</p>
      </div>
    </section>
  );
}
