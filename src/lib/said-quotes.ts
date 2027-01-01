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
export const GAP = /\[\s*(?:…|\.{2,})\s*\]|…|\.{3,}/;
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

/** Whether everything a text puts between quotes was really said. */
export function quotesHold(text: string, said: string): boolean {
  return [...text.matchAll(/[«“"]([^»”"]+)[»”"]/g)].every(([, quote]) => findQuote(quote, said, 1) !== null);
}
