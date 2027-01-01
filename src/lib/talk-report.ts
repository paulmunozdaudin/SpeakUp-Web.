/**
 * The new result of an improvised talk: structure and clarity, judged by
 * the model step by step (services/ai/talk-judge), and fluency, measured.
 * The averages are always made here.
 */

import type { ChallengeReport, ReportItem, ReportLineCode, ReportPart } from "@/types";
import { clamp, fillersSummary, reportScore, STUCK_SCORES, talkCaps } from "@/lib/challenge-report";
import type { JudgedFillers } from "@/services/ai/fillers-judge";
import type { Criterion, JudgedTalk } from "@/services/ai/talk-judge";

/** Words per minute that are easy to follow when talking. */
export const TALKING_PACE = { from: 110, to: 165 };
const POINTS_PER_PACE_WORD = 1.25;
/** Fillers per minute: fewer than 2 is normal talking. */
const FILLER_STEPS: [max: number, score: number][] = [
  [2, 100],
  [13, 70],
  [20, 40],
];

const STRUCTURE = ["opening", "thread", "ending"] as const satisfies readonly Criterion[];
const CLARITY = ["plain", "examples", "toPoint"] as const satisfies readonly Criterion[];
/** Between two that are just as low, the one that is heard the most. */
const FIRST_TO_CHANGE: Criterion[] = ["opening", "ending", "toPoint", "examples", "thread", "plain"];

const average = (items: ReportItem[]) => clamp(items.reduce((sum, item) => sum + (item.score ?? 0), 0) / items.length);

function judgedPart(
  key: "structure" | "clarity",
  line: ReportLineCode,
  criteria: readonly Criterion[],
  judged: JudgedTalk["criteria"],
): ReportPart {
  const items = criteria.map((criterion): ReportItem => {
    const { score, line: said, quotes, why, better } = judged[criterion];
    return {
      key: criterion,
      score,
      line: said ? { text: said } : { code: criterion, n: [score] },
      ...(quotes ? { quotes } : {}),
      ...(why ? { why } : {}),
      ...(better ? { better } : {}),
    };
  });
  return { key, score: average(items), line: { code: line, n: items.map((item) => item.score ?? 0) }, items };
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
  transcript: string;
  durationSeconds: number;
  wordCount: number;
  wordsPerMinute: number;
  talk: JudgedTalk;
  fluency: JudgedFillers;
  /** How many pauses were measured; undefined when they couldn't be. */
  pauses?: number;
  /** See stuckSilences. */
  stuck?: number[];
}): { score: number; report: ChallengeReport } {
  const { transcript, durationSeconds, wordCount, wordsPerMinute, talk, fluency, stuck } = input;
  const { fillers } = fluency;
  const { summary, items: details, atOnce } = fillersSummary(transcript, fillers, fluency.starts);
  const perMinute = fillers.length / Math.max(durationSeconds / 60, 1 / 60);
  const off = Math.max(TALKING_PACE.from - wordsPerMinute, wordsPerMinute - TALKING_PACE.to, 0);
  const pace = !off ? 0 : wordsPerMinute > TALKING_PACE.to ? 1 : 2;
  const pausesRow = pausesItem(input.pauses, fluency.pauses, stuck);

  const fluencyItems: ReportItem[] = [
    {
      key: "fillers",
      score: FILLER_STEPS.find(([max], i) => (i ? perMinute <= max : perMinute < max))?.[1] ?? 0,
      line: fillers.length
        ? { code: "fillersTalking", n: [fillers.length, Math.round(durationSeconds), atOnce] }
        : { code: "fillersNoneShort" },
      ...(details.length ? { items: details } : {}),
    },
    ...(pausesRow ? [pausesRow] : []),
    {
      key: "pace",
      score: clamp(100 - off * POINTS_PER_PACE_WORD),
      line: { code: (["wordsPerMinute", "talkingFast", "talkingSlow"] as const)[pace], n: [wordsPerMinute] },
    },
  ];
  const parts: ReportPart[] = [
    judgedPart("structure", "structureSummary", STRUCTURE, talk.criteria),
    judgedPart("clarity", "claritySummary", CLARITY, talk.criteria),
    {
      key: "fluency",
      score: average(fluencyItems),
      line: { code: "fluencySummary", n: [fillers.length, pace, stuck?.length ?? 0] },
      items: fluencyItems,
    },
  ];

  /* Open from the start: the lowest one, as long as there is something to
     show. The model only chooses between those that are just as low. */
  const change = FIRST_TO_CHANGE.filter((key) => {
    const { score, quotes, why, better } = talk.criteria[key];
    return score < 100 && better && (quotes || why);
  });
  const lowest = Math.min(...change.map((key) => talk.criteria[key].score));
  const asLow = change.filter((key) => talk.criteria[key].score === lowest);
  const judgedFocus = talk.focus && asLow.includes(talk.focus) ? talk.focus : asLow[0];
  const worstFluency = [...fluencyItems].sort((a, b) => (a.score ?? 0) - (b.score ?? 0))[0];
  const fluencyFirst = (worstFluency.score ?? 0) < (judgedFocus ? Math.min(lowest, 70) : 100);
  const focus = fluencyFirst ? worstFluency.key : judgedFocus;
  for (const part of parts) {
    for (const item of part.items) {
      if (item.key !== focus || part.key === "fluency") continue;
      const { fix } = talk.criteria[item.key as Criterion];
      if (fix) item.fix = fix;
    }
  }

  const { score, cap } = reportScore(parts, talkCaps(wordCount, talk.offTopic));
  return {
    score,
    report: { version: 1, parts, ...(focus ? { focus } : {}), ...(cap ? { cap } : {}), fillers: summary },
  };
}
