import type { SpeechLanguage } from "@/types";
import { analyzeTranscript, FILLERS, fillerRanges } from "@/services/analysis/engine";

/**
 * The quick result of the 10-second recording at the end of the app's
 * first questions: worked out on the phone from the transcript and the
 * microphone level, with no second call to the server, so it is ready in
 * a few seconds. Everything in it comes from what the person said.
 */

/** Microphone level (0–1, as useSpeechRecorder reports it) below which a
 *  moment counts as silence. Same floor as the recorder's own pauses. */
export const SILENCE_LEVEL = 0.14;
/** A silence this long between two words counts as a long pause. */
const LONG_PAUSE_SECONDS = 1.2;
/** Fewer real words than this (not fillers, not what the recogniser
 *  invents from noise) means nobody was really heard. */
const MIN_REAL_WORDS = 3;

/** Words the recogniser writes from noise in our setup: the fillers it is
 *  primed with (services/ai/transcription VERBATIM_PROMPT). */
const NOISE_WORDS: Record<SpeechLanguage, string[]> = {
  es: ["a", "ver", "entonces", "sabes"],
  en: ["so", "like", "okay", "right", "well", "know", "mean", "you", "i"],
  fr: ["donc", "voilà", "vois", "tu"],
};

export interface LevelSample {
  /** Seconds since the recording started. */
  t: number;
  level: number;
}

export interface TeaserResult {
  transcript: string;
  /** Filler positions in the transcript, to colour them. */
  fillerRanges: [number, number][];
  wordsPerMinute: number;
  pace: "slow" | "ideal" | "fast";
  fillerTotal: number;
  topFiller: string | null;
  longPauses: number;
  tip: "fillers" | "fast" | "slow" | "pauses" | "good";
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** True when the transcript holds next to no real words: only noise came
 *  through, and the recogniser filled it with hesitations. */
export function soundsLikeNoise(transcript: string, language: SpeechLanguage): boolean {
  const ignore = new Set([...FILLERS[language].flatMap((f) => f.split(" ")), ...NOISE_WORDS[language]]);
  return words(transcript).filter((w) => !ignore.has(w)).length < MIN_REAL_WORDS;
}

/** From the first to the last moment with voice, and the long silences in
 *  between. */
export function speakingTimeline(samples: LevelSample[]): { span: number; longPauses: number } {
  const voiced = samples.filter((s) => s.level >= SILENCE_LEVEL);
  if (voiced.length === 0) return { span: 0, longPauses: 0 };
  const first = voiced[0].t;
  const last = voiced[voiced.length - 1].t;
  let longPauses = 0;
  let silenceStart: number | null = null;
  for (const sample of samples) {
    if (sample.t < first || sample.t > last) continue;
    if (sample.level < SILENCE_LEVEL) {
      if (silenceStart === null) silenceStart = sample.t;
    } else {
      if (silenceStart !== null && sample.t - silenceStart >= LONG_PAUSE_SECONDS) longPauses++;
      silenceStart = null;
    }
  }
  return { span: last - first, longPauses };
}

export function teaserResult(
  transcript: string,
  language: SpeechLanguage,
  timeline: { span: number; longPauses: number },
  recordedSeconds: number,
): TeaserResult {
  // Pace over the time they were actually talking; with no level readings
  // (an engine that cannot report one) over the whole take.
  const seconds = timeline.span >= 2 ? timeline.span : Math.max(recordedSeconds, 2);
  const stats = analyzeTranscript(transcript, language, seconds);
  const topFiller = stats.fillerTop[0]?.word ?? null;
  const tip: TeaserResult["tip"] =
    stats.fillerTotal >= 2
      ? "fillers"
      : stats.paceVerdict === "fast"
        ? "fast"
        : timeline.longPauses >= 2
          ? "pauses"
          : stats.paceVerdict === "slow"
            ? "slow"
            : stats.fillerTotal === 1
              ? "fillers"
              : "good";
  return {
    transcript,
    fillerRanges: fillerRanges(transcript, language),
    wordsPerMinute: stats.wordsPerMinute,
    pace: stats.paceVerdict,
    fillerTotal: stats.fillerTotal,
    topFiller,
    longPauses: timeline.longPauses,
    tip,
  };
}

const STORAGE_KEY = "eloq-voice-teaser";

/** The result stays on this phone: shown again if they come back to this
 *  step, and on the paywall's first card instead of an example. */
export function saveTeaserResult(result: TeaserResult): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
  } catch {
    // Storage unavailable: nothing else depends on it.
  }
}

export function getTeaserResult(): TeaserResult | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as TeaserResult;
    return typeof value?.transcript === "string" && Array.isArray(value.fillerRanges) ? value : null;
  } catch {
    return null;
  }
}
