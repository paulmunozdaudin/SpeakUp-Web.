"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, Lightbulb, Share2, Zap } from "lucide-react";
import type { PracticeSession } from "@/types";
import { METRIC_KEYS } from "@/types";
import { useDict } from "@/lib/i18n";
import { computeChallengeProgress, DAILY_BONUS_XP, fill, levelForXp, sessionXp } from "@/lib/challenges";
import { useSessions } from "@/hooks/use-sessions";
import { BAR_PALETTE, SKILL_COLORS, SKILL_KEYS } from "@/lib/app-progress";
import { shareText } from "@/lib/native";
import { motion } from "framer-motion";
import { Ring, scoreColor } from "@/components/app/ring";
import { XP_COLOR } from "@/components/app/xp-card";
import { practiceAgainHref } from "@/components/results/score-header";
import { formatDate, formatDuration } from "@/utils/format";
import { scoreLabelKey } from "@/utils/score";

/**
 * The result as the app shows it first: the score, what went best, what
 * to improve and the skills as bars — readable in a couple of seconds. The
 * full report stays one tap away ("See details").
 */
export function AppResult({
  session,
  onSeeDetail,
}: {
  session: PracticeSession;
  onSeeDetail: () => void;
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
  const best = ranked.reduce((top, item) => (item.score > top.score ? item : top));
  const worst = ranked.reduce((low, item) => (item.score < low.score ? item : low));
  const tip = evaluation?.nextTip ?? analysis.recommendations[0];

  // XP: what this challenge gave, and where it leaves the level. The bar
  // starts from where it was before this challenge.
  const { sessions, loading: sessionsLoading } = useSessions();
  const progress = computeChallengeProgress(sessions);
  const earned = isChallenge ? sessionXp(session) : 0;
  const before = levelForXp(Math.max(0, progress.xp - earned));
  const leveledUp = before.index < progress.level.index;
  const nextLevelName =
    progress.level.next === null ? null : d.challenges.levels[progress.level.index + 1];

  const back = isChallenge
    ? { href: "/challenges", label: d.nav.challenges }
    : { href: "/dashboard", label: d.nav.dashboard };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-[13px] font-semibold text-muted">
        <Link href={back.href} className="-ml-1 inline-flex items-center">
          <ChevronLeft className="h-4.5 w-4.5" />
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
            setCopied(result === "copied");
          }}
        >
          {copied ? d.results.shareCopied : d.results.share}
          <Share2 className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-col items-center pb-1 pt-3 text-center">
        <div className="flex rounded-full" style={{ boxShadow: `0 0 70px -10px ${color}73` }}>
          <Ring value={score} size={176} thickness={13} color={color} track="#1f1f25">
            <span className="text-[62px] font-extrabold leading-none tracking-tighter tabular-nums" style={{ color }}>
              {score}
            </span>
            <span className="mt-0.5 text-[11.5px] text-muted">{a.outOf100}</span>
          </Ring>
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">{d.scoreLabels[scoreLabelKey(score)]}</h1>
        <p className="mt-1 line-clamp-2 px-2 text-[13px] text-muted">
          {isChallenge ? session.topic : `${d.modes[session.mode]} · ${session.topic}`}
        </p>
        <p className="mt-2 text-[11.5px] text-muted">
          {formatDate(session.createdAt)} · {formatDuration(session.durationSeconds)}
        </p>
      </div>

      {isChallenge && !sessionsLoading && (
        <section className="rounded-3xl border border-[#facc15]/25 bg-[linear-gradient(140deg,rgba(250,204,21,0.14),#131316_60%)] p-4">
          <div className="flex items-center gap-3">
            <motion.span
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.5 }}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#facc15] text-[#422006]"
            >
              <Zap className="h-6 w-6" fill="currentColor" />
            </motion.span>
            <div className="min-w-0 flex-1">
              <p className="text-[30px] font-extrabold leading-none tabular-nums" style={{ color: XP_COLOR }}>
                {fill(d.challenges.xpEarned, { xp: earned })}
              </p>
              {analysis.challenge?.daily && (
                <p className="mt-1 text-xs text-muted">{fill(a.xpDailyIncluded, { bonus: DAILY_BONUS_XP })}</p>
              )}
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[11.5px] font-semibold uppercase text-muted">
                {fill(a.levelShort, { n: progress.level.index + 1 })}
              </p>
              <p className="font-bold leading-tight">{d.challenges.levels[progress.level.index]}</p>
            </div>
          </div>
          <span className="mt-3.5 block h-2.5 overflow-hidden rounded-full bg-white/10">
            <motion.span
              className="block h-full rounded-full bg-[linear-gradient(90deg,#f59e0b,#facc15)]"
              initial={{ width: `${leveledUp ? 0 : Math.round(before.progress * 100)}%` }}
              animate={{ width: `${Math.max(4, Math.round(progress.level.progress * 100))}%` }}
              transition={{ duration: 1.1, ease: "easeOut", delay: 0.7 }}
            />
          </span>
          <div className="mt-1.5 flex items-center justify-between gap-3 text-[12.5px] text-muted">
            <span className="truncate">
              {progress.level.next !== null && nextLevelName
                ? fill(d.challenges.xpToNext, { xp: progress.level.next - progress.xp, level: nextLevelName })
                : a.xpMaxLevel}
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-foreground">
              {progress.level.next === null
                ? `${progress.xp} XP`
                : fill(d.appHome.xpLine, { xp: progress.xp, next: progress.level.next })}
            </span>
          </div>
          {leveledUp && (
            <p className="mt-3 rounded-2xl bg-[#facc15] px-3.5 py-2.5 text-center text-sm font-bold text-[#422006]">
              {fill(a.xpLevelUp, { n: progress.level.index + 1, name: d.challenges.levels[progress.level.index] })}
            </p>
          )}
        </section>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-3xl bg-[rgba(34,197,94,0.1)] p-3.5">
          <p className="text-[11.5px] font-bold uppercase text-[#4ade80]">{a.strongest}</p>
          <p className="mt-1 font-bold leading-tight">{best.label}</p>
        </div>
        <div className="rounded-3xl bg-[rgba(245,158,11,0.1)] p-3.5">
          <p className="text-[11.5px] font-bold uppercase text-[#fbbf24]">{a.toImprove}</p>
          <p className="mt-1 font-bold leading-tight">{worst.label}</p>
        </div>
      </div>

      <section className="rounded-3xl bg-surface p-4">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.06em] text-muted">{a.skills}</h2>
        <div className="space-y-[11px]">
          {bars.map((bar) => (
            <div key={bar.label} className="flex items-center gap-2.5 text-[13px]">
              <span className="w-[132px] shrink-0 truncate">{bar.label}</span>
              <span className="block h-2 flex-1 overflow-hidden rounded-full bg-[#27272a]">
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${Math.max(3, Math.round(bar.score))}%`, backgroundColor: bar.color }}
                />
              </span>
              <b className="w-7 shrink-0 text-right tabular-nums">{Math.round(bar.score)}</b>
            </div>
          ))}
        </div>
      </section>

      {tip && (
        <section className="flex items-start gap-3 rounded-3xl bg-accent-soft/70 p-4">
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-[#a5b4fc]" />
          <div>
            <p className="text-[11.5px] font-bold uppercase text-[#a5b4fc]">{a.tip}</p>
            <p className="selectable mt-1 text-sm leading-relaxed">{tip}</p>
          </div>
        </section>
      )}

      {/* Actions stay within reach of the thumb. */}
      <div className="fixed inset-x-0 bottom-0 z-30 bg-[linear-gradient(to_top,var(--background)_62%,transparent)] px-5 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-7">
        <div className="mx-auto flex max-w-md gap-2.5">
          <Link
            href={practiceAgainHref(session.mode, analysis)}
            className="flex h-[54px] flex-1 items-center justify-center rounded-[18px] bg-[#6366f1] text-base font-semibold text-white"
          >
            {d.results.practiceAgain}
          </Link>
          <button
            type="button"
            onClick={onSeeDetail}
            className="h-[54px] cursor-pointer rounded-[18px] bg-[#1c1c21] px-5 text-base font-semibold"
          >
            {a.seeDetail}
          </button>
        </div>
      </div>
    </div>
  );
}
