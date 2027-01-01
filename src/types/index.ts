/**
 * Central domain types for Eloq AI.
 * Every feature (recording, analysis, history, profile) builds on these.
 */

import type { ReadingStops } from "@/lib/reading-stops";

/** Practice modes — extensible for future verticals. */

export type PracticeMode =
  | "presentation"
  | "startup-pitch"
  | "interview"
  | "oral-exam"
  | "project-defense"
  | "brevet-oral"
  | "bac-francais-oral"
  | "grand-oral"
  | "challenge";

export const PRACTICE_MODES: PracticeMode[] = [
  "presentation",
  "startup-pitch",
  "interview",
  "oral-exam",
  "project-defense",
  "brevet-oral",
  "bac-francais-oral",
  "grand-oral",
  "challenge",
];

/** The three French exam modes — only practiced through the dedicated
 *  "Mode Examinateur IA" flow (/exam), never through the generic /practice
 *  recorder, so they're excluded from PRACTICE_MODES wherever it drives
 *  that generic UI (mode picker, deep-link validation). */
export const FRENCH_EXAM_MODES: PracticeMode[] = [
  "brevet-oral",
  "bac-francais-oral",
  "grand-oral",
];

/** Modes practiced through their own dedicated interactive flow instead of
 *  the generic single-take /practice recorder: the three French exams
 *  (/exam) and the job interview (/interview) — both simulate a real
 *  back-and-forth with an AI asking follow-up questions grounded in what
 *  was actually said, which the generic flow doesn't do. */
export const DEDICATED_FLOW_MODES: PracticeMode[] = [
  ...FRENCH_EXAM_MODES,
  "interview",
  "challenge",
];

/** PRACTICE_MODES minus the dedicated-flow modes — what the generic
 *  /practice flow accepts (deep links, API validation). Kept broad on
 *  purpose so old links/sessions using "oral-exam" still work. */
export const GENERIC_PRACTICE_MODES: PracticeMode[] = PRACTICE_MODES.filter(
  (mode) => !DEDICATED_FLOW_MODES.includes(mode),
);

/** The 3 modes actually shown in the /practice mode picker — deliberately
 *  narrower than GENERIC_PRACTICE_MODES. "project-defense" is relabeled
 *  "Personnalisé/Custom" in copy since it's already a free-form generic
 *  mode under the hood; "oral-exam" stays a valid deep-link target (old
 *  sessions, GENERIC_PRACTICE_MODES) but is no longer offered as a card. */
export const PRACTICE_PICKER_MODES: PracticeMode[] = [
  "presentation",
  "startup-pitch",
  "project-defense",
];

/** Language the user speaks (and the report is written) in. */
export type SpeechLanguage = "es" | "en" | "fr";

/** Target durations offered in the setup step (minutes). */
export const TARGET_DURATIONS = [1, 3, 5, 10] as const;
export type TargetDuration = (typeof TARGET_DURATIONS)[number];

/** The 13 coaching dimensions every analysis scores 0–100. */
export const METRIC_KEYS = [
  "clarity",
  "confidence",
  "structure",
  "pace",
  "fluency",
  "fillerUsage",
  "sentenceLength",
  "organization",
  "persuasion",
  "naturalness",
  "precision",
  "openingStrength",
  "closingQuality",
] as const;
export type MetricKey = (typeof METRIC_KEYS)[number];

export interface MetricScore {
  score: number; // 0–100
  feedback: string; // written in the session language, references real content
}

export type PaceVerdict = "slow" | "ideal" | "fast";

/** Full structured analysis of one practice session. */
/** Whether a session was recorded with just the mic, or mic + camera. */
export type AnalysisMode = "voice" | "video";

export type FactCheckVerdict = "correct" | "to_verify" | "incorrect";

/** One factual claim the speaker made, checked against the model's own
 *  knowledge — never fabricated: `source` is omitted rather than invented
 *  when the provider isn't confident of one, and anything not clearly
 *  verifiable is "to_verify" rather than guessed at. */
export interface FactCheckClaim {
  claim: string;
  verdict: FactCheckVerdict;
  /** Only set when verdict is "incorrect". */
  correction?: string;
  explanation: string;
  source?: string;
}

/** The 5 on-camera dimensions scored when analysisMode is "video". */
export const VIDEO_METRIC_KEYS = [
  "eyeContact",
  "posture",
  "gestures",
  "expressiveness",
  "presence",
] as const;
export type VideoMetricKey = (typeof VIDEO_METRIC_KEYS)[number];

/** One observable moment tied to a timestamp in the recording — never a
 *  psychological inference ("you seemed nervous"), only what's visible
 *  ("your gestures are smaller in the first few seconds"). */
export interface VideoObservation {
  timestampSeconds: number;
  category: VideoMetricKey;
  observation: string;
}

export interface VideoAnalysis {
  metrics: Record<VideoMetricKey, MetricScore>;
  observations: VideoObservation[];
}

export interface AnalysisResult {
  /** Schema marker + which backend produced the coach layer. */
  version: 2;
  provider: "openai" | "heuristic";
  language: SpeechLanguage;

  /** Which recording mode produced this session — the results page hides
   *  the whole "presence" section for "voice" sessions instead of showing
   *  empty/fake camera metrics. */
  analysisMode: AnalysisMode;

  overallScore: number; // 0–100
  metrics: Record<MetricKey, MetricScore>;

  /** Factual claims detected in the transcript and checked. Empty when
   *  none were found, or when the heuristic (non-AI) provider is serving
   *  the request — fact-checking needs real world knowledge, so it's never
   *  faked when OpenAI isn't configured. */
  factCheck: FactCheckClaim[];

  /** Only present for analysisMode "video", and only when the vision call
   *  actually succeeded — never a placeholder. */
  video?: VideoAnalysis;

  wordCount: number;
  wordsPerMinute: number;
  paceVerdict: PaceVerdict;

  fillerWords: {
    total: number;
    perMinute: number;
    top: { word: string; count: number }[];
  };

  /** Long silences mid-speech ("going blank") — measured for real from the
   *  mic's live audio level during recording (Web Audio API), never
   *  guessed from the transcript. Omitted (not a zeroed-out object) when
   *  the browser couldn't monitor audio, same "never fabricate" pattern as
   *  `video` and `factCheck`. */
  pauses?: {
    count: number;
    longestSeconds: number;
    totalSeconds: number;
    events: { timestampSeconds: number; durationSeconds: number }[];
  };

  structure: {
    hasIntro: boolean;
    hasBody: boolean;
    hasConclusion: boolean;
    commentary: string;
  };

  /** Narrative coach feedback — all reference the actual content. */
  summary: string;
  highlights: string[]; // what works, with specifics
  weaknesses: string[]; // where it gets confusing / loses strength
  recommendations: string[]; // exactly 5 concrete actions

  /** Rewritten version of the speech keeping the original ideas. */
  improvedVersion: string;

  /** 5–10 questions an examiner/investor/interviewer would likely ask. */
  audienceQuestions: string[];

  transcript: string;

  /** The text/reference the student provided for a Bac de Français oral —
   *  kept so "Refaire cet oral" can restore the exact same prompt. */
  sourceText?: string;

  /** Bac de Français-specific evaluation — only populated for
   *  mode === "bac-francais-oral". Deliberately separate from `metrics`:
   *  a Bac de Français jury doesn't score "opening strength" or
   *  "persuasion", it scores literary analysis and mastery of the text. */
  bacFrancais?: BacFrancaisEvaluation;

  /** Only for mode === "challenge": which exercise it was, attached
   *  client-side before saving so /challenges can compute XP and levels. */
  challenge?: ChallengeInfo;

  /** Only for mode === "challenge" (sessions from now on): the
   *  challenge-specific evaluation shown instead of the generic report. */
  challengeEval?: ChallengeEvaluation;
}

/** The 1-minute communication exercises offered on /challenges. */
export const CHALLENGE_TYPES = [
  "improvise",
  "reading",
  "explain",
  "noFillers",
  "story",
  "eyeContact",
] as const;
export type ChallengeType = (typeof CHALLENGE_TYPES)[number];

/** What each challenge type is actually judged on — a reading isn't scored
 *  on its "introduction", a story is scored on its hook and ending, etc. */
export const CHALLENGE_DIMENSIONS = {
  improvise: ["onTopic", "structure", "fluency", "vocabulary", "confidence"],
  reading: ["accuracy", "fluency", "pace", "pauses"],
  explain: ["simplicity", "analogy", "correctness", "clarity"],
  noFillers: ["fillers", "blanks", "fluency", "content"],
  story: ["hook", "narrative", "details", "ending", "fluency"],
  eyeContact: ["eyeContact", "onTopic", "fluency", "confidence"],
} as const satisfies Record<ChallengeType, readonly string[]>;
export type ChallengeDimension =
  (typeof CHALLENGE_DIMENSIONS)[ChallengeType][number];

/** Challenge-specific evaluation, replacing the generic presentation
 *  report on the results page for mode === "challenge". */
export interface ChallengeEvaluation {
  type: ChallengeType;
  score: number; // 0–100
  dimensions: { key: ChallengeDimension; score: number; feedback: string }[];
  strengths: string[];
  improvements: string[];
  /** One concrete thing to try in the next challenge. */
  nextTip: string;
  /** Measured, never AI-guessed. */
  stats: {
    wordsPerMinute: number;
    fillerTotal: number;
    fillerPerMinute: number;
    /** Long blanks from the real mic signal; null when not measured. */
    blanks: number | null;
    /** "eyeContact" only: share of the take spent looking at the camera
     *  (0–100), measured on the device; absent when not measured. */
    eyeContact?: number;
    lookAways?: number;
  };
  /** "reading" only: the source text compared word by word with what was
   *  actually read. */
  reading?: {
    accuracy: number; // 0–100, share of the text's words read
    /** The source text split into words, each flagged as read or missed. */
    words: { text: string; read: boolean }[];
    /** Stops at the punctuation (lib/reading-stops); absent in results
     *  from before it was measured. */
    stops?: ReadingStops;
  };
  /** The result as the apps show it now. Absent in results from before it
   *  existed: those open as they always did. */
  report?: ChallengeReport;
}

/** What a challenge's total is made of, in the order of the ring. */
export type ReportPartKey = "stops" | "pace" | "blanks" | "fillers" | "structure" | "clarity" | "explanation" | "fluency";

/** `code`: a fixed sentence, written in the language of the app, with its
 *  numbers (lib/challenge-report). `text`: written by the AI. */
export type ReportLine = { code: ReportLineCode; n?: number[] } | { text: string };
export type ReportLineCode =
  | "stopsNoneSkipped"
  | "readStopsNoneSkipped"
  | "stopsSkipped"
  | "marksAllMade"
  | "marksSkipped"
  | "readMarksMade"
  | "readMarksSkipped"
  | "paceGood"
  | "paceFast"
  | "paceSlow"
  | "wordsPerMinute"
  | "stuckTimes"
  | "stuckReading"
  | "stuckTalking"
  | "fillersInSeconds"
  | "fillersNone"
  | "fillersFirstSentence"
  | "fillersFirstWords"
  | "fillersMiddle"
  | "structureSummary"
  | "claritySummary"
  | "fluencySummary"
  | "storySummary"
  | "storyClarity"
  | "explanationSummary"
  /* What is judged of a talk; n: its score. */
  | "opening"
  | "thread"
  | "ending"
  | "plain"
  | "examples"
  | "toPoint"
  | "intro"
  | "conflict"
  | "outcome"
  | "storyThread"
  | "scene"
  | "storyPoint"
  | "words"
  | "compare"
  | "facts"
  | "hardWords"
  | "fillersTalking"
  | "fillersStory"
  | "fillersExplaining"
  | "fillersNoneShort"
  | "pausesNone"
  | "pausesGood"
  | "pausesNext"
  | "pausesGoodAndNext"
  | "talkingFast"
  | "talkingSlow";

/** A stretch of `analysis.transcript`. Not a pair of numbers: Firestore
 *  can't save a list inside a list. */
export interface TranscriptSpan {
  from: number;
  to: number;
}

/** Ways to open; an explanation has its own two. */
export type StartKey = "breathe" | "question" | "fact" | "surprise" | "image";

export interface ReportItem {
  key: string;
  score?: number;
  line: ReportLine;
  /** The headline, only in the one open from the start
   *  (ChallengeReport.focus). In "start", just the fillers it is about. */
  fix?: string;
  quotes?: TranscriptSpan[];
  why?: string;
  better?: string;
  /** Hard words and how to say them. */
  swaps?: { said: TranscriptSpan; say: string }[];
  /** Ways to open without fillers, checked against what was said. */
  starts?: Partial<Record<StartKey, string>>;
  /** In "pauses": one well made and where to try another. */
  pauses?: {
    good?: { after: TranscriptSpan; why?: string };
    next?: { before: TranscriptSpan; why?: string };
  };
  /** In "fillers", inside a talk: the same items as in "Zero fillers". */
  items?: ReportItem[];
}

export interface ReportPart {
  key: ReportPartKey;
  score: number; // 0–100
  /** What it weighs next to the others; all the same when absent. */
  weight?: number;
  line: ReportLine;
  items: ReportItem[];
}

export interface ChallengeReport {
  version: 1;
  /** Only what was measured. */
  parts: ReportPart[];
  /** Key of the item open from the start. */
  focus?: string;
  /** Only when it lowered the total. */
  cap?: { max: number; reason: "stops" | "accuracy" | "short" | "offTopic" };
  fillers?: {
    total: number;
    byWord: { word: string; count: number }[];
    atStart: number;
    marks: TranscriptSpan[];
  };
}

export interface ChallengeInfo {
  type: ChallengeType;
  /** The surprise topic, or the reading text's title. */
  prompt: string;
  /** True when this counted as that day's daily challenge (earns the bonus
   *  XP) — only the first completion of the day's challenge sets it. */
  daily: boolean;
}

/** The 12 dimensions a real Bac de Français oral jury actually scores —
 *  distinct from the generic 13-metric coaching rubric used elsewhere. */
export const BAC_FRANCAIS_DIMENSIONS = [
  "explicationQuality",
  "literaryAnalysis",
  "textMastery",
  "workMastery",
  "answerRelevance",
  "argumentation",
  "oralExpression",
  "fluency",
  "vocabulary",
  "pace",
  "fillerWords",
  "timeManagement",
] as const;
export type BacFrancaisDimension = (typeof BAC_FRANCAIS_DIMENSIONS)[number];

export interface BacFrancaisEvaluation {
  /** Estimated grade out of 20 — the scale a Bac de Français jury actually
   *  uses, computed directly rather than derived from overallScore. */
  grade20: number;
  dimensions: Record<BacFrancaisDimension, MetricScore>;
  strengths: string[];
  improvements: string[];
  /** Exactly 3 concrete priorities to work on before the real exam. */
  priorities: string[];
}

/** A saved practice session. */
export interface PracticeSession {
  id: string;
  userId: string;
  topic: string; // display title of the session
  mode: PracticeMode;
  durationSeconds: number;
  createdAt: string; // ISO date
  analysis: AnalysisResult;
}

/** Lightweight row for lists (history, dashboard). */
export type PracticeSessionSummary = Pick<
  PracticeSession,
  "id" | "topic" | "mode" | "durationSeconds" | "createdAt"
> & { overallScore: number };

/** User profile : name in Firestore's `profiles`, Premium in `subscriptions`. */
export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  /** TODO(billing): replace with real subscription state from Lemon Squeezy. */
  subscriptionStatus: "free" | "pro";
  createdAt: string;
}

/** Aggregate stats shown on dashboard/profile. */
export interface UserStats {
  totalSessions: number;
  averageScore: number;
  currentStreakDays: number;
  scoreTrend: { date: string; score: number }[];
}
