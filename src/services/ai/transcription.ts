/**
 * Server-side speech-to-text via OpenAI. Shared by /api/transcribe and its
 * founder-only self-test, so both exercise exactly the same code path.
 */

/** Tried in order — if a model is unavailable to this API key/project
 *  (404/403, e.g. a project-level model allowlist), the next one is used. */
export const TRANSCRIPTION_MODELS = ["gpt-4o-mini-transcribe", "whisper-1"] as const;

export interface TranscriptionAttempt {
  model: string;
  status: number;
  /** OpenAI's error code/message, truncated — never the API key. */
  error?: string;
}

export class TranscriptionError extends Error {
  constructor(
    message: string,
    readonly attempts: TranscriptionAttempt[],
  ) {
    super(message);
  }
}

/** OpenAI infers the container from the file extension, not the MIME type,
 *  so the name has to match what the browser actually recorded. */
export function extensionForMime(mime: string): string {
  const type = mime.toLowerCase();
  if (type.includes("mp4") || type.includes("m4a") || type.includes("aac")) return "mp4";
  if (type.includes("ogg")) return "ogg";
  if (type.includes("wav")) return "wav";
  if (type.includes("mpeg") || type.includes("mp3")) return "mp3";
  return "webm";
}

/** A short example of the speech we want written down, in the speaker's
 *  language: hesitations and filler words included. Recognisers tidy them
 *  away by default, and counting them is half of what Eloq does. (Prompts
 *  have to be in the audio's language.) */
const VERBATIM_PROMPT: Record<string, string> = {
  es: "Eh, bueno... pues, o sea, este, mmm, a ver. Vale, entonces, ¿sabes?",
  en: "Um, so... uh, like, you know, I mean, hmm. Okay, well, right?",
  fr: "Euh, bon... ben, du coup, en fait, hmm, voilà. Donc, tu vois ?",
};

/** What Whisper writes when it hears silence or noise — never something a
 *  speaker said in a one-minute practice. */
const HALLUCINATIONS = [
  /subt[ií]tulos? (realizados|por|hechos)[^!?]*?amara\.org\.?/gi,
  /subt[ií]tulos? (realizados|por|hechos)[^.!?]*[.!?]?/gi,
  /(la comunidad de )?amara\.org\.?/gi,
  /gracias por ver(lo| el v[ií]deo)?[.!]?/gi,
  /¡?suscr[ií]bete( al canal)?!?/gi,
  /thanks? (you )?for watching[.!]?/gi,
  /merci d'avoir regard[ée][.!]?/gi,
  /sous-titr(es|age)[^.!?]*[.!?]?/gi,
];

function cleanHallucinations(text: string): string {
  let out = text;
  for (const pattern of HALLUCINATIONS) out = out.replace(pattern, " ");
  return out.replace(/\s+/g, " ").trim();
}

function words(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Fewer words than this per second of speech means the transcript came
 *  back incomplete: even slow, careful speech runs above 1.5 words per
 *  second while someone is actually talking. */
const MIN_WORDS_PER_SPEECH_SECOND = 0.9;

async function attempt(
  apiKey: string,
  model: string,
  audio: Blob,
  filename: string,
  language: string,
): Promise<{ text: string } | TranscriptionAttempt> {
  const form = new FormData();
  form.append("file", audio, filename);
  form.append("model", model);
  form.append("language", language);
  form.append("response_format", "json");
  if (VERBATIM_PROMPT[language]) form.append("prompt", VERBATIM_PROMPT[language]);
  if (model === "whisper-1") form.append("temperature", "0");

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
    signal: AbortSignal.timeout(50_000),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    let detail = body.slice(0, 300);
    try {
      const parsed = JSON.parse(body) as { error?: { code?: string; message?: string } };
      detail = [parsed.error?.code, parsed.error?.message].filter(Boolean).join(": ").slice(0, 300);
    } catch {
      // Non-JSON body — keep the raw (truncated) text.
    }
    return { model, status: response.status, error: detail };
  }

  const payload = (await response.json()) as { text?: unknown };
  return { text: typeof payload.text === "string" ? payload.text : "" };
}

/**
 * Transcribes one recording (or one segment of it). `speechSeconds`, when
 * the client measured it, is how long someone was actually speaking: if
 * the first model's transcript is far too short for that, the next model
 * is tried too and the fuller transcript wins — so a recogniser that skips
 * part of the audio doesn't cost the user their practice.
 */
export async function transcribe(
  audio: Blob,
  mime: string,
  language: string,
  speechSeconds?: number,
): Promise<{ text: string; model: string; attempts: TranscriptionAttempt[] }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new TranscriptionError("OPENAI_API_KEY is not configured", []);
  }

  const filename = `recording.${extensionForMime(mime)}`;
  const attempts: TranscriptionAttempt[] = [];
  let best: { text: string; model: string } | null = null;
  for (const model of TRANSCRIPTION_MODELS) {
    try {
      const result = await attempt(apiKey, model, audio, filename, language);
      if ("text" in result) {
        const text = cleanHallucinations(result.text);
        if (!best || words(text) > words(best.text)) best = { text, model };
        const enough =
          !speechSeconds || speechSeconds < 6 || words(best.text) >= speechSeconds * MIN_WORDS_PER_SPEECH_SECOND;
        if (enough) break;
        console.error(
          "[transcribe] short transcript, trying the next model",
          JSON.stringify({ model, words: words(text), speechSeconds }),
        );
        continue;
      }
      attempts.push(result);
      console.error("[transcribe] attempt failed", JSON.stringify(result));
      // A wrong key or a file too big fails the same way with every model.
      if ([401, 413].includes(result.status)) break;
    } catch (err) {
      const failed = {
        model,
        status: 0,
        error: err instanceof Error ? err.message.slice(0, 300) : "request failed",
      };
      attempts.push(failed);
      console.error("[transcribe] attempt threw", JSON.stringify(failed));
    }
  }
  if (best) return { text: best.text, model: best.model, attempts };
  throw new TranscriptionError("Transcription failed", attempts);
}
