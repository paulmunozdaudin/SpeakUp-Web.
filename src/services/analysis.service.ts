"use client";

/**
 * Client-side entry point for running an analysis:
 * sends the real transcript to our API, then persists the session.
 */

import { aiHeaders } from "@/lib/ai-access";
import type {
  AnalysisMode,
  AnalysisResult,
  ChallengeInfo,
  PracticeMode,
  PracticeSession,
  SpeechLanguage,
} from "@/types";
import { DICTIONARIES, getLocale } from "@/lib/i18n";
import { isNativeApp } from "@/lib/native";
import type { CapturedFrame } from "@/utils/video-frames";
import type { PauseEvent } from "@/hooks/use-speech-recorder";
import type { StopPiece } from "@/lib/reading-stops";
import {
  checkFreeQuota,
  createSession,
} from "./sessions.service";

export interface AnalyzeInput {
  transcript: string;
  title: string;
  topic: string;
  mode: PracticeMode;
  language: SpeechLanguage;
  durationSeconds: number;
  targetDurationMinutes: number;
  /** Bac de Français only: the text/reference being examined on. */
  textContext?: string;
  analysisMode: AnalysisMode;
  /** Sampled frames from RecorderPanel — only when analysisMode is "video". */
  frames?: CapturedFrame[];
  /** Long mid-speech silences measured live from the mic — real audio
   *  signal, never derived from the transcript. */
  pauses?: PauseEvent[];
  /** "Look at me" challenges: eye contact measured on the device. */
  eyeContact?: { percent: number; lookAways: number };
  /** Challenges only — saved with the analysis; only its type is sent to
   *  the API (to pick the challenge's rubric). */
  challenge?: ChallengeInfo;
  /** "reading" challenges only: the text that had to be read aloud. */
  sourceText?: string;
  /** The audio transcribed piece by piece between its silences; absent when
   *  they couldn't be measured. */
  stopPieces?: StopPiece[];
}

/** Who gets the new result of the challenges: practices made in the apps.
 *  The one place to change it (`return true` for the website too). */
export function wantsReport(): boolean {
  // SOLO RAMA DE PRUEBA: también en las webs de prueba de Vercel, para verlo
  // en Safari. No fusionar con main.
  return isNativeApp() || (typeof window !== "undefined" && window.location.hostname.endsWith(".vercel.app"));
}

/** Its message is for the screen; its reason, the server's own, for the log. */
class AnalysisError extends Error {
  readonly reason: string;
  constructor(message: string, reason: string) {
    super(message);
    this.reason = reason;
  }
}

/** What to log of a failed analysis. */
export function analysisFailure(e: unknown): string {
  if (e instanceof AnalysisError) return e.reason;
  return e instanceof Error ? e.message : String(e);
}

export async function analyzeAndSave(
  input: AnalyzeInput,
): Promise<PracticeSession> {
  // Checked before spending an OpenAI call — a free-plan user over quota
  // would otherwise pay for (and immediately lose) a full AI analysis
  // before createSession() rejects the insert.
  await checkFreeQuota();

  const { challenge, ...request } = input;
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await aiHeaders()) },
    body: JSON.stringify({ ...request, challengeType: challenge?.type, report: challenge ? wantsReport() : undefined }),
  });

  if (!response.ok) {
    // What the server says is in English: it goes to the log, not to the
    // screen. 422 is a take that was too short.
    const body = await response.json().catch(() => null);
    const reason = typeof body?.error === "string" ? body.error : "Analysis failed. Please try again.";
    const d = DICTIONARIES[getLocale()];
    throw new AnalysisError(response.status === 422 ? d.practice.tooShort : d.auth.genericError, `${response.status} ${reason}`);
  }

  const analysis = (await response.json()) as AnalysisResult;
  if (challenge) analysis.challenge = challenge;

  return createSession({
    topic: input.title,
    mode: input.mode,
    durationSeconds: Math.round(input.durationSeconds),
    analysis,
  });
}
