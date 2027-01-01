/**
 * Finds in a transcript what someone says was said in it. What is shown
 * between quotes is always the transcript itself, never the text given.
 */

import type { TranscriptSpan } from "@/types";
import { plainWords } from "@/lib/reading-stops";

export interface PlacedWord extends TranscriptSpan {
  /** As plainWords writes it. */
  word: string;
}

/** The words of a text and where each one is. */
export function placedWords(text: string): PlacedWord[] {
  return [...text.matchAll(/[\p{L}\p{N}\p{M}'’]+/gu)].flatMap((m) => {
    const word = plainWords(m[0].replace(/’/g, "'")).join("");
    return word ? [{ word, from: m.index, to: m.index + m[0].length }] : [];
  });
}

/** A quote longer than this is cut. */
const MAX_WORDS = 45;
/** Where a quote leaves something out. */
const GAP = /\[\s*(?:…|\.{2,})\s*\]|…|\.{3,}/;
/** What ends a sentence goes with its last word. */
const CLOSING = /^[.!?…]+/;

/**
 * Where a quote is: its words, one after another, whatever its capitals,
 * accents and punctuation. With "[…]" or "…" in the middle, its pieces in
 * order. Null when any of it wasn't said.
 */
export function findQuote(quote: string, text: string, minWords = 2): TranscriptSpan[] | null {
  const words = placedWords(text);
  const pieces = quote
    .split(GAP)
    .map((piece) => placedWords(piece).map(({ word }) => word))
    .filter((piece) => piece.length > 0);
  if (pieces.reduce((sum, piece) => sum + piece.length, 0) < minWords) return null;
  const spans: TranscriptSpan[] = [];
  let start = 0;
  let left = MAX_WORDS;
  for (const piece of pieces) {
    let at = -1;
    for (let i = start; i + piece.length <= words.length && at < 0; i++) {
      if (piece.every((word, k) => words[i + k].word === word)) at = i;
    }
    if (at < 0) return null;
    start = at + piece.length;
    if (left <= 0) continue;
    const last = words[at + Math.min(piece.length, left) - 1];
    left -= piece.length;
    const closing = text.slice(last.to).match(CLOSING)?.[0].length ?? 0;
    const previous = spans[spans.length - 1];
    // Two pieces with nothing left out between them are one.
    if (previous && !plainWords(text.slice(previous.to, words[at].from)).length) previous.to = last.to + closing;
    else spans.push({ from: words[at].from, to: last.to + closing });
  }
  return spans;
}

/**
 * Like findQuote, for a quote that is proof of something: a filler left out or
 * added, something said twice in a row, or two sentences quoted together without "[…]"
 * don't make it false. Every word it has was said. `fillers`: where they are
 * in the text; `isFiller`, for the words of the quote.
 */
export function findProof(quote: string, text: string, fillers: TranscriptSpan[], isFiller: (word: string) => boolean): TranscriptSpan[] | null {
  // Loose words, "la … mañana", show nothing.
  if (!quote.split(GAP).some((piece) => placedWords(piece).length > 1)) return null;
  const exact = findQuote(quote, text);
  if (exact) return exact;
  const words = placedWords(text);
  // What can be left out: the fillers and, without them, whatever is said
  // twice in a row ("la gente la gente").
  const extra = words.map(({ from, to }) => fillers.some((one) => one.from <= from && to <= one.to));
  const core = words.flatMap((_, i) => (extra[i] ? [] : [i]));
  for (let size = 1; size <= 4; size++)
    for (let i = size; i + size <= core.length; i++) {
      const again = core.slice(i, i + size);
      if (again.every((at, k) => words[at].word === words[core[i + k - size]].word)) again.forEach((at) => (extra[at] = true));
    }
  const said = (piece: string[], start: number): TranscriptSpan | null => {
    for (let i = start; i < words.length; i++) {
      if (words[i].word !== piece[0]) continue;
      let at = i;
      let k = 0;
      let last = i;
      while (k < piece.length && at < words.length) {
        if (words[at].word === piece[k]) {
          last = at++;
          k++;
        } else if (extra[at]) at++;
        else if (isFiller(piece[k])) k++;
        else break;
      }
      while (k < piece.length && isFiller(piece[k])) k++;
      if (k === piece.length) return { from: words[i].from, to: words[last].to + (text.slice(words[last].to).match(CLOSING)?.[0].length ?? 0) };
    }
    return null;
  };
  // With its sentences apart, each needs words enough to be one.
  const ways = [GAP, /\[\s*(?:…|\.{2,})\s*\]|[.!?…;|/\n]+/];
  for (const way of ways) {
    const pieces = quote.split(way).flatMap((piece) => {
      const list = placedWords(piece).map(({ word }) => word);
      return list.every(isFiller) ? [] : [list];
    });
    if (!pieces.length || pieces.reduce((sum, piece) => sum + piece.length, 0) < 2 || (way === ways[1] && pieces.some((piece) => piece.length < 2))) continue;
    let start = 0;
    const spans: TranscriptSpan[] = [];
    for (const piece of pieces) {
      const bare = piece.slice(piece.findIndex((word) => !isFiller(word)));
      const span = said(piece, start) ?? said(piece, 0) ?? (bare.length > 1 ? (said(bare, start) ?? said(bare, 0)) : null);
      if (!span) break;
      spans.push(span);
      start = words.findIndex((word) => word.from >= span.to);
      if (start < 0) start = words.length;
    }
    if (spans.length < pieces.length) continue;
    spans.sort((a, b) => a.from - b.from);
    return spans.reduce<TranscriptSpan[]>((all, span) => {
      const previous = all[all.length - 1];
      if (previous && !plainWords(text.slice(previous.to, span.from)).length) previous.to = Math.max(previous.to, span.to);
      else all.push({ ...span });
      return all;
    }, []);
  }
  return null;
}

/** Whether everything a text puts between quotes was really said. */
export function quotesHold(text: string, said: string): boolean {
  return [...text.matchAll(/[«“"]([^»”"]+)[»”"]/g)].every(([, quote]) => findQuote(quote, said, 1) !== null);
}
