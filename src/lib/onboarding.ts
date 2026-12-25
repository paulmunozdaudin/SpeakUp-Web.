"use client";

import type { Radar } from "@/lib/radar";

/**
 * Answers from the app's first-run questions (/welcome). They live on the
 * device, so guests keep them too; when an account is created they are also
 * saved on its profile (services/profile.service), and a signed-in user without local answers gets
 * them back from there.
 */

export const GOALS = ["work", "interview", "pitch", "studies", "confidence"] as const;
export type Goal = (typeof GOALS)[number];

/** No longer asked: only in answers given before version 1.2. */
export type Feeling = "blocked" | "nervous" | "ok" | "good";

export type FocusArea = "fillers" | "pace" | "nerves" | "clarity" | "structure" | "blanks";

export const HEARD_FROM = [
  "instagram",
  "tiktok",
  "youtube",
  "friend",
  "store_search",
  "web_search",
  "ai",
  "other",
] as const;
export type HeardFrom = (typeof HEARD_FROM)[number];

/** What holds them back when they have to speak. */
export const BRAKES = ["nerves", "fillers", "start", "thread", "words", "ending", "speech"] as const;
export type Brake = (typeof BRAKES)[number];

export const HOW_OFTEN = ["often", "sometimes", "rarely"] as const;
export type HowOften = (typeof HOW_OFTEN)[number];

export const GAZES = ["always", "depends", "hard"] as const;
export type Gaze = (typeof GAZES)[number];

/** What the answers about how they speak today come to. */
export type Profile = "nerves" | "head_start" | "on_and_off" | "to_gain";

/** Every day, Monday to Friday, or Monday, Wednesday and Friday. */
export const RHYTHMS = ["daily", "five", "three"] as const;
export type Rhythm = (typeof RHYTHMS)[number];

export const AGES = ["under_18", "18_24", "25_34", "35_44", "45_54", "55_plus", "prefer_not"] as const;
export type Age = (typeof AGES)[number];

export const GENDERS = ["woman", "man", "other", "prefer_not"] as const;
export type Gender = (typeof GENDERS)[number];

/** Saved whole on the account: firestore.rules allow 30 keys at most. */
export interface OnboardingAnswers {
  name?: string;
  /** The main goal: the first one picked (what Home recommends from). */
  goal?: Goal;
  /** Every goal picked — several are allowed. */
  goals?: Goal[];
  feeling?: Feeling;
  /** Worked out from the brakes (focusFromBrakes) since version 1.2. */
  focus?: FocusArea[];
  heardFrom?: HeardFrom;
  /** In the order they were marked. */
  brakes?: Brake[];
  /** How they speak today. */
  fear?: HowOften;
  gaze?: Gaze;
  express?: HowOften;
  vocabulary?: HowOften;
  interrupted?: HowOften;
  fillerWords?: HowOften;
  /** Worked out from those six (diagnose). */
  profile?: Profile;
  /** Their starting point, estimated from the answers (lib/radar). */
  radar?: Radar;
  rhythm?: Rhythm;
  /** When they want to be reminded, "HH:MM". */
  hour?: string;
  /** True when the questions were skipped rather than answered. */
  skipped?: boolean;
  completedAt: string;
}

/** All the goals in some answers, including ones saved when only one
 *  could be picked. */
export function onboardingGoals(answers: Pick<OnboardingAnswers, "goal" | "goals"> | null | undefined): Goal[] {
  if (!answers) return [];
  return answers.goals?.length ? answers.goals : answers.goal ? [answers.goal] : [];
}

const BRAKE_FOCUS: Record<Brake, FocusArea> = {
  nerves: "nerves",
  fillers: "fillers",
  start: "structure",
  thread: "blanks",
  words: "clarity",
  ending: "structure",
  speech: "pace",
};

/** What to work on, for Home, Progress and the profile: in the order the
 *  brakes were marked, each area once. */
export function focusFromBrakes(brakes: Brake[]): FocusArea[] {
  return [...new Set(brakes.map((brake) => BRAKE_FOCUS[brake]))];
}

/** The brakes in some answers; for those from before they were asked, the
 *  ones that lead to the same areas. */
export function onboardingBrakes(answers: OnboardingAnswers | null | undefined): Brake[] {
  if (answers?.brakes) return answers.brakes;
  return (answers?.focus ?? []).flatMap((area) => BRAKES.find((brake) => BRAKE_FOCUS[brake] === area) ?? []);
}

const HOW_OFTEN_POINTS: Record<HowOften, number> = { often: 2, sometimes: 1, rarely: 0 };
const GAZE_POINTS: Record<Gaze, number> = { hard: 2, depends: 1, always: 0 };

/** The more points, the harder it is for them to speak: 12 at most. */
export function diagnose({
  fear,
  gaze,
  express,
  vocabulary,
  interrupted,
  fillerWords,
}: Pick<OnboardingAnswers, "fear" | "gaze" | "express" | "vocabulary" | "interrupted" | "fillerWords">): Profile {
  const others =
    [express, vocabulary, interrupted, fillerWords].reduce((sum, answer) => sum + (answer ? HOW_OFTEN_POINTS[answer] : 0), 0) +
    (gaze ? GAZE_POINTS[gaze] : 0);
  if (fear === "often" && others <= 4) return "nerves";
  const points = others + (fear ? HOW_OFTEN_POINTS[fear] : 0);
  return points <= 3 ? "head_start" : points <= 7 ? "on_and_off" : "to_gain";
}

/** A name as it is kept: no extra spaces, 20 letters at most. */
export function cleanName(name: string): string {
  return [...name.trim().replace(/\s+/g, " ")].slice(0, NAME_MAX).join("").trim();
}

export const NAME_MAX = 20;

const STORAGE_KEY = "eloq-onboarding";
export const ONBOARDING_CHANGE_EVENT = "eloq-onboarding-change";

export function getOnboarding(): OnboardingAnswers | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as OnboardingAnswers) : null;
  } catch {
    return null;
  }
}

export function saveOnboarding(answers: Omit<OnboardingAnswers, "completedAt">): OnboardingAnswers {
  const stored: OnboardingAnswers = { ...answers, completedAt: new Date().toISOString() };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    // Finished, or brought back by the account: nothing left to resume.
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Storage unavailable: the questions simply come up again next launch.
  }
  window.dispatchEvent(new Event(ONBOARDING_CHANGE_EVENT));
  return stored;
}

/* ── Half-answered questions ─────────────────────────────────────────── */

/** What the questions gather. Age and gender are never saved with the rest:
 *  they only live here, until the end. */
export interface FormAnswers extends Omit<OnboardingAnswers, "goal" | "feeling" | "focus" | "profile" | "skipped" | "completedAt"> {
  age?: Age;
  gender?: Gender;
}

export interface OnboardingDraft {
  /** The screen they were on. */
  step: string;
  /** Screens already counted for Analytics. */
  seen: string[];
  /** Screens they already went on from, counted too. */
  done?: string[];
  /** Milliseconds in front of the questions so far. */
  time?: number;
  answers: FormAnswers;
}

/** Its own key: "eloq-onboarding" tells whether the questions were ever
 *  finished (nativeInitScript). */
const DRAFT_KEY = "eloq-onboarding-draft";
const DRAFT_LIFE_MS = 7 * 86_400_000;

export function readDraft(): OnboardingDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const { savedAt, ...draft } = JSON.parse(raw) as OnboardingDraft & { savedAt: number };
    if (Date.now() - savedAt < DRAFT_LIFE_MS) return draft;
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Unreadable: the questions start again.
  }
  return null;
}

export function saveDraft(draft: OnboardingDraft): void {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, savedAt: Date.now() }));
  } catch {
    // Storage unavailable: closing the app starts the questions again.
  }
}

/** Which way of practising fits each goal best — highlighted on the home screen. */
export const GOAL_PRACTICE: Record<Goal, "presentation" | "interview" | "challenges"> = {
  work: "presentation",
  pitch: "presentation",
  studies: "presentation",
  interview: "interview",
  confidence: "challenges",
};

/** Set while the person is on their way from the questions to the Premium
 *  screen (until the app is closed): only they can go back to them. */
const FROM_QUESTIONS_KEY = "eloq-from-questions";

export function rememberFromQuestions(): void {
  try {
    window.sessionStorage.setItem(FROM_QUESTIONS_KEY, "1");
  } catch {
    // Storage unavailable: the address says it too (?from=onboarding).
  }
}

export function cameFromQuestions(): boolean {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(window.location.search).get("from") === "onboarding") return true;
  try {
    return window.sessionStorage.getItem(FROM_QUESTIONS_KEY) === "1";
  } catch {
    return false;
  }
}
