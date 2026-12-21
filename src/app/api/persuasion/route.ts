import { NextResponse } from "next/server";
import { checkAiAccess } from "@/services/billing/entitlement";

export const runtime = "nodejs";
export const maxDuration = 20;

const LANGUAGE_NAME = { es: "Spanish", en: "English", fr: "French (use 'tu')" } as const;
type Language = keyof typeof LANGUAGE_NAME;

/** Who is listening, and what convinces them (0–100). */
const JUDGES = {
  investor:
    "You are a demanding angel investor listening to a one-minute pitch, live. How convinced are you, 0-100? Low for vague claims, rambling, no clear problem or value, no evidence; high only for a clear problem, a concrete solution, why it wins, some proof (numbers, examples, traction) and a confident ask.",
  examiner:
    "You are a strict oral examiner listening to a student's one-minute answer, live. What mark does the answer deserve so far, 0-100 (where 50 is a bare pass)? Low for vague, inaccurate or disorganised answers, padding and repetition; high only for a clear thesis, accurate and specific content, a logical structure, examples or evidence and precise vocabulary.",
  recruiter:
    "You are an experienced recruiter in a job interview, listening to a candidate's one-minute answer, live. How likely are you to hire them on this answer so far, 0-100? Low for generic clichés, no examples, rambling or not answering the question; high only for a relevant answer with a concrete example (situation, what they did, the result), self-awareness and genuine motivation.",
} as const;

const REACTIONS = {
  investor: "a pointed follow-up question when something's missing, or a brief sign of interest when it's good.",
  examiner: "a dry examiner's remark or a precise question about what is missing or inaccurate.",
  recruiter: "a natural follow-up interview question about what they just said (ask for a concrete example, the result, or why), or a brief acknowledgement when it's good.",
} as const;

/**
 * POST /api/persuasion
 * Body: { language, topic, transcript, seconds, character }
 * For the "Look at me" investor, examiner and recruiter: how convinced
 * they are by what has been said so far (0–100), and a short reaction. Live and rough
 * by design — the take's real score comes from the full analysis.
 */
export async function POST(request: Request) {
  // In the apps, the voice analysis is for Premium only (the website is left as it is).
  const denied = await checkAiAccess(request, "analyze");
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as
    | { language?: string; topic?: string; transcript?: string; seconds?: number; character?: string }
    | null;
  const language = body?.language as Language;
  const transcript = typeof body?.transcript === "string" ? body.transcript.trim().slice(0, 4000) : "";
  const topic = typeof body?.topic === "string" ? body.topic.slice(0, 300) : "";
  if (!LANGUAGE_NAME[language] || !transcript) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Not configured." }, { status: 503 });

  const character = body?.character === "examiner" || body?.character === "recruiter" ? body.character : "investor";
  const system = `${JUDGES[character]}
Judge the quality of what has been said so far, not how much: a short but strong, concrete start can already be 60-75, a weak or vague one stays at 10-35, and above 85 must be earned. If what was said is off-topic or empty, stay low.
Also give a short reaction you would say out loud right now (max 9 words), in ${LANGUAGE_NAME[language]}: ${REACTIONS[character]} Respond ONLY with JSON: {"score": number, "reaction": string}`;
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
