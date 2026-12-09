import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 20;

const LANGUAGE_NAME = { es: "Spanish", en: "English", fr: "French (use 'tu')" } as const;
type Language = keyof typeof LANGUAGE_NAME;

/**
 * POST /api/persuasion
 * Body: { language, topic, transcript, seconds }
 * For the "Look at me" investor: how convinced she is by what has been
 * said so far (0–100), and a short reaction in her voice. Live and rough
 * by design — the take's real score comes from the full analysis.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { language?: string; topic?: string; transcript?: string; seconds?: number }
    | null;
  const language = body?.language as Language;
  const transcript = typeof body?.transcript === "string" ? body.transcript.trim().slice(0, 4000) : "";
  const topic = typeof body?.topic === "string" ? body.topic.slice(0, 300) : "";
  if (!LANGUAGE_NAME[language] || !transcript) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Not configured." }, { status: 503 });

  const system = `You are a demanding angel investor listening to a one-minute pitch, live. Judge only what has been said so far.
How convinced are you, 0-100? Low for vague claims, rambling, no clear problem or value, no evidence; high only for a clear problem, a concrete solution, why it wins, some proof (numbers, examples, traction) and a confident ask. Early in the pitch, 20-50 is normal; above 85 must be earned. If what was said is off-topic or empty, stay low.
Also give a short reaction you would say out loud right now (max 9 words), in ${LANGUAGE_NAME[language]}: a pointed follow-up question when something's missing, or a brief sign of interest when it's good. Respond ONLY with JSON: {"score": number, "reaction": string}`;
  const user = `PITCH TOPIC: ${topic}
SECONDS INTO THE PITCH: ${Math.round(Number(body?.seconds) || 0)}
WHAT THEY'VE SAID SO FAR (speech-to-text):
"""
${transcript}
"""`;

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        temperature: 0.3,
        max_tokens: 80,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      console.error("[persuasion] OpenAI responded", response.status);
      return NextResponse.json({ error: "Failed." }, { status: 502 });
    }
    const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}") as { score?: unknown; reaction?: unknown };
    const score = typeof parsed.score === "number" ? Math.max(0, Math.min(100, Math.round(parsed.score))) : null;
    const reaction = typeof parsed.reaction === "string" ? parsed.reaction.slice(0, 90) : "";
    if (score === null) return NextResponse.json({ error: "Failed." }, { status: 502 });
    return NextResponse.json({ score, reaction });
  } catch (err) {
    console.error("[persuasion] failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Failed." }, { status: 502 });
  }
}
