/**
 * Small derivations for the app's screens (home, profile, progress): which
 * days of this week had a practice, what the user should focus on, and
 * their average on the main skills. All computed from the saved sessions,
 * so they work for guests too.
 */

import type { ChallengeType, MetricKey, PracticeSession } from "@/types";
import type { FocusArea, OnboardingAnswers } from "@/lib/onboarding";

export interface WeekDay {
  done: boolean;
  today: boolean;
  future: boolean;
}

/** The week before the device has said what day it is: nothing marked.
 *  Pages are prerendered when the site is built, so anything that depends
 *  on today's date must start from this and fill in after mounting —
 *  otherwise the built page and the device disagree the next day. */
export const EMPTY_WEEK: WeekDay[] = Array.from({ length: 7 }, () => ({
  done: false,
  today: false,
  future: false,
}));

/** Monday to Sunday of the current week, in the user's local time. */
export function weekActivity(sessions: PracticeSession[], now = new Date()): WeekDay[] {
  const practised = new Set(sessions.map((s) => new Date(s.createdAt).toDateString()));
  const todayIndex = (now.getDay() + 6) % 7; // 0 = Monday
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayIndex + index);
    return {
      done: practised.has(day.toDateString()),
      today: index === todayIndex,
      future: index > todayIndex,
    };
  });
}

/** The challenge that trains each focus area. */
export const FOCUS_CHALLENGE: Record<FocusArea, ChallengeType> = {
  fillers: "noFillers",
  pace: "reading",
  nerves: "improvise",
  clarity: "explain",
  structure: "story",
  blanks: "noFillers",
};

export const FOCUS_COLORS: Record<FocusArea, string> = {
  fillers: "#f472b6",
  pace: "#38bdf8",
  nerves: "#a996fb",
  clarity: "#fbbf24",
  structure: "#34d399",
  blanks: "#fb923c",
};

const FOCUS_METRIC: Record<Exclude<FocusArea, "blanks">, MetricKey> = {
  fillers: "fillerUsage",
  pace: "pace",
  nerves: "confidence",
  clarity: "clarity",
  structure: "structure",
};

export interface FocusInsight {
  area: FocusArea;
  /** The figure from the latest practice that goes with the area; null
   *  when there is no practice yet (or it wasn't measured). */
  value: number | null;
}

/**
 * What to work on: the first area chosen in the welcome questions, or,
 * without one, the weakest of the latest practice. `sessions` is newest
 * first, as the sessions service returns it.
 */
export function focusInsight(
  sessions: PracticeSession[],
  plan: OnboardingAnswers | null,
): FocusInsight | null {
  const last = sessions[0]?.analysis;
  let area: FocusArea | undefined = plan?.focus?.[0];
  if (!area && last) {
    const candidates = Object.keys(FOCUS_METRIC) as (keyof typeof FOCUS_METRIC)[];
    area = candidates.reduce((weakest, key) =>
      (last.metrics[FOCUS_METRIC[key]]?.score ?? 100) <
      (last.metrics[FOCUS_METRIC[weakest]]?.score ?? 100)
        ? key
        : weakest,
    );
  }
  if (!area) return null;
  if (!last) return { area, value: null };

  let value: number | null;
  switch (area) {
    case "fillers":
      value = last.fillerWords?.perMinute ?? null;
      break;
    case "pace":
      value = last.wordsPerMinute ?? null;
      break;
    case "blanks":
      value = last.pauses?.count ?? null;
      break;
    default:
      value = last.metrics[FOCUS_METRIC[area]]?.score ?? null;
  }
  return { area, value: value === null ? null : Math.round(value * 10) / 10 };
}

/** The skills shown as bars: the ones a listener notices first. */
export const SKILL_KEYS: MetricKey[] = [
  "clarity",
  "structure",
  "pace",
  "fluency",
  "confidence",
  "fillerUsage",
];

export const SKILL_COLORS: Record<string, string> = {
  clarity: "#38bdf8",
  structure: "#fbbf24",
  pace: "#fb923c",
  fluency: "#34d399",
  confidence: "#8b7cf8",
  fillerUsage: "#f472b6",
};

/** A few distinct colours for bars whose keys vary (challenge dimensions). */
export const BAR_PALETTE = ["#38bdf8", "#fbbf24", "#fb923c", "#34d399", "#8b7cf8", "#f472b6"];

/** Challenge dimensions that measure the same thing as a main skill. */
const DIMENSION_SKILL: Partial<Record<string, MetricKey>> = {
  structure: "structure",
  fluency: "fluency",
  confidence: "confidence",
  pace: "pace",
  clarity: "clarity",
  fillers: "fillerUsage",
};

/** A practice's score for one skill: what its own result showed when it
 *  was a challenge judging that skill, so Progress never contradicts the
 *  result screen; otherwise the general analysis. */
function skillScore(session: PracticeSession, key: MetricKey): number | undefined {
  const judged = session.analysis.challengeEval?.dimensions.find((dim) => DIMENSION_SKILL[dim.key] === key);
  return judged?.score ?? session.analysis.metrics?.[key]?.score;
}

/** Average of each main skill over the latest practices. */
export function skillAverages(sessions: PracticeSession[], take = 10) {
  const recent = sessions.slice(0, take);
  return SKILL_KEYS.map((key) => {
    const scores = recent
      .map((s) => skillScore(s, key))
      .filter((score): score is number => typeof score === "number");
    return {
      key,
      score: scores.length
        ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
        : null,
    };
  });
}
