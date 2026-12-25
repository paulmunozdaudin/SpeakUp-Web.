import { logEvent, setUserProperty } from "@/lib/analytics";
import { diagnose, type FormAnswers } from "@/lib/onboarding";

/** Which first questions these are, so that they never mix in Analytics with
 *  the ones before version 1.2. Change it when the screens change a lot. */
export const FORM = "v2";

/** What each screen asks. The name is never here: it is not measured. */
const QUESTIONS: Record<string, keyof FormAnswers> = {
  heard_from: "heardFrom",
  brakes: "brakes",
  where: "goals",
  fear: "fear",
  gaze: "gaze",
  express: "express",
  vocabulary: "vocabulary",
  interrupted: "interrupted",
  filler_words: "fillerWords",
  age: "age",
  gender: "gender",
  rhythm: "rhythm",
  hour: "hour",
};

/** Said in the privacy policy: these are never sent. */
const NEVER = ["under_18", "prefer_not"];

/** The answers of a screen, the first time they go on from it: one event for
 *  each option marked. */
export function logAnswers(step: string, answers: FormAnswers): void {
  const key = QUESTIONS[step];
  if (!key) return;
  const value = answers[key];
  const given = Array.isArray(value) ? value : [value ?? "none"];
  for (const answer of given) {
    if (!NEVER.includes(String(answer))) logEvent("onboarding_answer", { question: step, answer: String(answer), form: FORM });
  }
}

/** The ones that go with everything they do later (who ends up paying). */
export function rememberAnswers(answers: FormAnswers): void {
  setUserProperty("main_brake", answers.brakes?.[0] ?? null);
  setUserProperty("speaker_profile", answers.fear ? diagnose(answers) : null);
  setUserProperty("rhythm", answers.rhythm ?? null);
}

export function timeRange(seconds: number): string {
  if (seconds < 120) return "0-2 min";
  if (seconds < 240) return "2-4 min";
  if (seconds < 360) return "4-6 min";
  return "6+ min";
}
