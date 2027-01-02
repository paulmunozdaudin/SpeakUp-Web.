import type {
  AnalysisResult,
  ChallengeDimension,
  ChallengeEvaluation,
  ChallengeType,
  MetricKey,
  ReportItem,
  SpeechLanguage,
} from "@/types";
import { CHALLENGE_DIMENSIONS } from "@/types";
import {
  analyzeTranscript,
  countFiller,
  FILLERS,
  realismCap,
  SCORE_SCALE,
  strictAverage,
} from "@/services/analysis/engine";
import { judgeStops, matchTokens, stopsCap, type ReadingStops, type StopPiece } from "@/lib/reading-stops";
import { fillersReport, lineText, readingReport, stuckSilences } from "@/lib/challenge-report";
import { pausesInText, stoppedAtAll } from "@/lib/spoken-pauses";
import { talkReport } from "@/lib/talk-report";
import { judgeFillers } from "./fillers-judge";
import { HeuristicAnalysisProvider } from "./heuristic-provider";
import { askJudge } from "./judge";
import { isInLanguage } from "./own-language";
import { judgeTalk, TALK_PLANS, type TalkType } from "./talk-judge";
import { en, es, fr } from "@/lib/i18n/translations";

const DICTS = { en, es, fr };

const SUMMARY: Record<
  SpeechLanguage,
  (score: number, challenge: string, best: string, worst: string | null) => string
> = {
  es: (score, challenge, best, worst) =>
    `${score}/100 en «${challenge}». Tu punto más fuerte: ${best.toLowerCase()}.${worst ? ` Donde más puedes mejorar: ${worst.toLowerCase()}.` : ""}`,
  en: (score, challenge, best, worst) =>
    `${score}/100 on "${challenge}". Your strongest point: ${best.toLowerCase()}.${worst ? ` Where you can improve most: ${worst.toLowerCase()}.` : ""}`,
  fr: (score, challenge, best, worst) =>
    `${score}/100 sur « ${challenge} ». Ton point fort : ${best.toLowerCase()}.${worst ? ` Là où tu peux le plus progresser : ${worst.toLowerCase()}.` : ""}`,
};

/**
 * Challenge-specific evaluation. A 1-minute challenge isn't a presentation:
 * a surprise reading is judged on accuracy and delivery (the words aren't
 * the speaker's, so "your introduction is weak" would be nonsense), a
 * zero-fillers challenge lives or dies on the filler count, a story on its
 * hook and ending. Measurable dimensions (reading accuracy, reading pace,
 * fillers, blanks) are computed here and never left to the model; the
 * rest are judged by the LLM against a rubric written for that challenge.
 */

interface EvaluateInput {
  type: ChallengeType;
  transcript: string;
  language: SpeechLanguage;
  durationSeconds: number;
  /** The surprise topic (or the reading text's title). */
  prompt: string;
  /** "reading" only: the text that had to be read aloud. */
  sourceText?: string;
  /** The take transcribed between its silences; undefined when it couldn't
   *  be measured. */
  stopPieces?: StopPiece[];
  /** Long blanks measured from the mic; undefined when not measured. */
  blanks?: number;
  /** Those same blanks, one by one. */
  pauses?: { timestampSeconds: number; durationSeconds: number }[];
  /** Asks for the new result, in the challenges that have it. */
  report?: boolean;
  /** "eyeContact" only: measured on the device from the front camera. */
  eyeContact?: { percent: number; lookAways: number };
  /** The generic analysis (running concurrently), only awaited as a
   *  fallback if the LLM call fails. */
  generic: Promise<AnalysisResult>;
}

const LANGUAGE_NAME: Record<SpeechLanguage, string> = {
  es: "Spanish",
  en: "English",
  fr: "French (use 'tu', informal)",
};

const RUBRIC: Record<ChallengeType, string> = {
  improvise:
    "IMPROVISATION: a 1-minute talk on a surprise topic the speaker saw seconds before. It is NOT a prepared presentation: don't expect a formal introduction. Judge onTopic (answers and stays on the topic), structure (a quick structure under pressure: one clear idea, an example, a closing line), fluency (flow, restarts, hesitations, fillers), vocabulary (precision and variety of words), confidence (assertive phrasing vs hedging and apologizing).",
  reading:
    "SURPRISE READING ALOUD: the speaker read a text they had never seen. The words are NOT theirs: NEVER comment on content, ideas, introduction, structure or conclusion. Judge delivery only: accuracy (MEASURED, given below), fluency (smooth reading without restarts, repeated or stumbled words — compare the transcript with the text), pace (MEASURED; a good reading-aloud pace is 130-170 words/min), pauses (MEASURED long blanks). The transcript comes from speech-to-text, so you cannot hear intonation or tone: never comment on them.",
  explain:
    "EXPLAIN IT SIMPLY: explaining a complex concept so a 12-year-old understands. Judge simplicity (plain words, no unexplained jargon, short sentences), analogy (uses a comparison or a concrete everyday example), correctness (the explanation is factually right — point out any error), clarity (logical order; would a 12-year-old get it?).",
  noFillers:
    "ZERO FILLERS: talking for 1 minute about a topic without filler words. The main goal is the filler count. Judge fillers (MEASURED, given below), blanks (MEASURED long silences), fluency (keeps talking smoothly, no restarts), content (says something coherent about the topic rather than empty talk).",
  eyeContact:
    "LOOK AT ME: a 1-minute talk to convince an avatar on a surprise topic while holding eye contact with it (looking the character in the eyes on screen; the phone's front camera measures where they look). Eye contact is MEASURED and given below: never guess it, only explain the measured number. Never tell the speaker to look at \"the camera\": say to look the character in the eyes. Judge onTopic (makes a case on the topic and stays on it), fluency (flow, restarts, hesitations, fillers), confidence (assertive, persuasive phrasing vs hedging). Write the eyeContact feedback from the measured share and look-aways only. The topic may name who was being convinced (an audience, an examiner, an investor, a recruiter) and the questions the recruiter asked mid-take: judge onTopic by whether the speaker made the case to that person and answered those questions.",
  story:
    "TELL A STORY: a short personal anecdote. Judge hook (does the first sentence grab attention?), narrative (clear sequence: situation, problem or tension, resolution), details (vivid, concrete details, dialogue, sensations), ending (a satisfying ending, punchline or lesson), fluency (flow, restarts, fillers).",
};

/** Dimensions computed from measurements — the model writes feedback for
 *  them but never sets their score. */
const MEASURED: Partial<Record<ChallengeType, ChallengeDimension[]>> = {
  reading: ["accuracy", "pace", "pauses"],
  noFillers: ["fillers", "blanks"],
  eyeContact: ["eyeContact"],
};

/** Overall score weights; dimensions not listed share the rest equally. */
const WEIGHTS: Partial<Record<ChallengeType, Partial<Record<ChallengeDimension, number>>>> = {
  reading: { accuracy: 0.35, fluency: 0.25, pace: 0.2, pauses: 0.2 },
  noFillers: { fillers: 0.5, blanks: 0.2, fluency: 0.15, content: 0.15 },
  eyeContact: { eyeContact: 0.4, onTopic: 0.2, fluency: 0.2, confidence: 0.2 },
};

/** Generic metric used as the fallback score/feedback per dimension. */
const FALLBACK_METRIC: Record<ChallengeDimension, MetricKey> = {
  // Never actually used: eye contact is only ever the measured value.
  eyeContact: "confidence",
  onTopic: "clarity",
  structure: "structure",
  fluency: "fluency",
  vocabulary: "precision",
  confidence: "confidence",
  accuracy: "precision",
  pace: "pace",
  pauses: "fluency",
  simplicity: "clarity",
  analogy: "persuasion",
  correctness: "precision",
  clarity: "clarity",
  fillers: "fillerUsage",
  blanks: "fluency",
  content: "clarity",
  hook: "openingStrength",
  narrative: "organization",
  details: "precision",
  ending: "closingQuality",
};

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/** The whole evaluation has to fit in the route's 60 seconds. */
const MAX_WAIT_MS = 52_000;
/** With less time than this left, asking again is useless. */
const MIN_JUDGE_MS = 6_000;

/** An off-topic take can't score above this, however fluent it was. */
const OFF_TOPIC_CAP = 30;

/** Word-level LCS between the text and what was read: which words of the
 *  source were read, and which spoken words weren't in the text. */
function alignReading(source: string, transcript: string) {
  const displayWords = source.split(/\s+/).filter(Boolean);
  const { spoken, used, tokens } = matchTokens(displayWords, [transcript]);
  const inserted = spoken.filter((_, j) => !used.has(j)).map(({ word }) => word);
  const counted = tokens.filter(({ isWord }) => isWord).length;
  const matched = tokens.filter(({ said }) => said).length;
  return {
    accuracy: counted === 0 ? 0 : clamp((matched / counted) * 100),
    words: displayWords.map((text, k) => ({ text, read: !!tokens[k].said || !tokens[k].isWord })),
    missed: displayWords.filter((_, k) => tokens[k].isWord && !tokens[k].said),
    inserted,
  };
}

function readingPaceScore(wpm: number): number {
  if (wpm >= 130 && wpm <= 170) return 100;
  const distance = wpm < 130 ? 130 - wpm : wpm - 170;
  return clamp(100 - distance * 1.5);
}

function blanksScore(blanks: number): number {
  return clamp(100 - blanks * 18);
}

/** Share of the take looking at the camera → score: 20 % or less is 0,
 *  90 % or more is 100. */
function eyeContactScore(percent: number): number {
  return clamp(((percent - 20) / 70) * 100);
}

/** Dimensions judged for this take: "eyeContact" only when it was
 *  actually measured (no camera, no eye-contact score — never a guess). */
function activeKeys(type: ChallengeType, eyeContact?: { percent: number }): readonly ChallengeDimension[] {
  const all = CHALLENGE_DIMENSIONS[type] as readonly ChallengeDimension[];
  return eyeContact ? all : all.filter((key) => key !== "eyeContact");
}

function fillersScore(perMinute: number): number {
  return clamp(100 - perMinute * 15);
}

const MEASURED_FEEDBACK: Record<
  SpeechLanguage,
  {
    accuracy: (pct: number, missed: string[]) => string;
    pace: (wpm: number) => string;
    blanks: (n: number | undefined) => string;
    fillers: (n: number, perMin: number, top: string) => string;
    eyeContact: (pct: number, lookAways: number) => string;
  }
> = {
  es: {
    accuracy: (pct, missed) =>
      missed.length === 0
        ? `Has leído el ${pct}% del texto, sin saltarte palabras.`
        : `Has leído el ${pct}% del texto. Palabras que no se han detectado: ${missed.slice(0, 6).map((w) => `«${w}»`).join(", ")}.`,
    pace: (wpm) =>
      `${wpm} palabras por minuto. Para leer en voz alta, lo ideal es entre 130 y 170: ${wpm < 130 ? "puedes ir algo más rápido" : wpm > 170 ? "frena un poco para que se entienda" : "estás en el rango ideal"}.`,
    blanks: (n) =>
      n === undefined
        ? "No se han podido medir los silencios en este navegador."
        : n === 0
          ? "Ningún bloqueo largo: has mantenido el ritmo de principio a fin."
          : `${n} silencio(s) de más de 2 segundos en mitad del reto.`,
    fillers: (n, perMin, top) =>
      n === 0
        ? "Cero muletillas. Reto cumplido."
        : `${n} muletilla(s) (${perMin}/min)${top ? `, sobre todo ${top}` : ""}. Cámbialas por un silencio breve.`,
    eyeContact: (pct, n) =>
      `Has mantenido la mirada el ${pct}% del tiempo${n > 0 ? ` y la has apartado ${n} ${n === 1 ? "vez" : "veces"}` : " sin apartarla ni una vez"}. ${pct >= 80 ? "Así se conecta con el público." : "Vuelve a mirarle a los ojos en cuanto termines cada idea."}`,
  },
  en: {
    accuracy: (pct, missed) =>
      missed.length === 0
        ? `You read ${pct}% of the text without skipping words.`
        : `You read ${pct}% of the text. Words that weren't detected: ${missed.slice(0, 6).map((w) => `"${w}"`).join(", ")}.`,
    pace: (wpm) =>
      `${wpm} words per minute. For reading aloud, 130–170 is ideal: ${wpm < 130 ? "you can go a bit faster" : wpm > 170 ? "slow down a little so it lands" : "you're right in the ideal range"}.`,
    blanks: (n) =>
      n === undefined
        ? "Silences couldn't be measured in this browser."
        : n === 0
          ? "No long blanks: you kept the flow from start to finish."
          : `${n} silence(s) longer than 2 seconds mid-challenge.`,
    fillers: (n, perMin, top) =>
      n === 0
        ? "Zero filler words. Challenge completed."
        : `${n} filler word(s) (${perMin}/min)${top ? `, mostly ${top}` : ""}. Replace them with a short pause.`,
    eyeContact: (pct, n) =>
      `You held eye contact ${pct}% of the time${n > 0 ? ` and looked away ${n} time${n === 1 ? "" : "s"}` : " without looking away once"}. ${pct >= 80 ? "That's how you connect with an audience." : "Look them back in the eyes as soon as you finish each idea."}`,
  },
  fr: {
    accuracy: (pct, missed) =>
      missed.length === 0
        ? `Tu as lu ${pct} % du texte, sans sauter de mots.`
        : `Tu as lu ${pct} % du texte. Mots non détectés : ${missed.slice(0, 6).map((w) => `« ${w} »`).join(", ")}.`,
    pace: (wpm) =>
      `${wpm} mots par minute. Pour lire à voix haute, l'idéal est entre 130 et 170 : ${wpm < 130 ? "tu peux aller un peu plus vite" : wpm > 170 ? "ralentis un peu pour qu'on te suive" : "tu es pile dans la bonne zone"}.`,
    blanks: (n) =>
      n === undefined
        ? "Les silences n'ont pas pu être mesurés sur ce navigateur."
        : n === 0
          ? "Aucun blanc : tu as gardé le rythme du début à la fin."
          : `${n} silence(s) de plus de 2 secondes en plein défi.`,
    fillers: (n, perMin, top) =>
      n === 0
        ? "Zéro tic de langage. Défi réussi."
        : `${n} tic(s) de langage (${perMin}/min)${top ? `, surtout ${top}` : ""}. Remplace-les par un court silence.`,
    eyeContact: (pct, n) =>
      `Tu as gardé le contact visuel ${pct} % du temps${n > 0 ? ` et détourné les yeux ${n} fois` : " sans jamais détourner les yeux"}. ${pct >= 80 ? "C'est comme ça qu'on capte un public." : "Regarde-le de nouveau dans les yeux dès que tu finis une idée."}`,
  },
};

const FALLBACK_TIP: Record<SpeechLanguage, Record<ChallengeType, string>> = {
  es: {
    improvise: "Antes de hablar, decide en 3 segundos tu idea principal y el ejemplo que vas a usar.",
    reading: "Echa un vistazo a la frase siguiente mientras terminas la actual: así no te trabas.",
    explain: "Empieza por una comparación con algo cotidiano y luego da el detalle.",
    noFillers: "Cuando notes que viene un «eh», cierra la boca un segundo: el silencio suena mucho mejor.",
    story: "Empieza por el momento más tenso de la historia, no por el principio.",
    eyeContact: "Mírale a los ojos al empezar y al terminar cada frase: es cuando más se nota.",
  },
  en: {
    improvise: "Before speaking, pick your main idea and one example in 3 seconds.",
    reading: "Glance at the next sentence while finishing the current one so you don't stumble.",
    explain: "Start with an everyday comparison, then add the detail.",
    noFillers: "When you feel an \"um\" coming, close your mouth for a second: silence sounds far better.",
    story: "Open with the most tense moment of the story, not with the beginning.",
    eyeContact: "Look them in the eyes as you start and finish each sentence: that's when it shows most.",
  },
  fr: {
    improvise: "Avant de parler, choisis en 3 secondes ton idée principale et ton exemple.",
    reading: "Jette un œil à la phrase suivante pendant que tu finis la précédente : tu bloqueras moins.",
    explain: "Commence par une comparaison avec quelque chose du quotidien, puis donne le détail.",
    noFillers: "Quand tu sens un « euh » arriver, ferme la bouche une seconde : le silence sonne bien mieux.",
    story: "Commence par le moment le plus tendu de l'histoire, pas par le début.",
    eyeContact: "Regarde-le dans les yeux au début et à la fin de chaque phrase : c'est là que ça se voit le plus.",
  },
};

interface LlmShape {
  dimensions: Record<string, { score: number; feedback: string }>;
  /** The take didn't address the topic (or the text) at all. */
  offTopic?: boolean;
  summary: string;
  strengths: string[];
  improvements: string[];
  nextTip: string;
}

function isLlmShape(value: unknown, keys: readonly string[]): value is LlmShape {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if (!v.dimensions || typeof v.dimensions !== "object") return false;
  for (const key of keys) {
    const dim = (v.dimensions as Record<string, unknown>)[key] as
      | { score?: unknown; feedback?: unknown }
      | undefined;
    if (!dim || typeof dim.score !== "number" || typeof dim.feedback !== "string") return false;
  }
  return (
    typeof v.summary === "string" &&
    Array.isArray(v.strengths) &&
    Array.isArray(v.improvements) &&
    typeof v.nextTip === "string"
  );
}

async function judgeWithOpenAI(
  input: EvaluateInput,
  measuredFacts: string,
  timeoutMs: number,
): Promise<LlmShape | null> {
  const keys = activeKeys(input.type, input.eyeContact);
  const system = `You are a demanding, honest speaking coach scoring a short communication challenge — the kind of coach whose scores people trust because they are not inflated. ${RUBRIC[input.type]}
${SCORE_SCALE}
Score each dimension on its own evidence, and quote or paraphrase what the speaker actually said to justify it. The feedback can be encouraging; the scores must be accurate. Write every text field in ${LANGUAGE_NAME[input.language]}, addressing the speaker directly.${
    input.type === "eyeContact"
      ? " In EVERY text field (feedback, summary, strengths, improvements, nextTip) never mention a camera: the speaker talks to a character on screen, so advise looking the character in the eyes."
      : ""
  } Respond ONLY with valid JSON.`;
  const inLanguage = `in ${LANGUAGE_NAME[input.language]}`;
  const user = `CHALLENGE TOPIC / TEXT TITLE: ${input.prompt}
${input.sourceText ? `TEXT TO READ ALOUD:\n"""\n${input.sourceText}\n"""\n` : ""}DURATION: ${Math.round(input.durationSeconds)} s
MEASURED FACTS (ground truth, do not contradict):
${measuredFacts}

TRANSCRIPT (speech-to-text):
"""
${input.transcript}
"""

Return this JSON:
{
  "dimensions": { ${keys.map((k) => `"${k}": { "score": 0-100, "feedback": "1-2 sentences, specific, ${inLanguage}" }`).join(", ")} },
  "summary": "2 sentences, ${inLanguage}: the overall verdict for THIS challenge",
  "strengths": ["2 specific strengths, ${inLanguage}"],
  "improvements": ["2 specific things to improve, ${inLanguage}"],
  "nextTip": "one concrete thing to try in the next challenge, ${inLanguage}",
  "offTopic": true or false — true only if the take doesn't address the topic (or doesn't read the text) at all
}`;

  const answer = await askJudge(system, user, timeoutMs);
  return isLlmShape(answer, keys) ? answer : null;
}

/** The new result of a reading: all of it is measured, so no model is
 *  asked. The older fields go too, for Progress and for pages opened before
 *  this existed. */
function evaluateReading(
  input: EvaluateInput,
  reading: ReturnType<typeof alignReading>,
  stops: ReadingStops | null,
  stats: { wordsPerMinute: number; fillerTotal: number; fillerPerMinute: number },
): { evaluation: ChallengeEvaluation; summary: string } {
  const { language } = input;
  const copy = DICTS[language].challenges;
  const stuck = input.pauses && stuckSilences(input.pauses, input.durationSeconds);
  const { score, report } = readingReport({ ...reading, stops, wordsPerMinute: stats.wordsPerMinute, stuck });
  const fb = MEASURED_FEEDBACK[language];
  const dimensions: ChallengeEvaluation["dimensions"] = [
    { key: "accuracy", score: reading.accuracy, feedback: fb.accuracy(reading.accuracy, reading.missed) },
  ];
  for (const part of report.parts) {
    if (part.key === "pace") dimensions.push({ key: "pace", score: part.score, feedback: fb.pace(stats.wordsPerMinute) });
    // "pauses" has always been called "No blanks" in a reading.
    if (part.key === "blanks") dimensions.push({ key: "pauses", score: part.score, feedback: lineText(copy.report, part.items[0].line) });
  }
  const sorted = [...report.parts].sort((a, b) => b.score - a.score);
  const last = sorted[sorted.length - 1];
  return {
    evaluation: {
      type: "reading",
      score,
      dimensions,
      strengths: [],
      improvements: [],
      nextTip: FALLBACK_TIP[language].reading,
      stats: { ...stats, blanks: stuck ? stuck.length : null },
      reading: {
        accuracy: reading.accuracy,
        words: reading.words,
        // No boxes in the text when the stops weren't counted.
        ...(stops && report.parts.some((part) => part.key === "stops") ? { stops } : {}),
      },
      report,
    },
    summary: SUMMARY[language](
      score,
      copy.types.reading.name,
      copy.report.parts[sorted[0].key],
      last.score < sorted[0].score ? copy.report.parts[last.key] : null,
    ),
  };
}

/** The new result of "Zero fillers": both parts are measured; the model only
 *  settles doubtful words, writes the openings and tells an off-topic take. */
async function evaluateFillers(
  input: EvaluateInput,
  stats: { wordCount: number; wordsPerMinute: number },
): Promise<{ evaluation: ChallengeEvaluation; summary: string }> {
  const { language, transcript, durationSeconds } = input;
  const copy = DICTS[language].challenges;
  const fb = MEASURED_FEEDBACK[language];
  const judged = await judgeFillers(transcript, input.prompt, language);
  const stuck = input.pauses && stuckSilences(input.pauses, durationSeconds);
  const { score, report } = fillersReport({ transcript, durationSeconds, wordCount: stats.wordCount, stuck, ...judged });
  const total = judged.fillers.length;
  const perMinute = Math.round((total / Math.max(durationSeconds / 60, 1 / 60)) * 10) / 10;
  const top = (report.fillers?.byWord ?? []).slice(0, 2).map((f) => `"${f.word}"`).join(", ");
  const [fillers, blanks] = report.parts;
  const ranked = [...report.parts].sort((a, b) => b.score - a.score);
  const last = ranked[ranked.length - 1];
  return {
    evaluation: {
      type: "noFillers",
      score,
      dimensions: [
        { key: "fillers", score: fillers.score, feedback: fb.fillers(total, perMinute, top) },
        ...(blanks ? [{ key: "blanks" as const, score: blanks.score, feedback: lineText(copy.report, blanks.items[0].line) }] : []),
      ],
      strengths: [],
      improvements: [],
      nextTip: FALLBACK_TIP[language].noFillers,
      stats: {
        wordsPerMinute: stats.wordsPerMinute,
        fillerTotal: total,
        fillerPerMinute: perMinute,
        blanks: stuck ? stuck.length : null,
      },
      report,
    },
    summary: SUMMARY[language](
      score,
      copy.types.noFillers.name,
      copy.report.parts[ranked[0].key],
      last.score < ranked[0].score ? copy.report.parts[last.key] : null,
    ),
  };
}

/** The new result of a talk. Null when the model couldn't judge (or prove)
 *  what was said: the take gets the result of always. */
async function evaluateTalk(
  type: TalkType,
  input: EvaluateInput,
  stats: { wordCount: number; wordsPerMinute: number },
): Promise<{ evaluation: ChallengeEvaluation; summary: string } | null> {
  const { language, transcript, durationSeconds, prompt } = input;
  const copy = DICTS[language].challenges;
  const pauses = pausesInText(transcript, input.stopPieces);
  // Two shorter answers at the same time take less than a long one.
  const [talk, fluency] = await Promise.all([
    judgeTalk(type, transcript, prompt, language),
    judgeFillers(transcript, prompt, language, pauses, type === "explain" ? ["breathe", "surprise", "image"] : undefined),
  ]);
  const discarded = () => {
    // Only what was judged, never what was said.
    const criteria = talk ? TALK_PLANS[type].criteria.filter((key) => !(key in talk.criteria)) : "no answer";
    console.warn("[talk-judge] new result discarded:", JSON.stringify({ challenge: type, language, criteria }));
    return null;
  };
  if (!talk) return discarded();
  const stuck = input.pauses && stuckSilences(input.pauses, durationSeconds);
  const result = talkReport({
    type,
    transcript,
    durationSeconds,
    ...stats,
    talk,
    fluency,
    // "You never stopped" only if so: a pause without a place isn't none.
    pauses: pauses?.length || !stoppedAtAll(input.stopPieces ?? [], input.pauses) ? pauses?.length : undefined,
    stuck,
  });
  if (!result) return discarded();
  const { score, report } = result;
  const text = (item: ReportItem) => lineText(copy.report, item.line);
  const items = report.parts.flatMap((part) => part.items);
  const focus = items.find((item) => item.key === report.focus);
  const ranked = [...report.parts].sort((a, b) => b.score - a.score);
  const last = ranked[ranked.length - 1];
  const total = fluency.fillers.length;
  return {
    evaluation: {
      type,
      score,
      dimensions: report.parts.map((part) => ({
        // Progress follows clarity; "explanation" is only known here.
        key: part.key === "explanation" ? "clarity" : (part.key as "structure" | "clarity" | "fluency"),
        score: part.score,
        feedback: part.items.map(text).join(" "),
      })),
      strengths: items.filter((item) => item.score === 100).slice(0, 3).map(text),
      improvements: items.filter((item) => (item.score ?? 100) < 100).slice(0, 3).map(text),
      nextTip: focus?.fix ?? FALLBACK_TIP[language][type],
      stats: {
        wordsPerMinute: stats.wordsPerMinute,
        fillerTotal: total,
        fillerPerMinute: Math.round((total / Math.max(durationSeconds / 60, 1 / 60)) * 10) / 10,
        blanks: stuck ? stuck.length : null,
      },
      report,
    },
    summary: SUMMARY[language](
      score,
      copy.types[type].name,
      copy.report.parts[ranked[0].key],
      last.score < ranked[0].score ? copy.report.parts[last.key] : null,
    ),
  };
}

/** Returns the evaluation plus a summary of it — the model's when it ran,
 *  otherwise one built from the challenge's own dimensions (never the
 *  generic presentation summary). */
export async function evaluateChallenge(
  input: EvaluateInput,
): Promise<{ evaluation: ChallengeEvaluation; summary: string }> {
  const { type, language } = input;
  const keys = activeKeys(type, input.eyeContact);
  const fb = MEASURED_FEEDBACK[language];
  const minutes = Math.max(input.durationSeconds / 60, 1 / 60);

  const reading =
    type === "reading" && input.sourceText ? alignReading(input.sourceText, input.transcript) : null;

  // In a reading, words like "pues" or "bueno" may be part of the text —
  // only words the reader ADDED count as fillers.
  const stats = analyzeTranscript(input.transcript, language, input.durationSeconds);
  let fillerTotal = stats.fillerTotal;
  let fillerTop = stats.fillerTop;
  if (reading) {
    const addedText = reading.inserted.join(" ");
    fillerTop = FILLERS[language]
      .map((word) => ({ word, count: countFiller(addedText, word, language) }))
      .filter((hit) => hit.count > 0)
      .sort((a, b) => b.count - a.count);
    fillerTotal = fillerTop.reduce((sum, hit) => sum + hit.count, 0);
  }
  const fillerPerMinute = Math.round((fillerTotal / minutes) * 10) / 10;
  const stops = reading
    ? judgeStops(
        reading.words.map((w) => w.text),
        reading.words.map((w) => w.read),
        input.stopPieces,
      )
    : null;
  if (input.report && reading) {
    return evaluateReading(input, reading, stops, { wordsPerMinute: stats.wordsPerMinute, fillerTotal, fillerPerMinute });
  }
  if (input.report && type === "noFillers") return evaluateFillers(input, stats);
  const started = Date.now();
  if (input.report && Object.hasOwn(TALK_PLANS, type)) {
    const evaluated = await evaluateTalk(type as TalkType, input, stats);
    if (evaluated) return evaluated;
  }
  const skippedStops = stops?.skipped.length ?? 0;
  const topFillers = fillerTop.slice(0, 2).map((f) => `"${f.word}"`).join(", ");

  const measured: Partial<Record<ChallengeDimension, { score: number; feedback: string }>> = {};
  if (reading) {
    measured.accuracy = { score: reading.accuracy, feedback: fb.accuracy(reading.accuracy, reading.missed) };
    measured.pace = { score: readingPaceScore(stats.wordsPerMinute), feedback: fb.pace(stats.wordsPerMinute) };
  }
  if (input.blanks !== undefined) {
    measured.pauses = { score: blanksScore(input.blanks), feedback: fb.blanks(input.blanks) };
    measured.blanks = measured.pauses;
  }
  measured.fillers = {
    score: fillersScore(fillerPerMinute),
    feedback: fb.fillers(fillerTotal, fillerPerMinute, topFillers),
  };
  if (input.eyeContact) {
    measured.eyeContact = {
      score: eyeContactScore(input.eyeContact.percent),
      feedback: fb.eyeContact(input.eyeContact.percent, input.eyeContact.lookAways),
    };
  }

  const facts = [
    `- words per minute: ${stats.wordsPerMinute}`,
    `- filler words: ${fillerTotal} (${fillerPerMinute}/min)${topFillers ? `, top: ${topFillers}` : ""}`,
    `- long blanks (>2 s): ${input.blanks ?? "not measured"}`,
    input.eyeContact
      ? `- eye contact (camera): ${input.eyeContact.percent}% of the take; looked away ${input.eyeContact.lookAways} time(s)`
      : "",
    reading
      ? `- reading accuracy: ${reading.accuracy}% of the text's words were read; missed: ${reading.missed.slice(0, 15).join(", ") || "none"}`
      : "",
    // No count and no places: the model must not give them away.
    skippedStops
      ? "- stops at punctuation: the reader ran straight past places where the text asks for a pause. NEVER praise their pauses anywhere (summary, strengths, tips). The 'pauses' dimension is only about long blanks, as usual. Never say how many places or which ones."
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  // What is left of the minute this request can take.
  const left = MAX_WAIT_MS - (Date.now() - started);
  const llm = left > MIN_JUDGE_MS ? await judgeWithOpenAI(input, facts, Math.min(40_000, left)) : null;

  // What the model writes in another language is never shown (see
  // own-language). "Look at me" still goes as it comes.
  const shown = (text: unknown): text is string =>
    typeof text === "string" && (type === "eyeContact" || isInLanguage(text, `${input.transcript} ${input.prompt} ${input.sourceText ?? ""}`, language));
  // Already on its way: with a text missing, it is the one of that place.
  const generic = llm && keys.every((key) => measured[key] || shown(llm.dimensions[key].feedback)) ? null : await input.generic;
  // Without a model, its texts are fixed ones: those are shown as they are,
  // and are also what is left when the model's is in another language.
  const fixedTexts =
    generic && generic.provider !== "heuristic"
      ? await new HeuristicAnalysisProvider().analyze({
          transcript: input.transcript,
          title: input.prompt,
          topic: input.prompt,
          mode: "challenge",
          language,
          durationSeconds: input.durationSeconds,
          targetDurationMinutes: 1,
          analysisMode: "voice",
        })
      : generic;
  const genericFeedback = (key: ChallengeDimension) => {
    const metric = FALLBACK_METRIC[key];
    const { feedback } = generic!.metrics[metric];
    return fixedTexts === generic || shown(feedback) ? feedback : fixedTexts!.metrics[metric].feedback;
  };
  const fixed = MEASURED[type] ?? [];
  const dimensions = keys.map((key) => {
    const measuredDim = measured[key];
    if (measuredDim && (fixed.includes(key) || !llm)) {
      // Measured score always wins; keep the model's feedback when it has
      // one (it's more specific), else the measured explanation.
      return {
        key,
        score: measuredDim.score,
        feedback: shown(llm?.dimensions[key]?.feedback) ? llm!.dimensions[key].feedback : measuredDim.feedback,
      };
    }
    if (llm) {
      const dim = llm.dimensions[key];
      return { key, score: clamp(dim.score), feedback: shown(dim.feedback) ? dim.feedback : genericFeedback(key) };
    }
    const metric = generic!.metrics[FALLBACK_METRIC[key]];
    return { key, score: clamp(metric.score), feedback: genericFeedback(key) };
  });

  // The weakest dimension pulls the score down, and objective problems
  // (almost nothing said, constant fillers, too slow, repeated blanks, an
  // off-topic take, a text barely read) cap it.
  const weights = WEIGHTS[type] ?? {};
  let cap = realismCap({
    stats: { ...stats, fillerPerMinute },
    durationSeconds: input.durationSeconds,
    blanks: input.blanks,
    reading: type === "reading",
  });
  if (llm?.offTopic === true) cap = Math.min(cap, OFF_TOPIC_CAP);
  if (reading) cap = Math.min(cap, reading.accuracy + 15);
  // Stops only cap the total: nothing is taken off a take already below it.
  if (stops) cap = Math.min(cap, stopsCap(stops));
  // "Look at me" is about the eyes: barely looking can't score well.
  if (input.eyeContact && input.eyeContact.percent < 30) cap = Math.min(cap, 45);
  else if (input.eyeContact && input.eyeContact.percent < 50) cap = Math.min(cap, 65);
  const score = clamp(
    Math.min(
      cap,
      strictAverage(dimensions.map((d) => ({ score: d.score, weight: weights[d.key] ?? 1 / dimensions.length }))),
    ),
  );

  const evaluation: ChallengeEvaluation = {
    type,
    score,
    dimensions,
    strengths: llm?.strengths.filter(shown).slice(0, 3) ?? [],
    improvements: llm?.improvements.filter(shown).slice(0, 3) ?? [],
    nextTip: shown(llm?.nextTip) ? llm!.nextTip : FALLBACK_TIP[language][type],
    stats: {
      wordsPerMinute: stats.wordsPerMinute,
      fillerTotal,
      fillerPerMinute,
      blanks: input.blanks ?? null,
      ...(input.eyeContact ? { eyeContact: input.eyeContact.percent, lookAways: input.eyeContact.lookAways } : {}),
    },
    ...(reading && stops ? { reading: { accuracy: reading.accuracy, words: reading.words, stops } } : {}),
  };
  const dict = DICTS[language];
  const sorted = [...dimensions].sort((a, b) => b.score - a.score);
  // With stops skipped, "pauses" is never the strong point.
  const top = sorted.find((d) => !(skippedStops && d.key === "pauses")) ?? sorted[0];
  const best = dict.challenges.dimensions[top.key];
  const worstDim = sorted[sorted.length - 1];
  const worst =
    worstDim.score < top.score ? dict.challenges.dimensions[worstDim.key] : null;
  const fallbackSummary = SUMMARY[language](score, dict.challenges.types[type].name, best, worst);
  return { evaluation, summary: shown(llm?.summary) ? llm!.summary : fallbackSummary };
}
