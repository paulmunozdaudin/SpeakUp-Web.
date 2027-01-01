"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AudioLines } from "lucide-react";
import { useDict } from "@/lib/i18n";
import { fill } from "@/lib/challenges";
import { analyzeTranscript } from "@/services/analysis/engine";
import type { SpeechLanguage } from "@/types";
import { cn } from "@/utils/cn";

/** What was just recorded: lets the wait show real facts about the take. */
export interface AnalyzingTake {
  transcript: string;
  durationSeconds: number;
  language: SpeechLanguage;
  /** The fillers as the result will count them, when it doesn't use the
   *  general list; null when it isn't settled yet, and nothing is said. */
  fillers?: string[] | null;
  /** The good words per minute of the result, when they aren't the usual. */
  pace?: { from: number; to: number };
}

/** How long an analysis usually takes (a 1-minute challenge about 4 s, a
 *  longer practice about 10 s); the bar eases towards the end over this
 *  time and never claims to be done before the result arrives. */
const DEFAULT_EXPECTED_MS = 10_000;

function mostRepeated(words: string[]): string | undefined {
  const count = (word: string) => words.filter((other) => other === word).length;
  return words.length ? words.reduce((best, word) => (count(word) > count(best) ? word : best)) : undefined;
}

/** Full-screen state shown while the AI analyzes a recording. The facts
 *  that can be counted on the device (words, pace, fillers) appear right
 *  away, so the wait already tells the speaker something about their take. */
export function AnalyzingOverlay({ take, expectedMs = DEFAULT_EXPECTED_MS }: { take?: AnalyzingTake; expectedMs?: number }) {
  const d = useDict();
  const p = d.practice;
  const steps = p.analyzingSteps;
  const [step, setStep] = useState(0);

  useEffect(() => {
    const interval = setInterval(
      () => setStep((s) => Math.min(s + 1, steps.length - 1)),
      Math.max(900, expectedMs / steps.length),
    );
    return () => clearInterval(interval);
  }, [steps.length, expectedMs]);

  const stats = useMemo(() => {
    if (!take || !take.transcript.trim()) return null;
    try {
      return analyzeTranscript(take.transcript, take.language, Math.max(take.durationSeconds, 1));
    } catch {
      return null;
    }
  }, [take]);

  const pace = take?.pace;
  const verdict = !stats || !pace ? stats?.paceVerdict : stats.wordsPerMinute < pace.from ? "slow" : stats.wordsPerMinute > pace.to ? "fast" : "ideal";
  const fillerTotal = take?.fillers ? take.fillers.length : (stats?.fillerTotal ?? 0);
  const topFiller = take?.fillers ? mostRepeated(take.fillers) : stats?.fillerTop[0]?.word;

  const tiles = stats
    ? [
        { value: stats.wordCount, label: p.analyzingStats.words, note: null as string | null },
        {
          value: stats.wordsPerMinute,
          label: p.analyzingStats.perMinute,
          note: p.analyzingStats[verdict ?? "ideal"],
        },
        ...(take?.fillers === null ? [] : [{
          value: fillerTotal,
          label: p.analyzingStats.fillers,
          note:
            fillerTotal === 0
              ? p.analyzingStats.noFillers
              : topFiller
                ? fill(p.analyzingStats.topFiller, { word: topFiller })
                : null,
        }]),
      ]
    : [];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/95 px-6 backdrop-blur-sm"
      role="status"
      aria-live="polite"
    >
      <div className="relative">
        <motion.div
          animate={{ scale: [1, 1.15, 1] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -inset-4 rounded-full bg-accent/15"
        />
        <motion.div
          animate={{ scale: [1, 1.25, 1] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut", delay: 0.2 }}
          className="absolute -inset-8 rounded-full bg-accent/10"
        />
        <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-accent text-white shadow-xl shadow-accent/30">
          <AudioLines className="h-9 w-9" />
        </div>
      </div>

      <h2 className="mt-10 text-xl font-semibold tracking-tight">{p.analyzing}</h2>
      <motion.p
        key={step}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-2 min-h-5 text-center text-sm text-muted"
      >
        {steps[step]}
      </motion.p>

      {/* Progress: fast at first, then slower, never full before the result. */}
      <div className="mt-6 h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-foreground/10" aria-hidden>
        <motion.div
          className="h-full rounded-full bg-accent"
          initial={{ width: "4%" }}
          animate={{ width: "92%" }}
          transition={{ duration: expectedMs / 1000, ease: [0.1, 0.6, 0.3, 1] }}
        />
      </div>

      {tiles.length > 0 && (
        <div className="mt-10 w-full max-w-sm">
          <p className="text-center text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">
            {p.analyzingWhatYouSaid}
          </p>
          <div className={cn("mt-3 grid gap-2.5", tiles.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
            {tiles.map((tile, i) => (
              <motion.div
                key={tile.label}
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: 0.35 + i * 0.45, type: "spring", stiffness: 260, damping: 22 }}
                className="flex flex-col items-center rounded-2xl bg-surface-muted px-2 py-3.5 text-center"
              >
                <span className="text-[26px] font-bold leading-none tracking-tight tabular-nums">
                  {tile.value}
                </span>
                <span className="mt-1 text-[12px] text-muted">{tile.label}</span>
                {tile.note && (
                  <span className="mt-1.5 line-clamp-2 text-[11.5px] font-medium leading-tight text-accent">
                    {tile.note}
                  </span>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
