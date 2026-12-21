"use client";

import { aiHeaders } from "@/lib/ai-access";
import type { SpeechLanguage } from "@/types";
import type { AudioSegment } from "@/lib/pcm-capture";
import { reportClientError } from "@/utils/report-error";

/** Keep in sync with MAX_AUDIO_BYTES in /api/transcribe. */
const MAX_UPLOAD_BYTES = 4_400_000;
/** Segments transcribed at the same time. */
const CONCURRENCY = 3;

async function transcribeOne(segment: AudioSegment, language: SpeechLanguage, purpose?: "teaser"): Promise<string | null> {
  const { blob, speechSeconds, seconds } = segment;
  if (blob.size === 0) return null;
  if (blob.size > MAX_UPLOAD_BYTES) {
    reportClientError("transcription", `too large: ${blob.size} bytes (${blob.type})`);
    return null;
  }
  // One retry: a dropped connection on one segment shouldn't lose a take.
  for (let tryNumber = 0; tryNumber < 2; tryNumber++) {
    try {
      const response = await fetch(`/api/transcribe?lang=${language}`, {
        method: "POST",
        headers: {
          "Content-Type": blob.type || "audio/webm",
          "x-speech-seconds": String(speechSeconds),
          ...(await aiHeaders(purpose)),
        },
        body: blob,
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
      reportClientError("transcription", e instanceof Error ? e.message : String(e));
    }
  }
  return null;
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
  /** "teaser": the 10-second recording of the app's first questions, the
   *  only transcription the apps give without Premium. */
  purpose?: "teaser",
): Promise<string | null> {
  if (segments.length === 0) return null;
  const results: (string | null)[] = new Array(segments.length).fill(null);
  let next = 0;
  async function worker() {
    while (next < segments.length) {
      const index = next++;
      results[index] = await transcribeOne(segments[index], language, purpose);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, segments.length) }, worker));
  const failed = results.filter((text) => text === null).length;
  if (failed === segments.length) return null;
  if (failed) reportClientError("transcription", `${failed}/${segments.length} segments failed`);
  return results
    .filter((text): text is string => Boolean(text))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}
