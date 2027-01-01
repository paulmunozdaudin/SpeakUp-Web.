/**
 * The new result of a talk: what it says, judged by the model step by step
 * (services/ai/talk-judge), and its fluency, measured.
 * The averages are always made here.
 */

import type { ChallengeReport, ReportItem, ReportLineCode, ReportPart, ReportPartKey } from "@/types";
import { clamp, fillersSummary, paceScore, reportScore, STUCK_SCORES, talkCaps } from "@/lib/challenge-report";
import type { JudgedFillers } from "@/services/ai/fillers-judge";
import type { Criterion, JudgedTalk, TalkType } from "@/services/ai/talk-judge";

/** Words per minute that are easy to follow when talking. */
export const TALKING_PACE = { from: 110, to: 165 };
/** Fillers per minute: fewer than 2 is normal talking. */
const FILLER_STEPS: [max: number, score: number][] = [
  [2, 100],
  [13, 70],
  [20, 40],
];

interface Layout {
  /** The parts the model judges; fluency always goes after them. */
  parts: { key: ReportPartKey; line: ReportLineCode; criteria: readonly Criterion[] }[];
  /** Between two that are just as low, the one that is heard the most. */
  firstToChange: readonly Criterion[];
}

const LAYOUTS: Record<TalkType, Layout> = {
  improvise: {
    parts: [
      { key: "structure", line: "structureSummary", criteria: ["opening", "thread", "ending"] },
      { key: "clarity", line: "claritySummary", criteria: ["plain", "examples", "toPoint"] },
    ],
    firstToChange: ["opening", "ending", "toPoint", "examples", "thread", "plain"],
  },
  story: {
    parts: [
      { key: "structure", line: "storySummary", criteria: ["intro", "conflict", "outcome", "storyThread"] },
      { key: "clarity", line: "storyClarity", criteria: ["plain", "scene", "storyPoint"] },
    ],
    firstToChange: ["intro", "outcome", "conflict", "storyPoint", "scene", "storyThread", "plain"],
  },
  explain: {
    parts: [{ key: "explanation", line: "explanationSummary", criteria: ["words", "compare", "facts"] }],
    firstToChange: ["facts", "words", "compare"],
  },
};

const average = (items: ReportItem[]) => clamp(items.reduce((sum, item) => sum + (item.score ?? 0), 0) / items.length);

/** With fewer criteria than this left (the others couldn't be proved), one
 *  alone would be the whole part: it isn't shown, and the rest of the ring
 *  shares out what it weighed. With no part left to judge what was said,
 *  there is no new result: fluency alone would be all the score. */
const MIN_CRITERIA = 2;

function judgedPart({ key, line, criteria }: Layout["parts"][number], judged: JudgedTalk["criteria"]): ReportPart {
  const items = criteria.flatMap((criterion): ReportItem[] => {
    const one = judged[criterion];
    if (!one) return [];
    const { score, line: said, quotes, why, better, swaps } = one;
    return [
      {
        key: criterion,
        score,
        line: swaps ? { code: "hardWords", n: [swaps.length] } : said ? { text: said } : { code: criterion, n: [score] },
        ...(quotes ? { quotes } : {}),
        ...(why ? { why } : {}),
        ...(better ? { better } : {}),
        ...(swaps ? { swaps } : {}),
      },
    ];
  });
  const n =
    line === "explanationSummary"
      ? // −1: that one isn't there.
        [...criteria.map((criterion) => judged[criterion]?.score ?? -1), judged.words?.swaps?.length ?? 0]
      : items.map((item) => item.score ?? 0);
  return { key, score: average(items), line: { code: line, n }, items };
}

/** Pauses: 70 with a place to try one or when none was made, 100 when they
 *  are where they help, and less for getting stuck. Null when there is
 *  nothing certain to say. */
function pausesItem(pauses: number | undefined, judged: JudgedFillers["pauses"], stuck: number[] | undefined): ReportItem | null {
  const good = judged?.good;
  const next = judged?.next;
  const detail = good || next ? { pauses: { ...(good ? { good } : {}), ...(next ? { next } : {}) } } : {};
  if (stuck?.length) {
    return {
      key: "pauses",
      score: STUCK_SCORES[Math.min(stuck.length, STUCK_SCORES.length - 1)],
      line: { code: "stuckTalking", n: [stuck.length, Math.round(stuck[0])] },
      ...detail,
    };
  }
  if (pauses === undefined) return null;
  if (pauses === 0) return { key: "pauses", score: 70, line: { code: "pausesNone" }, ...detail };
  if (next) return { key: "pauses", score: 70, line: { code: good ? "pausesGoodAndNext" : "pausesNext" }, ...detail };
  return good ? { key: "pauses", score: 100, line: { code: "pausesGood" }, ...detail } : null;
}

export function talkReport(input: {
  type: TalkType;
  transcript: string;
  durationSeconds: number;
  wordCount: number;
  wordsPerMinute: number;
  talk: JudgedTalk;
  fluency: JudgedFillers;
  /** How many pauses have a place; undefined when they couldn't be measured
   *  or there were some but none could be placed. */
  pauses?: number;
  /** See stuckSilences. */
  stuck?: number[];
}): { score: number; report: ChallengeReport } | null {
  const { type, transcript, durationSeconds, wordCount, wordsPerMinute, talk, fluency, stuck } = input;
  const { fillers } = fluency;
  const layout = LAYOUTS[type];
  const { summary, items: details, atStart, atOnce } = fillersSummary(transcript, fillers, fluency.starts);
  const perMinute = fillers.length / Math.max(durationSeconds / 60, 1 / 60);
  const off = Math.max(TALKING_PACE.from - wordsPerMinute, wordsPerMinute - TALKING_PACE.to, 0);
  const pace = !off ? 0 : wordsPerMinute > TALKING_PACE.to ? 1 : 2;
  const pausesRow = pausesItem(input.pauses, fluency.pauses, stuck);

  const fluencyItems: ReportItem[] = [
    {
      key: "fillers",
      score: FILLER_STEPS.find(([max], i) => (i ? perMinute <= max : perMinute < max))?.[1] ?? 0,
      line: !fillers.length
        ? { code: "fillersTalking", n: [0] }
        : type === "story"
          ? { code: "fillersStory", n: [fillers.length, Math.round(durationSeconds), atStart] }
          : { code: type === "explain" ? "fillersExplaining" : "fillersTalking", n: [fillers.length, Math.round(durationSeconds), atOnce] },
      ...(details.length ? { items: details } : {}),
    },
    ...(pausesRow ? [pausesRow] : []),
    {
      key: "pace",
      score: paceScore(off),
      line: { code: (["wordsPerMinute", "talkingFast", "talkingSlow"] as const)[pace], n: pace ? [wordsPerMinute, paceScore(off)] : [wordsPerMinute] },
    },
  ];
  const judged = layout.parts.map((part) => judgedPart(part, talk.criteria)).filter((part) => part.items.length >= MIN_CRITERIA);
  if (!judged.length) return null;
  const parts: ReportPart[] = [
    ...judged,
    {
      key: "fluency",
      score: average(fluencyItems),
      line: { code: "fluencySummary", n: [fillers.length, pace, stuck?.length ?? 0, paceScore(off)] },
      items: fluencyItems,
    },
  ];

  /* Open from the start: the lowest one, as long as there is something to
     show. The model only chooses between those that are just as low. */
  const scoreOf = (key: Criterion) => talk.criteria[key]?.score ?? 100;
  const shown = new Set(judged.flatMap((part) => part.items.map((item) => item.key)));
  const change = layout.firstToChange.filter((key) => {
    const one = shown.has(key) ? talk.criteria[key] : undefined;
    return one && one.score < 100 && one.better && (one.quotes || one.why || one.swaps);
  });
  const lowest = Math.min(...change.map(scoreOf));
  const asLow = change.filter((key) => scoreOf(key) === lowest);
  const judgedFocus = talk.focus && asLow.includes(talk.focus) ? talk.focus : asLow[0];
  const worstFluency = [...fluencyItems].sort((a, b) => (a.score ?? 0) - (b.score ?? 0))[0];
  const fluencyFirst = (worstFluency.score ?? 0) < (judgedFocus ? Math.min(lowest, 70) : 100);
  const focus = fluencyFirst ? worstFluency.key : judgedFocus;
  for (const part of parts) {
    for (const item of part.items) {
      if (item.key !== focus || part.key === "fluency") continue;
      const fix = talk.criteria[item.key as Criterion]?.fix;
      if (fix) item.fix = fix;
    }
  }

  const { score, cap } = reportScore(parts, talkCaps(wordCount, talk.offTopic));
  return {
    score,
    report: { version: 1, parts, ...(focus ? { focus } : {}), ...(cap ? { cap } : {}), fillers: summary },
  };
}
