"use client";

import { aiHeaders } from "@/lib/ai-access";
import type { SpeechLanguage } from "@/types";
import { encodeWav, PCM_RATE, type AudioSegment } from "@/lib/pcm-capture";
import { splitAtSilences, type StopPiece } from "@/lib/reading-stops";
import { reportClientError } from "@/utils/report-error";

/** Keep in sync with MAX_AUDIO_BYTES in /api/transcribe. */
const MAX_UPLOAD_BYTES = 4_400_000;
/** Segments transcribed at the same time. */
const CONCURRENCY = 3;
/** The same for the short pieces between silences (see transcribePieces). */
const PIECE_CONCURRENCY = 5;
/** Keep in sync with MAX_STOP_PIECES in /api/analyze. */
const MAX_PIECES = 150;

async function transcribeOne(
  segment: AudioSegment,
  language: SpeechLanguage,
  signal?: AbortSignal,
): Promise<string | null> {
  const { blob, speechSeconds, seconds } = segment;
  if (blob.size === 0) return null;
  if (blob.size > MAX_UPLOAD_BYTES) {
    reportClientError("transcription", `too large: ${blob.size} bytes (${blob.type})`);
    return null;
  }
  // One retry: a dropped connection on one segment shouldn't lose a take.
  for (let tryNumber = 0; tryNumber < 2 && !signal?.aborted; tryNumber++) {
    try {
      const response = await fetch(`/api/transcribe?lang=${language}`, {
        method: "POST",
        headers: {
          "Content-Type": blob.type || "audio/webm",
          "x-speech-seconds": String(speechSeconds),
          ...(await aiHeaders()),
        },
        body: blob,
        signal,
      });
      const body = (await response.json().catch(() => null)) as
        | { transcript?: string; attempts?: unknown }
        | null;
      if (response.ok && typeof body?.transcript === "string") return body.transcript.trim();
      reportClientError(
        "transcription",
        `${response.status} ${blob.type} ${blob.size}B ${seconds}s ${JSON.stringify(body?.attempts ?? null)}`,
      );
      if (response.status === 400 || response.status === 413) return null;
    } catch (e) {
      // Given up on purpose: nothing to report.
      if (!signal?.aborted) reportClientError("transcription", e instanceof Error ? e.message : String(e));
    }
  }
  return null;
}

/** Transcribes each segment, a few at a time; null where one failed. */
async function transcribeAll(
  segments: AudioSegment[],
  language: SpeechLanguage,
  concurrency: number,
  signal?: AbortSignal,
): Promise<(string | null)[]> {
  const results: (string | null)[] = new Array(segments.length).fill(null);
  let next = 0;
  async function worker() {
    while (next < segments.length) {
      const index = next++;
      results[index] = await transcribeOne(segments[index], language, signal);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, segments.length) }, worker));
  return results;
}

/**
 * Surprise reading: cuts our own WAV recording at its silences and
 * transcribes each piece, to know between which words the reader stopped.
 * Null when it can't be measured: not our WAV (backup recorder), noise, or
 * a piece that failed or that `signal` gave up on. Never throws.
 * With `pauseSeconds`, for the talks: only cut at silences that long, and
 * each piece says how long the one before it was.
 */
export async function transcribePieces(
  segments: AudioSegment[],
  language: SpeechLanguage,
  signal?: AbortSignal,
  pauseSeconds?: number,
): Promise<StopPiece[] | null> {
  try {
    if (segments.length === 0 || segments.some((s) => s.blob.type !== "audio/wav")) return null;
    // Back to one run of samples (encodeWav writes a 44-byte header).
    const parts = await Promise.all(segments.map(async (s) => new Int16Array(await s.blob.arrayBuffer(), 44)));
    const samples = new Int16Array(parts.reduce((sum, part) => sum + part.length, 0));
    const breaks: number[] = [];
    let offset = 0;
    parts.forEach((part, i) => {
      samples.set(part, offset);
      for (const at of segments[i].breaks ?? []) breaks.push(offset + Math.round(at * PCM_RATE));
      offset += part.length;
    });
    const pieces = splitAtSilences(samples, PCM_RATE, breaks, pauseSeconds);
    if (!pieces || pieces.length === 0 || pieces.length > MAX_PIECES) return null;
    const texts = await transcribeAll(
      pieces.map(({ from, to, speechSeconds }) => ({
        blob: encodeWav(samples.slice(from, to)),
        seconds: Math.round(((to - from) / PCM_RATE) * 10) / 10,
        speechSeconds,
      })),
      language,
      PIECE_CONCURRENCY,
      signal,
    );
    if (texts.includes(null)) return null;
    return pieces.map(({ afterBreak, silence }, i) => ({
      text: texts[i] as string,
      ...(afterBreak ? { afterBreak } : {}),
      ...(pauseSeconds ? { silence } : {}),
    }));
  } catch (e) {
    reportClientError("transcription", e instanceof Error ? e.message : String(e));
    return null;
  }
}

/**
 * Transcribes the recorded audio server-side (/api/transcribe), segment by
 * segment, and joins the pieces in order. Returns null — never throws —
 * when nothing could be transcribed, so callers fall back to the browser's
 * live transcript instead of failing the session.
 */
export async function transcribeRecording(
  segments: AudioSegment[],
  language: SpeechLanguage,
): Promise<string | null> {
  if (segments.length === 0) return null;
  const results = await transcribeAll(segments, language, CONCURRENCY);
  const failed = results.filter((text) => text === null).length;
  if (failed === segments.length) return null;
  if (failed) reportClientError("transcription", `${failed}/${segments.length} segments failed`);
  return results
    .filter((text): text is string => Boolean(text))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}
