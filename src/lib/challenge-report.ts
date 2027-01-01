/**
 * The new result of a challenge (`challengeEval.report`): how its score is
 * worked out and how its fixed sentences are written. Used by the server,
 * which makes it, and by the result screen, which shows it in the language
 * of the app.
 */

import type {
  ChallengeReport,
  PracticeSession,
  ReportItem,
  ReportLine,
  ReportPart,
} from "@/types";
import type { Dictionary } from "@/lib/i18n/translations";
import { fillerItems, FIRST_WORDS } from "@/lib/fillers-report";
import { splitStopMark, type ReadingStops } from "@/lib/reading-stops";

export const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/* ── Measures ────────────────────────────────────────────────────────── */

/** The score of a pace so many words per minute out of its range. */
export const paceScore = (off: number) => clamp(100 - off * POINTS_PER_PACE_WORD);
/** From here up it is only a bit fast or a bit slow: "too slow" doesn't go
 *  with a 99. */
const BIT_OFF_SCORE = 75;

/** Words per minute that are easy to follow when reading aloud. */
export const READING_PACE = { from: 130, to: 170 };
/** Points lost for each mark read straight through. */
const POINTS_PER_SKIPPED_STOP = 10;
/** Points lost for each word per minute out of the good range. */
const POINTS_PER_PACE_WORD = 1.25;
/** A silence this long is getting stuck; shorter ones are pauses. */
const STUCK_SECONDS = 5;
/** Score for getting stuck 0, 1, 2 and 3 times or more. */
export const STUCK_SCORES = [100, 70, 40, 0];
/** Silences are timed to the second: one ending this close to the end of
 *  the take is the one before pressing stop. */
const END_MARGIN_SECONDS = 1.5;
/** Stopping at this share of the marks or fewer is running through almost
 *  every one: the total stays at the cap. */
const RUN_ON_SHARE = 0.25;
const RUN_ON_CAP = 60;
/** With fewer of the text's marks judged than this, stops aren't a part. */
const MIN_JUDGED_SHARE = 0.5;
/** The total can't go further than this above the share of the text read. */
const ACCURACY_MARGIN = 15;
/** Points lost for each filler per minute in "Zero fillers"… */
const POINTS_PER_FILLER = 2.4;
/** …where they weigh this much of the total, and getting stuck the rest. */
const FILLERS_WEIGHT = 80;
/** Hardly anything said: [fewer words than, highest total]. */
const SHORT_CAPS = [[25, 25], [50, 40]];
const OFF_TOPIC_CAP = 30;

/** Seconds of each silence where the speaker got stuck. */
export function stuckSilences(
  pauses: { timestampSeconds: number; durationSeconds: number }[],
  takeSeconds: number,
): number[] {
  return pauses
    .filter(
      (p) =>
        p.durationSeconds >= STUCK_SECONDS &&
        p.timestampSeconds + p.durationSeconds < takeSeconds - END_MARGIN_SECONDS,
    )
    .map((p) => p.durationSeconds);
}

/** Each part's share of the total, adding up to 1. A part that wasn't
 *  measured isn't there, so the others share out what it weighed. */
export function partShares(parts: Pick<ReportPart, "weight">[]): number[] {
  const weights = parts.map((part) => part.weight ?? 1);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => weight / total);
}

/** The total: the average of the parts, unless a cap holds it lower. Only
 *  a cap that really lowers it is kept. */
export function reportScore(
  parts: Pick<ReportPart, "score" | "weight">[],
  caps: NonNullable<ChallengeReport["cap"]>[] = [],
): { score: number; cap?: ChallengeReport["cap"] } {
  const shares = partShares(parts);
  const average = clamp(parts.reduce((sum, part, i) => sum + part.score * shares[i], 0));
  const lowest = [...caps].sort((a, b) => a.max - b.max)[0];
  return lowest && lowest.max < average ? { score: lowest.max, cap: lowest } : { score: average };
}

function blanksPart(stuck: number[], code: "stuckReading" | "stuckTalking"): ReportPart {
  return {
    key: "blanks",
    score: STUCK_SCORES[Math.min(stuck.length, STUCK_SCORES.length - 1)],
    line: { code: "stuckTimes", n: [stuck.length] },
    items: [{ key: "blanks", line: { code, n: [stuck.length, Math.round(stuck[0] ?? 0)] } }],
  };
}

/* ── Surprise reading ────────────────────────────────────────────────── */

/** Everything in it is measured: no AI. What couldn't be measured (stops,
 *  silences) isn't a part. */
export function readingReport(input: {
  words: { text: string }[];
  /** Share of the text read, 0–100. */
  accuracy: number;
  stops: ReadingStops | null;
  wordsPerMinute: number;
  /** See stuckSilences; undefined when the silences weren't measured. */
  stuck?: number[];
}): { score: number; report: ChallengeReport } {
  const { words, accuracy, wordsPerMinute, stuck } = input;
  const judged = input.stops;
  const enough = judged?.measured && judged.expected >= (judged.marks ?? 0) * MIN_JUDGED_SHARE;
  const stops = enough ? judged : null;
  const parts: ReportPart[] = [];

  if (stops) {
    const partial = !!stops.unread;
    const skipped = stops.skipped.length;
    const marks = stops.skipped.map((index) => splitStopMark(words[index].text).mark);
    const periods = marks.filter((mark) => mark === ".").length;
    const commas = marks.filter((mark) => mark === ",").length;
    parts.push({
      key: "stops",
      score: clamp(100 - skipped * POINTS_PER_SKIPPED_STOP),
      line: skipped ? { code: "stopsSkipped", n: [skipped] } : { code: partial ? "readStopsNoneSkipped" : "stopsNoneSkipped" },
      items: [
        {
          key: "stops",
          line: skipped
            ? { code: partial ? "readMarksSkipped" : "marksSkipped", n: [periods, commas, skipped - periods - commas] }
            : { code: partial ? "readMarksMade" : "marksAllMade" },
        },
      ],
    });
  }

  const off = Math.max(READING_PACE.from - wordsPerMinute, wordsPerMinute - READING_PACE.to, 0);
  parts.push({
    key: "pace",
    score: paceScore(off),
    line: { code: !off ? "paceGood" : wordsPerMinute > READING_PACE.to ? "paceFast" : "paceSlow", ...(off ? { n: [paceScore(off)] } : {}) },
    items: [{ key: "pace", line: { code: "wordsPerMinute", n: [wordsPerMinute] } }],
  });

  if (stuck) parts.push(blanksPart(stuck, "stuckReading"));

  const caps: NonNullable<ChallengeReport["cap"]>[] = [];
  if (stops && stops.expected - stops.skipped.length <= stops.expected * RUN_ON_SHARE) caps.push({ max: RUN_ON_CAP, reason: "stops" });
  caps.push({ max: clamp(accuracy + ACCURACY_MARGIN), reason: "accuracy" });
  const { score, cap } = reportScore(parts, caps);
  return { score, report: { version: 1, parts, ...(cap ? { cap } : {}) } };
}

/* ── Talks ───────────────────────────────────────────────────────────── */

/** What holds a talk's total lower: hardly saying anything or not talking
 *  about the topic. */
export function talkCaps(wordCount: number, offTopic?: boolean): NonNullable<ChallengeReport["cap"]>[] {
  const short = SHORT_CAPS.find(([words]) => wordCount < words);
  return [
    ...(short ? [{ max: short[1], reason: "short" as const }] : []),
    ...(offTopic ? [{ max: OFF_TOPIC_CAP, reason: "offTopic" as const }] : []),
  ];
}

/** The fillers of a take (in the order they were said), and what to show of
 *  them. */
export function fillersSummary(
  transcript: string,
  fillers: { from: number; to: number; word: string }[],
  starts?: ReportItem["starts"],
) {
  const counts = new Map<string, number>();
  for (const { word } of fillers) counts.set(word, (counts.get(word) ?? 0) + 1);
  const { items, atStart, atOnce } = fillerItems(transcript, fillers, starts);
  const summary: NonNullable<ChallengeReport["fillers"]> = {
    total: fillers.length,
    byWord: [...counts].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count),
    atStart,
    marks: fillers.map(({ from, to }) => ({ from, to })),
  };
  return { summary, items, atStart, atOnce };
}

/* ── Zero fillers ────────────────────────────────────────────────────── */

export function fillersReport(input: {
  transcript: string;
  durationSeconds: number;
  wordCount: number;
  /** In the order they were said. */
  fillers: { from: number; to: number; word: string }[];
  starts?: ReportItem["starts"];
  offTopic?: boolean;
  stuck?: number[];
}): { score: number; report: ChallengeReport } {
  const { transcript, durationSeconds, wordCount, fillers, starts, offTopic, stuck } = input;
  const total = fillers.length;
  const perMinute = total / Math.max(durationSeconds / 60, 1 / 60);
  const { summary, items } = fillersSummary(transcript, fillers, starts);

  const parts: ReportPart[] = [
    {
      key: "fillers",
      score: clamp(100 - perMinute * POINTS_PER_FILLER),
      weight: FILLERS_WEIGHT,
      line: { code: "fillersInSeconds", n: [total, Math.round(durationSeconds)] },
      items: total ? items : [{ key: "none", line: { code: "fillersNone", n: [wordCount] } }],
    },
  ];
  if (stuck) parts.push({ ...blanksPart(stuck, "stuckTalking"), weight: 100 - FILLERS_WEIGHT });

  const { score, cap } = reportScore(parts, talkCaps(wordCount, offTopic));
  return {
    score,
    report: {
      version: 1,
      parts,
      ...(items.length ? { focus: items[0].key } : {}),
      ...(cap ? { cap } : {}),
      fillers: summary,
    },
  };
}

/* ── Words ───────────────────────────────────────────────────────────── */

type ReportCopy = Dictionary["challenges"]["report"];

const put = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));

/** [singular, plural] with the number in it. */
export const counted = (forms: string[], n: number) => put(n === 1 ? forms[0] : forms[1], { n });

/** "a", "a y b", "a, b y c"; "desenlace e hilo". */
export function joinList(items: (string | number)[], and: string): string {
  if (items.length < 2) return items.join("");
  const last = String(items[items.length - 1]);
  return `${items.slice(0, -1).join(", ")} ${and === "y" && /^h?i(?!e)/i.test(last) ? "e" : and} ${last}`;
}

/** 100, 70, 40, 0 → 0, 1, 2, 3. */
const stepOf = (score = 0) => (score >= 100 ? 0 : score >= 70 ? 1 : score >= 40 ? 2 : 3);
/** Whether it fits in one line beside the dot of a part on a 360 screen: the
 *  width of its letters, in ems. */
const ONE_LINE = 15.9;
const fitsOneLine = (text: string) =>
  [...text].reduce((sum, letter) => sum + (/[ijlI.,;:'’]/.test(letter) ? 0.25 : /[ \u00a0]/.test(letter) ? 0.25 : /[fr]/.test(letter) ? 0.36 : letter === "t" ? 0.42 : /[mwMW]/.test(letter) ? 0.86 : 0.57), 0) <= ONE_LINE;
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function lineText(copy: ReportCopy, line: ReportLine): string {
  if ("text" in line) return line.text;
  const n = line.n ?? [];
  const l = copy.lines;
  switch (line.code) {
    case "stopsSkipped":
      return put(l.stopsSkipped, { n: n[0] });
    case "marksSkipped":
    case "readMarksSkipped": {
      const [periods = 0, commas = 0, others = 0] = n;
      const list = [
        periods ? counted(l.periods, periods) : "",
        commas ? counted(l.commas, commas) : "",
        others ? counted(periods || commas ? l.otherMarks : l.marks, others) : "",
      ].filter(Boolean);
      return put(l[line.code], { list: joinList(list, copy.and) });
    }
    case "wordsPerMinute":
      return put(l.wordsPerMinute, { n: n[0] });
    case "stuckTimes":
      return n[0] ? counted(l.stuckTimes, n[0]) : l.stuckNone;
    case "stuckReading":
    case "stuckTalking":
      if (!n[0]) return line.code === "stuckReading" ? l.stuckReadingNone : l.stuckTalkingNone;
      return n[0] === 1 ? put(l.stuckOnce, { seconds: n[1] }) : put(l.stuckMany, { n: n[0] });
    case "fillersInSeconds":
      return n[0] ? put(l.fillersInSeconds, { n: n[0], seconds: n[1] }) : l.fillersNoneShort;
    case "fillersTalking": {
      const [total = 0, seconds = 0, atOnce = 0] = n;
      if (!total) return `${l.fillersNoneShort}.`;
      const time = seconds === 60 ? l.inAMinute : put(l.inSeconds, { n: seconds });
      const form = !atOnce ? l.fillersTalking : atOnce === total ? l.fillersOnlyBefore : l.fillersBeforeStarting;
      return put(form, { n: total, time, first: atOnce });
    }
    case "fillersExplaining": {
      const [total = 0, seconds = 0, atOnce = 0] = n;
      if (!atOnce || atOnce === total) return lineText(copy, { code: "fillersTalking", n: [total, seconds, atOnce] });
      return put(l.beforeExplaining, { n: atOnce, total });
    }
    case "hardWords":
      return capitalized(counted(l.hardWords, n[0] ?? 0)) + ".";
    case "explanationSummary": {
      const [words = -1, compare = -1, facts = -1, hard = 0] = n;
      return capitalized(
        [
          hard ? counted(l.hardWords, hard) : words < 0 ? "" : l.wordsSteps[stepOf(words)],
          compare < 0 ? "" : l.compareSteps[stepOf(compare)],
          facts < 0 || facts === 100 ? "" : l.wrongFact,
        ]
          .filter(Boolean)
          .join(", "),
      );
    }
    case "fillersStory": {
      const [total = 0, seconds = 0, atStart = 0] = n;
      if (!atStart) return lineText(copy, { code: "fillersTalking", n: [total, seconds] });
      return put(total === 1 ? l.storyOnly : atStart === total ? l.storyAll : atStart === 1 ? l.storyOne : l.storySome, { n: atStart, total });
    }
    case "talkingFast":
    case "talkingSlow": {
      const bit = line.code === "talkingFast" ? l.talkingBitFast : l.talkingBitSlow;
      return put(n[1] >= BIT_OFF_SCORE ? bit : l[line.code], { n: n[0] });
    }
    case "paceFast":
    case "paceSlow":
      return n[0] >= BIT_OFF_SCORE ? (line.code === "paceFast" ? l.paceBitFast : l.paceBitSlow) : l[line.code];
    case "opening":
    case "thread":
    case "ending":
    case "plain":
    case "examples":
    case "toPoint":
    case "intro":
    case "conflict":
    case "outcome":
    case "storyThread":
    case "scene":
    case "storyPoint":
    case "words":
    case "compare":
    case "facts":
      return l[line.code][stepOf(n[0])];
    case "storySummary":
    case "structureSummary": {
      // "Arranque y cierre, a medias": the ones to change, lowest first.
      const story = line.code === "storySummary";
      const keys = story ? (["intro", "conflict", "outcome", "storyThread"] as const) : (["opening", "thread", "ending"] as const);
      const names = keys.map((key) => copy.items[key].toLowerCase());
      const steps = story ? [...l.structureSteps.slice(0, 3), l.storyUnsolved] : l.structureSteps;
      // −1: it isn't there.
      const there = names.filter((_, i) => (n[i] ?? 0) >= 0).length;
      const groups = [3, 2, 1, 0].flatMap((step) => {
        const at = names.filter((_, i) => (n[i] ?? 0) >= 0 && stepOf(n[i]) === step);
        return at.length && (step || at.length === there) ? [put(steps[step], { list: joinList(at, copy.and) })] : [];
      });
      return capitalized(groups.join(copy.semicolon));
    }
    case "storyClarity":
    case "claritySummary": {
      const said = [l.plainSteps, line.code === "storyClarity" ? l.sceneSteps : l.examplesSteps, l.toPointSteps].flatMap((steps, i) => ((n[i] ?? 0) < 0 ? [] : [{ text: steps[stepOf(n[i])], step: stepOf(n[i]) }]));
      const good = said.filter((one) => !one.step);
      const bad = said.filter((one) => one.step);
      // It has one line, and each thing has its own row below: as many as fit,
      // the lowest first.
      const upToFit = (texts: typeof said) =>
        joinList(
          [...texts]
            .sort((a, b) => b.step - a.step)
            .reduce<typeof said>((fit, one) => {
              const next = texts.filter((other) => other === one || fit.includes(other));
              return !fit.length || fitsOneLine(joinList(next.map((other) => other.text), copy.and)) ? next : fit;
            }, [])
            .map((one) => one.text),
          copy.and,
        );
      const all = [good, bad].filter((some) => some.length).map((some) => joinList(some.map((one) => one.text), copy.and)).join(copy.semicolon);
      return capitalized(fitsOneLine(all) ? all : upToFit(bad.length ? bad : good));
    }
    case "fluencySummary": {
      const [total = 0, pace = 0, stuck = 0, score = 0] = n;
      return [
        total ? counted(l.fillersCount, total) : l.fillersNoneShort,
        stuck ? counted(l.stuckTimes, stuck).toLowerCase() : "",
        lineText(copy, { code: (["paceGood", "paceFast", "paceSlow"] as const)[pace], n: [score] }).toLowerCase(),
      ]
        .filter(Boolean)
        .join(", ");
    }
    case "fillersNone":
      return put(l.fillersNone, { n: n[0] });
    case "fillersFirstSentence":
    case "fillersFirstWords": {
      const where = put(line.code === "fillersFirstSentence" ? l.firstSentence : l.firstWords, { n: FIRST_WORDS });
      const [some = 0, total = 0] = n;
      const form = total === 1 ? l.openingOnly : some === total ? l.openingAll : some === 1 ? l.openingOne : l.openingSome;
      return put(form, { n: some, total, where });
    }
    default:
      return l[line.code];
  }
}

/** The sheet behind the "i": how the total comes out of the parts, or what
 *  held it lower. */
export function scoreExplained(copy: ReportCopy, report: ChallengeReport, score: number): string[] {
  const names = report.parts.map((part) => copy.parts[part.key]);
  const how =
    names.length > 1 && report.parts[0].key === "fillers"
      ? put(copy.fillersWeigh, { n: Math.round(partShares(report.parts)[0] * 100) })
      : put(copy.average[names.length - 1], { list: joinList(names, copy.and) });
  if (report.cap) return [how, put(copy.caps[report.cap.reason], { score })];
  if (names.length === 1) return [how];
  return [how, put(copy.today, { list: joinList(report.parts.map((part) => part.score), copy.and), score })];
}

/** Points above the previous result of the same challenge; null when there
 *  is none scored in this same way, or it isn't higher. */
export function pointsUp(session: PracticeSession, sessions: PracticeSession[]): number | null {
  const evaluation = session.analysis.challengeEval;
  if (!evaluation?.report) return null;
  const previous = sessions
    .filter(
      (other) =>
        other.id !== session.id &&
        other.createdAt < session.createdAt &&
        other.analysis.challengeEval?.type === evaluation.type &&
        other.analysis.challengeEval.report?.version === evaluation.report?.version,
    )
    .reduce<PracticeSession | null>((last, other) => (last && last.createdAt > other.createdAt ? last : other), null);
  const up = previous ? session.analysis.overallScore - previous.analysis.overallScore : 0;
  return up > 0 ? up : null;
}

