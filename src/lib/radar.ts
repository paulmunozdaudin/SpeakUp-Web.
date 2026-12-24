/**
 * The five points of the radar: what the "Improvise" challenge scores.
 * Before the first practice they are estimated from the answers to the
 * first questions. Nothing about the screen here.
 */

import type { Brake, Gaze, HowOften, OnboardingAnswers } from "@/lib/onboarding";
import { CHALLENGE_DIMENSIONS, type ChallengeEvaluation } from "@/types";

/** In the order they go around. Ties are settled in this order too. */
export const RADAR_KEYS = CHALLENGE_DIMENSIONS.improvise;
export type RadarKey = (typeof RADAR_KEYS)[number];
/** Each point, from 0 to 100. */
export type Radar = Record<RadarKey, number>;

type Answers = Pick<
  OnboardingAnswers,
  "brakes" | "fear" | "gaze" | "express" | "vocabulary" | "interrupted" | "fillerWords"
>;

const VALUE: Record<HowOften, number> = { often: 40, sometimes: 52, rarely: 64, never: 72 };
const LOWEST = 30;
const HIGHEST = 75;

const BRAKE_POINT: Record<Brake, RadarKey> = {
  nerves: "confidence",
  fillers: "fluency",
  speech: "fluency",
  start: "structure",
  thread: "structure",
  ending: "structure",
  words: "vocabulary",
};

/** Unanswered counts as "sometimes" (or "depends"): neither good nor bad. */
export function estimateRadar(answers: Answers): Radar {
  const brakes = answers.brakes ?? [];
  const value = (answer: HowOften | undefined) => VALUE[answer ?? "sometimes"];
  const less = (points: number, ...marked: Brake[]) => points * marked.filter((brake) => brakes.includes(brake)).length;
  const interrupted: Partial<Record<HowOften, number>> = { often: 6, sometimes: 3 };
  const gaze: Partial<Record<Gaze, number>> = { hard: 4 };

  const points: Radar = {
    onTopic: value(answers.express) - less(6, "thread"),
    structure: 66 - less(10, "start", "thread", "ending"),
    fluency: value(answers.fillerWords) - less(6, "fillers") - less(4, "speech"),
    vocabulary: value(answers.vocabulary) - less(6, "words"),
    confidence:
      value(answers.fear) -
      less(6, "nerves") -
      (interrupted[answers.interrupted ?? "sometimes"] ?? 0) -
      (gaze[answers.gaze ?? "depends"] ?? 0),
  };
  for (const key of RADAR_KEYS) points[key] = Math.min(HIGHEST, Math.max(LOWEST, points[key]));
  return points;
}

/** Where to start, the lowest point, and what they do best, the highest of
 *  the others: never the same one. */
export function readRadar(radar: Radar, brakes: Brake[] = []): { start: RadarKey; best: RadarKey } {
  const lowest = Math.min(...RADAR_KEYS.map((key) => radar[key]));
  const tied = RADAR_KEYS.filter((key) => radar[key] === lowest);
  const first = brakes[0] && BRAKE_POINT[brakes[0]];
  const start = first && tied.includes(first) ? first : tied[0];
  const best = RADAR_KEYS.filter((key) => key !== start).reduce((top, key) => (radar[key] > radar[top] ? key : top));
  return { start, best };
}

/** The real one, as a practice of "Improvise" was scored. Null for any
 *  other challenge, or if a score is missing. */
export function radarOf(evaluation: ChallengeEvaluation | undefined): Radar | null {
  if (evaluation?.type !== "improvise") return null;
  const scores = new Map(evaluation.dimensions.map(({ key, score }) => [key, score]));
  const points = RADAR_KEYS.map((key) => [key, scores.get(key)] as const);
  return points.every(([, score]) => typeof score === "number") ? (Object.fromEntries(points) as Radar) : null;
}
