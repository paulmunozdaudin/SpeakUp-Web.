/**
 * Deterministic linguistic analysis of a real transcript (server-side).
 *
 * Everything here is computed from the actual words the user said:
 * word count, pace, filler words, sentence lengths, discourse markers,
 * structure detection, hedging, evidence usage, repetition.
 *
 * The AI providers build on these facts: the OpenAI provider passes them to
 * the LLM as ground truth; the heuristic provider turns them directly into
 * scores and content-referencing feedback.
 */

import type { PaceVerdict, SpeechLanguage } from "@/types";

/* ── Lexicons ────────────────────────────────────────────────────────── */

export const FILLERS: Record<SpeechLanguage, string[]> = {
  fr: [
    "euh",
    "euhh",
    "hein",
    "bah",
    "ben",
    "genre",
    "du coup",
    "en fait",
    "en gros",
    "bon",
    "voilà",
    "quoi",
    "tu vois",
    "disons",
    "je veux dire",
    "enfin bref",
    "comme qui dirait",
  ],
  es: [
    "eh",
    "ehh",
    "em",
    "mmm",
    "este",
    "vale",
    "o sea",
    "en plan",
    "pues",
    "bueno",
    "básicamente",
    "es decir",
    "digamos",
    "como que",
    "ya sabes",
    "no sé",
    "entonces nada",
  ],
  en: [
    "um",
    "uh",
    "erm",
    "hmm",
    "like",
    "you know",
    "i mean",
    "so yeah",
    "basically",
    "actually",
    "literally",
    "kind of",
    "sort of",
    "right",
    "well",
  ],
};

const CONNECTORS: Record<SpeechLanguage, string[]> = {
  fr: [
    "premièrement",
    "d'abord",
    "deuxièmement",
    "de plus",
    "par ailleurs",
    "cependant",
    "par exemple",
    "par conséquent",
    "donc",
    "enfin",
    "pour finir",
    "en résumé",
  ],
  es: [
    "primero",
    "en primer lugar",
    "segundo",
    "además",
    "por otro lado",
    "sin embargo",
    "por ejemplo",
    "por eso",
    "por lo tanto",
    "finalmente",
    "por último",
    "en resumen",
  ],
  en: [
    "first",
    "firstly",
    "second",
    "in addition",
    "moreover",
    "however",
    "for example",
    "therefore",
    "as a result",
    "finally",
    "lastly",
    "in summary",
  ],
};

const INTRO_MARKERS: Record<SpeechLanguage, string[]> = {
  fr: [
    "bonjour",
    "bonsoir",
    "je m'appelle",
    "je suis",
    "aujourd'hui je vais",
    "aujourd'hui je veux",
    "je vais vous parler",
    "je vais vous présenter",
    "le sujet de",
    "je commence par",
  ],
  es: [
    "hola",
    "buenos días",
    "buenas tardes",
    "me llamo",
    "soy",
    "hoy voy a",
    "hoy quiero",
    "os voy a hablar",
    "les voy a hablar",
    "voy a presentar",
    "el tema de",
    "quiero empezar",
  ],
  en: [
    "hello",
    "hi everyone",
    "good morning",
    "good afternoon",
    "my name is",
    "i'm going to",
    "today i",
    "i want to talk",
    "i'll be presenting",
    "let me start",
  ],
};

const CLOSING_MARKERS: Record<SpeechLanguage, string[]> = {
  fr: [
    "en conclusion",
    "pour conclure",
    "pour terminer",
    "en résumé",
    "en somme",
    "enfin",
    "pour finir",
    "merci",
    "merci de votre attention",
  ],
  es: [
    "en conclusión",
    "para terminar",
    "para concluir",
    "en resumen",
    "en definitiva",
    "finalmente",
    "por último",
    "gracias",
    "muchas gracias",
  ],
  en: [
    "in conclusion",
    "to conclude",
    "to sum up",
    "in summary",
    "finally",
    "lastly",
    "thank you",
    "thanks for listening",
  ],
};

const HEDGES: Record<SpeechLanguage, string[]> = {
  fr: ["je pense que", "peut-être", "je suppose", "je ne suis pas sûr", "plus ou moins", "un peu", "il me semble"],
  es: ["creo que", "quizás", "quizá", "a lo mejor", "supongo", "no estoy seguro", "más o menos", "un poco"],
  en: ["i think", "maybe", "perhaps", "i guess", "i suppose", "not sure", "more or less", "a little bit"],
};

const EVIDENCE_MARKERS: Record<SpeechLanguage, string[]> = {
  fr: ["par exemple", "parce que", "données", "selon", "un cas", "démontre", "résultat"],
  es: ["por ejemplo", "porque", "datos", "según", "un caso", "demuestra", "resultado"],
  en: ["for example", "because", "data", "according to", "a case", "shows", "result"],
};

const STOPWORDS: Record<SpeechLanguage, Set<string>> = {
  fr: new Set(
    "le la les un une des et ou mais de du à au aux que qui se par pour est sont dans sur avec ce cette ces il elle ils elles nous vous je tu on en ne pas plus comme si ça cela être avoir fait faire très aussi bien tout tous toute toutes quand où entre leur leurs mon ma mes ton ta tes son sa ses notre votre alors donc sans sous chez".split(
      " ",
    ),
  ),
  es: new Set(
    "el la los las un una unos unas y o pero de del a al en que se por con para es son está están como más su sus lo mi nos si no ya muy este esta esto eso esa hay fue ser han he tiene tienen también cuando donde entre sobre les nosotros vosotros ellos yo tú usted".split(
      " ",
    ),
  ),
  en: new Set(
    "the a an and or but of to in that it is are was were be been i you he she we they this these those my your our their as at by for with on so not have has had do does did will would can could about from there here what which who when where".split(
      " ",
    ),
  ),
};

/* ── Stats model ─────────────────────────────────────────────────────── */

export interface FillerHit {
  word: string;
  count: number;
}

export interface TranscriptStats {
  wordCount: number;
  wordsPerMinute: number;
  paceVerdict: PaceVerdict;
  sentences: string[];
  avgSentenceLength: number;
  longestSentence: string;
  longestSentenceWords: number;
  longSentenceCount: number; // > 30 words
  fillerTotal: number;
  fillerPerMinute: number;
  fillerTop: FillerHit[];
  uniqueWordRatio: number; // 0–1
  repeatedWords: FillerHit[]; // most repeated non-stopwords
  connectorCount: number;
  hedgeCount: number;
  evidenceCount: number;
  questionCount: number;
  numberCount: number;
  hasIntro: boolean;
  hasBody: boolean;
  hasConclusion: boolean;
  firstSentence: string;
  lastSentence: string;
}

/* ── Helpers ─────────────────────────────────────────────────────────── */

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Words that are a filler only when the speaker hesitates on them — "este…"
 *  or "este," — and an ordinary word otherwise ("este momento"). They count
 *  only when punctuation or the end of the text follows. */
export const HESITATION_ONLY: Record<SpeechLanguage, string[]> = {
  fr: [],
  es: ["este"],
  en: [],
};

/** Words that are not a filler right after certain others: "well" is one
 *  at the start of a thought ("Well, …") but not in "as well". */
export const NOT_AFTER: Record<SpeechLanguage, Record<string, string[]>> = {
  fr: {},
  es: {},
  en: { well: ["as"] },
};

/** The pattern that finds a filler where it counts as one: standing alone,
 *  not after a word that makes it ordinary speech, and — for the
 *  hesitation-only ones — followed by punctuation or the end. */
function fillerPattern(filler: string, language: SpeechLanguage): string {
  const before = NOT_AFTER[language][filler];
  const notAfter = before
    ? `(?<!(?:^|[^\\p{L}])(?:${before.map(escapeRegExp).join("|")})\\s+)`
    : "";
  const tail = HESITATION_ONLY[language].includes(filler)
    ? "(?=\\s*(?:$|[,.;:!?…]))"
    : "(?=$|[^\\p{L}])";
  return `${notAfter}(?<=^|[^\\p{L}])${escapeRegExp(filler)}${tail}`;
}

/** How many times a filler from the lexicon is used in a (lower-cased) text. */
export function countFiller(
  normalizedText: string,
  filler: string,
  language: SpeechLanguage,
): number {
  return (normalizedText.match(new RegExp(fillerPattern(filler, language), "gu")) ?? []).length;
}

/** Where the fillers are in a text, as [start, end) character ranges in
 *  order and never overlapping — to mark them in the person's own words. */
export function fillerRanges(text: string, language: SpeechLanguage): [number, number][] {
  const lower = text.toLowerCase();
  // Lower-casing can change the length of a few characters; then the
  // positions would not line up, so nothing is marked rather than the
  // wrong words.
  if (lower.length !== text.length) return [];
  const ranges: [number, number][] = [];
  for (const filler of FILLERS[language]) {
    for (const match of lower.matchAll(new RegExp(fillerPattern(filler, language), "gu"))) {
      ranges.push([match.index, match.index + match[0].length]);
    }
  }
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged: [number, number][] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range[0] < last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([range[0], range[1]]);
  }
  return merged;
}

/** Counts standalone occurrences of a word/phrase (unicode-aware). */
export function countPhrase(normalizedText: string, phrase: string): number {
  const pattern = new RegExp(
    `(?<=^|[^\\p{L}])${escapeRegExp(phrase)}(?=$|[^\\p{L}])`,
    "gu",
  );
  return (normalizedText.match(pattern) ?? []).length;
}

function countAny(normalizedText: string, phrases: string[]): number {
  return phrases.reduce((sum, p) => sum + countPhrase(normalizedText, p), 0);
}

export function shortQuote(sentence: string, maxChars = 70): string {
  const clean = sentence.trim();
  return clean.length <= maxChars ? clean : `${clean.slice(0, maxChars).trimEnd()}…`;
}

export function clampScore(value: number): number {
  return Math.max(5, Math.min(100, Math.round(value)));
}

/* ── Main analyzer ───────────────────────────────────────────────────── */

export function analyzeTranscript(
  transcript: string,
  language: SpeechLanguage,
  durationSeconds: number,
): TranscriptStats {
  const text = normalize(transcript);
  const words = text.split(" ").filter(Boolean);
  const wordCount = words.length;
  const minutes = Math.max(durationSeconds / 60, 1 / 60);
  const wordsPerMinute = Math.round(wordCount / minutes);

  const paceVerdict: PaceVerdict =
    wordsPerMinute < 110 ? "slow" : wordsPerMinute > 165 ? "fast" : "ideal";

  // Sentences: split on punctuation; live-STT rarely punctuates, so fall
  // back to fixed-size chunks to keep length metrics meaningful.
  let sentences = transcript
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
  if (sentences.length <= 1 && wordCount > 40) {
    const chunkSize = 18;
    const raw = transcript.trim().split(/\s+/);
    sentences = [];
    for (let i = 0; i < raw.length; i += chunkSize) {
      sentences.push(raw.slice(i, i + chunkSize).join(" "));
    }
  }
  if (sentences.length === 0) sentences = [transcript.trim()];

  const sentenceLengths = sentences.map((s) => s.split(/\s+/).length);
  const avgSentenceLength =
    sentenceLengths.reduce((a, b) => a + b, 0) / sentenceLengths.length;
  const longestIndex = sentenceLengths.indexOf(Math.max(...sentenceLengths));
  const longSentenceCount = sentenceLengths.filter((l) => l > 30).length;

  // Filler words — count each lexicon entry, keep the top offenders.
  const fillerHits: FillerHit[] = FILLERS[language]
    .map((word) => ({ word, count: countFiller(text, word, language) }))
    .filter((hit) => hit.count > 0)
    .sort((a, b) => b.count - a.count);
  const fillerTotal = fillerHits.reduce((sum, hit) => sum + hit.count, 0);

  // Vocabulary richness + repetition (excluding stopwords and fillers).
  const stop = STOPWORDS[language];
  const freq = new Map<string, number>();
  for (const word of words) {
    if (word.length < 4 || stop.has(word)) continue;
    freq.set(word, (freq.get(word) ?? 0) + 1);
  }
  const repeatedWords = [...freq.entries()]
    .filter(([, count]) => count >= 4)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([word, count]) => ({ word, count }));
  const uniqueWordRatio =
    wordCount === 0 ? 0 : new Set(words).size / wordCount;

  // Structure detection: markers in the first / last 20% of the speech.
  const head = normalize(sentences.slice(0, Math.max(1, Math.ceil(sentences.length * 0.2))).join(" "));
  const tail = normalize(sentences.slice(-Math.max(1, Math.ceil(sentences.length * 0.2))).join(" "));
  const hasIntro = countAny(head, INTRO_MARKERS[language]) > 0;
  const hasConclusion = countAny(tail, CLOSING_MARKERS[language]) > 0;
  const hasBody = wordCount >= 60;

  return {
    wordCount,
    wordsPerMinute,
    paceVerdict,
    sentences,
    avgSentenceLength,
    longestSentence: sentences[longestIndex] ?? "",
    longestSentenceWords: sentenceLengths[longestIndex] ?? 0,
    longSentenceCount,
    fillerTotal,
    fillerPerMinute: Math.round((fillerTotal / minutes) * 10) / 10,
    fillerTop: fillerHits.slice(0, 5),
    uniqueWordRatio,
    repeatedWords,
    connectorCount: countAny(text, CONNECTORS[language]),
    hedgeCount: countAny(text, HEDGES[language]),
    evidenceCount:
      countAny(text, EVIDENCE_MARKERS[language]) +
      (transcript.match(/\d+/g)?.length ?? 0),
    questionCount: (transcript.match(/\?/g) ?? []).length,
    numberCount: transcript.match(/\d+/g)?.length ?? 0,
    hasIntro,
    hasBody,
    hasConclusion,
    firstSentence: sentences[0] ?? "",
    lastSentence: sentences[sentences.length - 1] ?? "",
  };
}

/** Removes fillers and tidies spacing/capitalization — used by the
 *  heuristic improved version and offered to the LLM as a starting point. */
export function cleanTranscript(
  transcript: string,
  language: SpeechLanguage,
): string {
  let result = ` ${transcript.trim()} `;
  for (const filler of FILLERS[language]) {
    // Fillers are usually set off by commas ("um,", ", like,"): strip the
    // surrounding comma too, or removal just leaves an orphaned ",,".
    const pattern = new RegExp(
      `,?\\s*${fillerPattern(filler, language)}\\s*,?`,
      "giu",
    );
    result = result.replace(pattern, " ");
  }
  result = result
    .replace(/\s+([,.!?…])/g, "$1") // drop space before punctuation
    .replace(/,{2,}/g, ",") // collapse repeated commas
    .replace(/([.!?…]),+/g, "$1") // comma directly after a terminator
    .replace(/^\s*,\s*/g, "") // stray leading comma
    .replace(/(^|[.!?…]\s+),\s*/g, "$1") // stray comma opening a sentence
    .replace(/\s+/g, " ")
    .trim();
  // Capitalize sentence starts.
  result = result.replace(
    /(^|[.!?…]\s+)(\p{Ll})/gu,
    (_, prefix: string, letter: string) => prefix + letter.toUpperCase(),
  );
  if (result && !/[.!?…]$/.test(result)) result += ".";
  return result;
}

/* ── Realistic scores ─────────────────────────────────────────────────
   Shared by every scorer (the coach, the challenge evaluator and the
   offline fallback), so a weak take gets a weak score however it was
   judged. */

/**
 * The average of a set of scores, pulled towards the weakest one: a talk
 * that is good in four ways and poor in one is not a good talk. With
 * scores 80, 80, 80 and 30 the plain average is 67.5; this gives 56.
 */
export function strictAverage(items: { score: number; weight?: number }[]): number {
  if (items.length === 0) return 0;
  const total = items.reduce((sum, item) => sum + (item.weight ?? 1), 0);
  const mean = items.reduce((sum, item) => sum + item.score * (item.weight ?? 1), 0) / total;
  const min = Math.min(...items.map((item) => item.score));
  return mean - 0.3 * (mean - min);
}

export interface RealismInput {
  stats: Pick<TranscriptStats, "wordCount" | "wordsPerMinute" | "fillerPerMinute">;
  durationSeconds: number;
  /** Presentations: the length the speaker aimed for. */
  targetDurationMinutes?: number;
  /** Long silences (over 2 s) measured from the microphone, if measured. */
  blanks?: number;
  /** A read-aloud text: the words aren't the speaker's, so the amount said
   *  and the filler count don't apply the same way. */
  reading?: boolean;
}

/**
 * The highest score a take can get given what was measured in it — the
 * objective problems no amount of good phrasing makes up for: saying
 * almost nothing, filler words every few seconds, speaking far too slowly,
 * stopping well short of the target, or going blank again and again.
 */
export function realismCap(input: RealismInput): number {
  const { stats, durationSeconds, targetDurationMinutes, blanks, reading } = input;
  let cap = 100;
  if (!reading) {
    if (stats.wordCount < 25) cap = Math.min(cap, 25);
    else if (stats.wordCount < 50) cap = Math.min(cap, 40);
    if (stats.wordsPerMinute < 60) cap = Math.min(cap, 45);
    else if (stats.wordsPerMinute < 85) cap = Math.min(cap, 65);
    if (stats.fillerPerMinute >= 12) cap = Math.min(cap, 40);
    else if (stats.fillerPerMinute >= 8) cap = Math.min(cap, 55);
    else if (stats.fillerPerMinute >= 5) cap = Math.min(cap, 70);
  }
  if (targetDurationMinutes && targetDurationMinutes > 0) {
    const share = durationSeconds / (targetDurationMinutes * 60);
    if (share < 0.4) cap = Math.min(cap, 45);
    else if (share < 0.6) cap = Math.min(cap, 65);
  }
  if (blanks !== undefined) {
    if (blanks >= 4) cap = Math.min(cap, 50);
    else if (blanks >= 3) cap = Math.min(cap, 62);
  }
  return cap;
}

/** The scale every scorer is held to, with what each band means. */
export const SCORE_SCALE = `SCORING SCALE — use the whole range, 0 to 100. Most everyday speakers land between 40 and 70; above 85 is rare.
- 90-100: exceptional, professional level, practically flawless.
- 75-89: good: clear and well built, only minor flaws.
- 55-74: average: understandable, but with flaws that clearly weaken it (frequent fillers, loose structure, repetition, hesitation).
- 35-54: weak: several serious problems at once (rambling, little substance, many fillers or restarts, barely on topic).
- 0-34: very weak: almost nothing said, incoherent, off topic, or constant hesitation. A 20-30 is the right score for a take like that — don't soften it.
CALIBRATION, for a one-minute take:
- ~25: a handful of sentences, long hesitations, the topic barely touched, "eh"/"um" every few words.
- ~45: talks the whole time but goes round in circles, no clear idea or example, many fillers.
- ~65: one clear idea and something to back it, but hesitant and repetitive, weak ending.
- ~85: a clear idea, a concrete example and a clean ending; fluent, precise, almost no fillers.
Never give a middling score out of kindness: a high score has to be earned, and every score must match what is actually in the transcript.`;
