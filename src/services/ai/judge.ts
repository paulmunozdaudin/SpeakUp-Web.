/** Tried in order: the fuller model, then the smaller one. */
const JUDGE_MODELS = ["gpt-4o", "gpt-4o-mini"] as const;

/** Asks the model for a JSON answer. Null when it can't be had; what it
 *  says is for the caller to check. */
export async function askJudge(system: string, user: string, timeoutMs = 40_000): Promise<unknown> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  try {
    // The fuller model judges far more consistently; the smaller one only
    // if this API project can't use it.
    let response: Response | null = null;
    for (const model of JUDGE_MODELS) {
      response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          response_format: { type: "json_object" },
          temperature: 0.2,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (response.ok || ![400, 403, 404].includes(response.status)) break;
      console.error("[challenge-evaluator]", model, "unavailable:", response.status);
    }
    if (!response || !response.ok) {
      console.error("[challenge-evaluator] OpenAI responded", response?.status);
      return null;
    }
    const payload = await response.json();
    const raw = payload?.choices?.[0]?.message?.content;
    return typeof raw === "string" ? (JSON.parse(raw) as unknown) : null;
  } catch (error) {
    console.error("[challenge-evaluator] OpenAI call failed:", error);
    return null;
  }
}
