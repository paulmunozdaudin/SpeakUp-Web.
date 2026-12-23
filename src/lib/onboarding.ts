"use client";

/**
 * Answers from the app's first-run questions (/welcome). They live on the
 * device, so guests keep them too; when an account is created they are also
 * saved on its profile (services/profile.service), and a signed-in user without local answers gets
 * them back from there.
 */

export const GOALS = ["work", "interview", "pitch", "studies", "confidence"] as const;
export type Goal = (typeof GOALS)[number];

export const FEELINGS = ["blocked", "nervous", "ok", "good"] as const;
export type Feeling = (typeof FEELINGS)[number];

export const FOCUS_AREAS = ["fillers", "pace", "nerves", "clarity", "structure", "blanks"] as const;
export type FocusArea = (typeof FOCUS_AREAS)[number];

export interface OnboardingAnswers {
  name?: string;
  /** The main goal: the first one picked (what Home recommends from). */
  goal?: Goal;
  /** Every goal picked — several are allowed. */
  goals?: Goal[];
  feeling?: Feeling;
  focus?: FocusArea[];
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
  } catch {
    // Storage unavailable: the questions simply come up again next launch.
  }
  window.dispatchEvent(new Event(ONBOARDING_CHANGE_EVENT));
  return stored;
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
