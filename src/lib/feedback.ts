"use client";

/**
 * What people think, asked only inside the apps: a thumb after a practice
 * and, once, stars for the app (components/feedback). Here: when to ask,
 * and getting the answer to our server, also after being offline.
 */

import type { ChallengeType, PracticeMode, PracticeSession } from "@/types";

/** Shorter practices don't count for either question. */
const MIN_SECONDS = 50;
/** Practices needed before asking about the app. */
const MIN_PRACTICES = 3;

const DAY_KEY = "eloq-feedback-day";
const APP_KEY = "eloq-feedback-app";
const OUTBOX_KEY = "eloq-feedback-outbox";

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // No storage: it may ask again, which is harmless.
  }
}

/* ── When to ask ─────────────────────────────────────────────────────── */

/** The result on screen right now, if its practice was just made. */
let freshResult: string | null = null;
/** What kind of practice the question is about. */
export interface AskedPractice {
  mode: PracticeMode;
  challengeType?: ChallengeType;
}
/** The practice still to be asked about. */
let toAsk: AskedPractice | null = null;

/** A just-finished practice is on the result screen. */
export function noteFreshResult(session: PracticeSession): void {
  freshResult = `/results/${session.id}`;
  if (session.durationSeconds >= MIN_SECONDS) toAsk = { mode: session.mode, challengeType: session.analysis.challenge?.type };
}

/** Left `path`: whether that was the result of a practice just made. */
export function leftFreshResult(path: string): boolean {
  if (path !== freshResult) return false;
  freshResult = null;
  return true;
}

/** The practice to ask about now; once a day at most. */
export function practiceToAsk(): AskedPractice | null {
  return read(DAY_KEY) === new Date().toDateString() ? null : toAsk;
}

export function practiceAsked(): void {
  toAsk = null;
  write(DAY_KEY, new Date().toDateString());
}

export function appAsked(): boolean {
  return read(APP_KEY) === "1";
}

export function markAppAsked(): void {
  write(APP_KEY, "1");
}

export function enoughPractices(sessions: PracticeSession[]): boolean {
  return sessions.filter((s) => s.durationSeconds >= MIN_SECONDS).length >= MIN_PRACTICES;
}

/* ── Getting it to the server ────────────────────────────────────────── */

/** One per window: sent again with the same id, it completes the first. */
export interface Feedback {
  id: string;
  type: "practice" | "app";
  vote: "up" | "down" | number;
  text?: string;
  mode?: PracticeMode;
  challengeType?: ChallengeType;
  locale: string;
  createdAt: string;
}

let outbox: Record<string, Feedback> | null = null;

function pending(): Record<string, Feedback> {
  if (!outbox) {
    try {
      outbox = JSON.parse(read(OUTBOX_KEY) ?? "{}") as Record<string, Feedback>;
    } catch {
      outbox = {};
    }
  }
  return outbox;
}

export function sendFeedback(feedback: Feedback): void {
  pending()[feedback.id] = feedback;
  write(OUTBOX_KEY, JSON.stringify(pending()));
  void flushFeedback();
}

let sending = false;

/** Sends what is waiting, one at a time and in order. What can't go now
 *  stays on the phone for later. */
export async function flushFeedback(): Promise<void> {
  if (sending) return;
  sending = true;
  try {
    for (let next = Object.values(pending())[0]; next; next = Object.values(pending())[0]) {
      const body = JSON.stringify(next);
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      });
      // Busy or broken server: later. Any other answer is final.
      if (response.status === 429 || response.status >= 500) break;
      // Unless it was completed while on its way.
      if (JSON.stringify(pending()[next.id]) === body) delete pending()[next.id];
      write(OUTBOX_KEY, JSON.stringify(pending()));
    }
  } catch {
    // Offline.
  } finally {
    sending = false;
  }
}
