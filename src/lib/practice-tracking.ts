"use client";

/**
 * Counts practices for Google Analytics: started, finished or left halfway,
 * plus what finishing one brings (first practice ever, level, streak). Only
 * the kind of practice and ranges: never the topic or what was said.
 */

import { isMeasuring, logEvent, type PracticeKind, type PracticeStage } from "@/lib/analytics";
import { computeChallengeProgress } from "@/lib/challenges";
import { sessionsCache } from "@/lib/sessions-cache";
import { freePracticesUsed, listSessions } from "@/services/sessions.service";
import type { ChallengeType, PracticeMode, PracticeSession } from "@/types";

export function practiceKind(mode: PracticeMode, challenge?: ChallengeType): PracticeKind {
  if (challenge) return { practice_type: challenge === "eyeContact" ? "look_at_me" : "challenge", challenge_type: challenge };
  return { practice_type: mode.replaceAll("-", "_") };
}

export function durationRange(seconds: number): string {
  if (seconds < 30) return "0-30 s";
  if (seconds < 60) return "30-60 s";
  if (seconds < 120) return "1-2 min";
  if (seconds < 300) return "2-5 min";
  return "5+ min";
}

/** The same steps as the words shown with the score (utils/score). */
export function scoreRange(score: number): string {
  if (score >= 90) return "90-100";
  if (score >= 75) return "75-89";
  if (score >= 60) return "60-74";
  if (score >= 45) return "45-59";
  return "0-44";
}

/** The practice under way, kept on the phone so that one cut short by
 *  closing the app is counted the next time it opens. */
const OPEN_KEY = "eloq-practice-open";

function remember(kind: PracticeKind | null): void {
  try {
    if (kind) window.localStorage.setItem(OPEN_KEY, JSON.stringify(kind));
    else window.localStorage.removeItem(OPEN_KEY);
  } catch {
    // Only this case goes uncounted.
  }
}

/** Once per page load, before any practice can start. */
export function countInterruptedPractice(): void {
  try {
    const kind = JSON.parse(window.localStorage.getItem(OPEN_KEY) ?? "null") as PracticeKind | null;
    remember(null);
    if (kind) logEvent("practice_abandon", { ...kind, stage: "interrupted" });
  } catch {
    // Nothing to count.
  }
}

export interface PracticeTracker {
  /** The recording started. Recording again in the same practice (too
   *  short, another topic) doesn't count twice. */
  begin: (kind: PracticeKind) => void;
  stage: (stage: PracticeStage) => void;
  /** Analysed and saved. */
  complete: (session: PracticeSession) => void;
  /** Gone without finishing. Does nothing when no practice is under way. */
  leave: () => void;
}

export function createPracticeTracker(): PracticeTracker {
  let open: { kind: PracticeKind; startedAt: number; stage: PracticeStage } | null = null;
  return {
    begin(kind) {
      if (open) {
        open.stage = "recording";
        return;
      }
      open = { kind, startedAt: Date.now(), stage: "recording" };
      logEvent("practice_start", kind);
      if (isMeasuring()) remember(kind);
    },
    stage(stage) {
      if (open) open.stage = stage;
    },
    complete(session) {
      if (!open) return;
      const { kind } = open;
      open = null;
      remember(null);
      void countFinished(kind, session).catch(() => {});
    },
    leave() {
      if (!open) return;
      const { kind, startedAt, stage } = open;
      open = null;
      remember(null);
      logEvent("practice_abandon", { ...kind, stage, duration_range: durationRange((Date.now() - startedAt) / 1000) });
    },
  };
}

async function countFinished(kind: PracticeKind, session: PracticeSession): Promise<void> {
  if (!isMeasuring()) return;
  // Every practice of this person, the new one included. Without a
  // connection, the phone's own count still tells the first one.
  const all = sessionsCache.get() ?? (await listSessions().catch(() => null));
  const first = freePracticesUsed(all ?? [session]) <= 1;
  logEvent("practice_complete", {
    ...kind,
    duration_range: durationRange(session.durationSeconds),
    score_range: scoreRange(session.analysis.overallScore),
    first_practice: first ? "yes" : "no",
  });
  if (first) logEvent("first_practice_complete", kind);
  if (!all) return;

  const before = computeChallengeProgress(all.filter((s) => s.id !== session.id));
  const after = computeChallengeProgress(all);
  if (after.level.index > before.level.index) logEvent("level_up", { level: after.level.index + 1 });
  if (after.streakDays >= 2 && after.streakDays > before.streakDays) {
    logEvent("streak_extend", { streak_days: after.streakDays });
  }
}
