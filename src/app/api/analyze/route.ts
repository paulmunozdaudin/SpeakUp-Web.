import { NextResponse } from "next/server";
import { checkAiAccess } from "@/services/billing/entitlement";
import type { AnalysisMode, ChallengeType, PracticeMode, SpeechLanguage } from "@/types";
import { CHALLENGE_TYPES, PRACTICE_MODES } from "@/types";
import { getAnalysisProvider } from "@/services/ai";
import { HeuristicAnalysisProvider } from "@/services/ai/heuristic-provider";
import type { AnalysisFrame } from "@/services/ai/provider";
import { evaluateBacFrancaisOral } from "@/services/ai/bac-francais-evaluator";
import { evaluateChallenge } from "@/services/ai/challenge-evaluator";
import type { StopPiece } from "@/lib/reading-stops";

export const runtime = "nodejs";
export const maxDuration = 60; // the LLM call can take a while

/** Must stay >= the client's own MAX_FRAMES (src/utils/video-frames.ts) —
 *  this bounds the request body against an abusive/buggy client sending
 *  more than that, not against a legitimate capture. */
const MAX_FRAMES = 14;

interface PauseEventInput {
  timestampSeconds: number;
  durationSeconds: number;
}

interface AnalyzeBody {
  transcript: string;
  title: string;
  topic: string;
  mode: PracticeMode;
  language: SpeechLanguage;
  durationSeconds: number;
  targetDurationMinutes: number;
  /** The text/reference a Bac de Français oral is being examined on —
   *  triggers the dedicated literary-analysis evaluation on top of the
   *  generic one. Unused for every other mode. */
  textContext?: string;
  analysisMode: AnalysisMode;
  frames?: AnalysisFrame[];
  /** Long mid-speech silences, timestamped client-side from the real mic
   *  signal (see use-speech-recorder's audio monitor) — not AI-derived. */
  pauses?: PauseEventInput[];
  /** "eyeContact" challenge only: measured on the device. */
  eyeContact?: { percent: number; lookAways: number };
  /** mode "challenge" only: which challenge, so it's judged on its own
   *  rubric instead of as a presentation. */
  challengeType?: ChallengeType;
  /** "reading" challenges only: the text that had to be read aloud. */
  sourceText?: string;
  /** "reading" and the talks: the take transcribed piece by piece between
   *  its silences. */
  stopPieces?: StopPiece[];
  /** Challenges: the client can show the new result (challengeEval.report). */
  report?: boolean;
}

const MAX_SOURCE_TEXT_CHARS = 4000;
/** Keep in sync with MAX_PIECES in services/transcription.service. */
const MAX_STOP_PIECES = 150;

function isValidStopPiece(value: unknown): value is StopPiece {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.text === "string" &&
    p.text.length <= MAX_SOURCE_TEXT_CHARS &&
    (p.afterBreak === undefined || typeof p.afterBreak === "boolean") &&
    (p.silence === undefined || (typeof p.silence === "number" && p.silence >= 0))
  );
}

/** Bounds the request body against an abusive/buggy client; a real
 *  presentation only produces a handful of these. */
const MAX_PAUSE_EVENTS = 60;

function isValidFrame(value: unknown): value is AnalysisFrame {
  if (!value || typeof value !== "object") return false;
  const f = value as Record<string, unknown>;
  return (
    typeof f.timestampSeconds === "number" &&
    typeof f.dataUrl === "string" &&
    f.dataUrl.startsWith("data:image/")
  );
}

function isValidPauseEvent(value: unknown): value is PauseEventInput {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.timestampSeconds === "number" &&
    p.timestampSeconds >= 0 &&
    typeof p.durationSeconds === "number" &&
    p.durationSeconds > 0
  );
}

function isValidBody(body: unknown): body is AnalyzeBody {
  if (!body || typeof body !== "object") return false;
  const b = body as Record<string, unknown>;
  return (
    typeof b.transcript === "string" &&
    b.transcript.trim().length > 0 &&
    typeof b.title === "string" &&
    typeof b.topic === "string" &&
    typeof b.mode === "string" &&
    PRACTICE_MODES.includes(b.mode as PracticeMode) &&
    (b.language === "es" || b.language === "en" || b.language === "fr") &&
    typeof b.durationSeconds === "number" &&
    typeof b.targetDurationMinutes === "number" &&
    (b.textContext === undefined || typeof b.textContext === "string") &&
    (b.analysisMode === "voice" || b.analysisMode === "video") &&
    (b.frames === undefined ||
      (Array.isArray(b.frames) &&
        b.frames.length <= MAX_FRAMES &&
        b.frames.every(isValidFrame))) &&
    (b.challengeType === undefined ||
      CHALLENGE_TYPES.includes(b.challengeType as ChallengeType)) &&
    (b.sourceText === undefined ||
      (typeof b.sourceText === "string" && b.sourceText.length <= MAX_SOURCE_TEXT_CHARS)) &&
    (b.stopPieces === undefined ||
      (Array.isArray(b.stopPieces) &&
        b.stopPieces.length <= MAX_STOP_PIECES &&
        b.stopPieces.every(isValidStopPiece))) &&
    (b.report === undefined || typeof b.report === "boolean") &&
    (b.eyeContact === undefined ||
      (typeof b.eyeContact === "object" &&
        b.eyeContact !== null &&
        typeof (b.eyeContact as Record<string, unknown>).percent === "number" &&
        typeof (b.eyeContact as Record<string, unknown>).lookAways === "number" &&
        (b.eyeContact as { percent: number }).percent >= 0 &&
        (b.eyeContact as { percent: number }).percent <= 100)) &&
    (b.pauses === undefined ||
      (Array.isArray(b.pauses) &&
        b.pauses.length <= MAX_PAUSE_EVENTS &&
        b.pauses.every(isValidPauseEvent)))
  );
}

/**
 * POST /api/analyze
 * Body: JSON { transcript, title, topic, mode, language, durationSeconds,
 * targetDurationMinutes }. The transcript comes from the browser's live
 * speech-to-text — this endpoint never touches raw audio.
 * Returns: AnalysisResult (JSON).
 *
 * Runs server-side so the OpenAI key never reaches the browser.
 */
export async function POST(request: Request) {
  // In the apps, the voice analysis is for Premium only (the website is left as it is).
  const denied = await checkAiAccess(request);
  if (denied) return denied;
  try {
    const body: unknown = await request.json();

    if (!isValidBody(body)) {
      return NextResponse.json(
        {
          error:
            "Invalid request: transcript, title, topic, mode, language, durationSeconds and targetDurationMinutes are required.",
        },
        { status: 400 },
      );
    }

    if (body.durationSeconds < 30) {
      return NextResponse.json(
        {
          error: "The recording was too short to analyze. Speak for at least 30 seconds.",
        },
        { status: 422 },
      );
    }

    // A 1-minute challenge is judged by its own rubric (evaluateChallenge),
    // which sets the score and every piece of feedback the speaker sees.
    // The general report under it only feeds the record and the progress
    // averages, so it is computed from the transcript itself, instantly,
    // instead of waiting ~10 s for a model to write a report nobody reads.
    const provider =
      body.mode === "challenge" && body.challengeType ? new HeuristicAnalysisProvider() : getAnalysisProvider();
    // How long each part takes, reported in a Server-Timing header so the
    // wait for a result can be measured from the browser.
    const started = Date.now();
    const timings: string[] = [];
    const timed = <T,>(name: string, promise: Promise<T>) =>
      promise.finally(() => timings.push(`${name};dur=${Date.now() - started}`));
    const genericAnalysis = timed("generic", provider.analyze(body));
    // Challenges get their own rubric, judged concurrently with the generic
    // analysis (which still provides transcript stats for the record).
    const challengeEvaluation =
      body.mode === "challenge" && body.challengeType
        ? timed("challenge", evaluateChallenge({
            type: body.challengeType,
            transcript: body.transcript,
            language: body.language,
            durationSeconds: body.durationSeconds,
            prompt: body.title,
            sourceText: body.sourceText,
            stopPieces: body.stopPieces,
            blanks: body.pauses?.length,
            pauses: body.pauses,
            report: body.report,
            eyeContact:
              body.challengeType === "eyeContact" && body.eyeContact
                ? { percent: Math.round(body.eyeContact.percent), lookAways: Math.max(0, Math.round(body.eyeContact.lookAways)) }
                : undefined,
            generic: genericAnalysis,
          }))
        : null;
    const analysis = await genericAnalysis;
    if (challengeEvaluation) {
      const { evaluation, summary } = await challengeEvaluation;
      analysis.challengeEval = evaluation;
      analysis.overallScore = evaluation.score;
      analysis.summary = summary;
      // The same count everywhere: Progress reads it from here.
      const fillers = evaluation.report?.fillers;
      if (fillers) {
        analysis.fillerWords = {
          total: fillers.total,
          perMinute: evaluation.stats.fillerPerMinute,
          top: fillers.byWord.slice(0, 5),
        };
      }
      if (body.sourceText) analysis.sourceText = body.sourceText;
    }

    // Deterministic pass-through, not an AI judgment — the browser already
    // measured these from the real mic signal (use-speech-recorder's audio
    // monitor). Omitted entirely (not a zeroed-out object) when the client
    // couldn't measure it, same "never fabricate" rule as `video`.
    if (body.pauses !== undefined) {
      analysis.pauses = {
        count: body.pauses.length,
        longestSeconds:
          body.pauses.length > 0
            ? Math.max(...body.pauses.map((p) => p.durationSeconds))
            : 0,
        totalSeconds:
          Math.round(body.pauses.reduce((sum, p) => sum + p.durationSeconds, 0) * 10) / 10,
        events: body.pauses,
      };
    }

    if (body.mode === "bac-francais-oral" && body.textContext?.trim()) {
      analysis.sourceText = body.textContext.trim();
      analysis.bacFrancais = await evaluateBacFrancaisOral({
        textContext: body.textContext.trim(),
        transcript: body.transcript,
        language: body.language,
        durationSeconds: body.durationSeconds,
        targetDurationMinutes: body.targetDurationMinutes,
      });
    }

    return NextResponse.json(analysis, { headers: { "Server-Timing": timings.join(", ") } });
  } catch (error) {
    console.error("[api/analyze] analysis failed:", error);
    return NextResponse.json(
      { error: "Analysis failed. Please try again." },
      { status: 500 },
    );
  }
}
