/**
 * "Zero fillers": which fillers open the talk, which come later, and the
 * stretch of what was said that shows each. Made on the server; the result
 * screen only cuts the sentences up to draw them.
 */

import type { ReportItem, TranscriptSpan } from "@/types";

/** Words said before the first filler for it to still be an opening one. */
const OPENING_WORDS = 3;
/** A first sentence longer than this (or without any full stop) is only
 *  looked at up to here. */
export const FIRST_WORDS = 30;
const QUOTE_WORDS = 22;

interface Word extends TranscriptSpan {
  filler: boolean;
}

function wordsOf(text: string, marks: TranscriptSpan[]): Word[] {
  return [...text.matchAll(/[\p{L}\p{N}\p{M}'’]+/gu)].map((m) => {
    const from = m.index;
    const to = from + m[0].length;
    return { from, to, filler: marks.some((mark) => from >= mark.from && from < mark.to) };
  });
}

/** Where sentences end. One of nothing but fillers ("Eh. Bueno.") goes with
 *  the next. */
function sentenceEnds(text: string, words: Word[]): number[] {
  const ends: number[] = [];
  let from = 0;
  for (const match of text.matchAll(/[.!?…]+(?=\s|$)/g)) {
    if (/…|\.{2}/.test(match[0])) continue;
    const end = match.index + match[0].length;
    if (words.filter((word) => word.from >= from && word.to <= end && !word.filler).length < 2) continue;
    ends.push(end);
    from = end;
  }
  if (ends[ends.length - 1] !== text.length) ends.push(text.length);
  return ends;
}

/** Ends a quote after the word `last`, with its punctuation when it is the
 *  end of the sentence. */
function endAt(words: Word[], last: number, end: number): number {
  const next = words[last + 1];
  return !next || next.from >= end ? end : words[last].to;
}

/** The items of the card: the opening one and the one for the rest. */
export function fillerItems(
  text: string,
  marks: (TranscriptSpan & { word: string })[],
  starts: ReportItem["starts"],
): {
  items: ReportItem[];
  /** In the first sentence or, after a greeting or in a long one, in the
   *  first FIRST_WORDS words. */
  atStart: number;
  /** One after another before the first word with a meaning. */
  atOnce: number;
} {
  const words = wordsOf(text, marks);
  const ends = sentenceEnds(text, words);
  const items: ReportItem[] = [];

  /* Opening */
  const before = marks.length ? words.filter((word) => word.to <= marks[0].from).length : Infinity;
  const run: typeof marks = [];
  let atStart = 0;
  if (before <= OPENING_WORDS) {
    for (const mark of marks) {
      const previous = run[run.length - 1];
      if (previous && words.some((word) => word.from >= previous.to && word.to <= mark.from)) break;
      run.push(mark);
    }
    // "Buenos días. Bueno, …": the first one isn't in the first sentence, and
    // the quote goes on to the end of the one it is in.
    const opens = ends.find((end) => end > marks[0].from) ?? text.length;
    const sentence = words.filter((word) => word.from < opens);
    const long = opens !== ends[0] || sentence.length > FIRST_WORDS;
    const limit = long ? (words[FIRST_WORDS - 1]?.to ?? text.length) : opens;
    const inside = marks.filter((mark) => mark.from < limit);
    atStart = inside.length;
    const lastFiller = words.findLastIndex((word) => word.from < inside.findLast((mark) => mark.from < opens)!.to);
    let last = Math.min(Math.max(lastFiller + 3, 7), QUOTE_WORDS - 1);
    // Two or three words more finish the sentence: no need to cut it.
    if (sentence.length - 1 - last <= 2) last = sentence.length - 1;
    items.push({
      key: "start",
      line: { code: long ? "fillersFirstWords" : "fillersFirstSentence", n: [atStart, marks.length] },
      fix: run
        .slice(0, 3)
        .map((mark) => mark.word)
        .join(", "),
      quotes: [{ from: 0, to: endAt(words, last, opens) }],
      ...(starts && Object.keys(starts).length ? { starts } : {}),
    });
  }

  /* The rest, better where the first quote doesn't already show it */
  const rest = marks.slice(run.length);
  if (rest.length) {
    const shown = items[0]?.quotes?.[0].to ?? 0;
    const apart = rest.filter((mark) => mark.from >= shown);
    const pool = apart.length ? apart : rest;
    const index = (mark: TranscriptSpan) => words.findIndex((word) => word.from >= mark.from);
    const sentenceOf = (at: number) => ends.findIndex((end) => at < end);
    // Where they come closest together.
    const near = (mark: TranscriptSpan) =>
      pool.filter((o) => o.from >= mark.from && index(o) - index(mark) <= 11 && sentenceOf(o.from) === sentenceOf(mark.from));
    const group = pool.map(near).reduce((best, other) => (other.length > best.length ? other : best));
    const sentence = sentenceOf(group[0].from);
    const startsAt = sentence > 0 ? ends[sentence - 1] : 0;
    const first = Math.max(index(group[0]) - 3, words.findIndex((word) => word.from >= startsAt));
    const final = group[group.length - 1];
    const end = ends[sentence];
    const lastInSentence = words.findLastIndex((word) => word.from < end);
    let last = Math.min(words.findLastIndex((word) => word.from < final.to) + 4, lastInSentence);
    if (lastInSentence - last <= 2) last = lastInSentence;
    // From the sign that opens it: "¿no?", "¿Sabes…".
    let from = Math.min(words[first].from, index(group[0]) === first ? group[0].from : Infinity);
    while (from > 0 && /[¿¡]/.test(text[from - 1])) from--;
    items.push({ key: "middle", line: { code: "fillersMiddle" }, quotes: [{ from, to: endAt(words, last, end) }] });
  }
  return { items, atStart, atOnce: before === 0 ? run.length : 0 };
}

/* ── To draw them ────────────────────────────────────────────────────── */

const sentenceOpens = (text: string, at: number) => /(?:^|[.!?]["'»”]?)\s*$/.test(text.slice(0, at));
const sentenceCloses = (text: string, span: TranscriptSpan) =>
  /[.!?…]$/.test(text.slice(span.from, span.to).trimEnd()) || !text.slice(span.to).trim();

/** A quote in pieces, the fillers apart, with "…" where it is cut. */
export function quotePieces(
  text: string,
  span: TranscriptSpan,
  marks: TranscriptSpan[],
): { text: string; filler: boolean }[] {
  const pieces: { text: string; filler: boolean }[] = [];
  const add = (piece: string, filler = false) => piece && pieces.push({ text: piece, filler });
  if (!sentenceOpens(text, span.from)) add("…");
  let at = span.from;
  for (const mark of marks) {
    if (mark.from < span.from || mark.to > span.to) continue;
    add(text.slice(at, mark.from));
    add(text.slice(mark.from, mark.to), true);
    at = mark.to;
  }
  add(text.slice(at, span.to).trimEnd());
  if (!sentenceCloses(text, span)) add("…");
  return pieces;
}

/** The same quote with a pause where each filler was. */
export function withPauses(text: string, span: TranscriptSpan, marks: TranscriptSpan[], pause: string): string {
  const gap = "\u0000";
  return quotePieces(text, span, marks)
    .map((piece) => (piece.filler ? gap : piece.text))
    .join("")
    .replace(/[\s,]*\u0000(?:[\s,.]*\u0000)*(?:[\s,]+|$)?/g, ` ${gap} `)
    .replace(/…\s+\u0000/g, `…${gap}`)
    .replace(/\u0000\s+([.;:!?…])/g, `${gap}$1`)
    .replace(/([¿¡])\s*\u0000\s*/g, `${gap} $1`)
    .replace(/\u0000/g, pause)
    .trim();
}
