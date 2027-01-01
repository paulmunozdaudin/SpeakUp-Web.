/**
 * Whether a quote of the model proves something: that the speaker said it, and
 * said it that way round. Its capitals, its marks, a filler left out or added
 * in its place, something said twice in a row or two sentences quoted together
 * without "[…]" don't make it false. A word that wasn't said does, and so does
 * a negation added or left out.
 */

import type { SpeechLanguage, TranscriptSpan } from "@/types";
import { plainWords } from "@/lib/reading-stops";
import { GAP, placedWords, type PlacedWord } from "@/lib/said-quotes";
import { findFillers, type FoundFiller } from "@/services/analysis/fillers";

interface Negations {
  /** They reach the words that follow them, up to the end of the clause. */
  far: RegExp;
  /** Only the next word. */
  near: RegExp;
  /** They come after what they deny: "it is not", "j'aime pas". */
  after: RegExp | null;
  /** Another clause starts: "no llovía y salimos". */
  links: RegExp;
}

const NEGATIONS: Record<SpeechLanguage, Negations> = {
  es: {
    far: /^(?:no|nunca|jamas|nadie|ni|tampoco|ningun[oa]?s?|apenas)$/,
    near: /^(?:sin|nada)$/,
    after: null,
    links: /^(?:y|e|pero|porque|aunque|entonces|asi|cuando)$/,
  },
  en: {
    far: /^(?:no|not|never|nobody|nothing|none|neither|nor|cannot|hardly|\p{L}+n't)$/u,
    near: /^without$/,
    after: /^not$/,
    links: /^(?:and|but|because|so|although|then|when)$/,
  },
  fr: {
    far: /^(?:ne|non|pas|jamais|rien|ni|aucune?|n'\p{L}+)$/u,
    near: /^(?:sans|personne)$/,
    after: /^(?:pas|jamais|rien)$/,
    links: /^(?:et|mais|parce|alors|donc|quand)$/,
  },
};

/** How far back a negation is looked for, in words. */
const REACH = 6;
/** "No", on its own, is an answer: "No, es bueno" isn't "No es bueno". */
const ANSWER = /^(?:no|non)$/;
/** With fewer marks than this, the speech-to-text left them out. */
const WORDS_PER_MARK = 40;
const SOUND = /^(?:e+h+m*|e+m+|m{2,}|h+m+|a+h+|u+[mh]+|erm|euh+)$/;
const MARK = /[,.;:!?¿¡…—–]/;
/** Where a quote leaves something out, or ends a sentence. */
const SENTENCE = /\[\s*(?:…|\.{2,})\s*\]|[.!?…;|/\n]/;
const CLOSING = /^[.!?…]+/;

const denies = (word: string, { far, near }: Negations) => far.test(word) || near.test(word);

/** The fillers that say nothing where they are, by the marks around them. */
function emptyFillers(text: string, language: SpeechLanguage, added: boolean): FoundFiller[] {
  const found = findFillers(text, language);
  const plain = (hit: FoundFiller) => plainWords(text.slice(hit.from, hit.to));
  const isSound = (hit: FoundFiller) => plain(hit).every((word) => SOUND.test(word));
  const unmarked = (text.match(/[,.;:!?]/g)?.length ?? 0) * WORDS_PER_MARK < placedWords(text).length;
  return found.filter((hit) => {
    if (isSound(hit)) return true;
    if (!hit.filler) return false;
    const before = text.slice(0, hit.from).trimEnd();
    const after = text.slice(hit.to).trimStart();
    const opens = !before || MARK.test(before.slice(-1)) || MARK.test(text[hit.from]) || found.some((other) => other.to === before.length && other !== hit);
    const closes = !after || MARK.test(after[0]) || MARK.test(text[hit.to - 1]) || found.some((other) => other.from === text.length - after.length && other !== hit);
    // "No sé" and "¿no?" can be left out, never put in.
    if (plain(hit).some((word) => denies(word, NEGATIONS[language]))) return !added && opens && closes;
    if (added) return opens && closes;
    // "I like dogs": in Spanish its place is already settled.
    return language === "es" || opens || closes || unmarked;
  });
}

interface Token extends PlacedWord {
  /** Says nothing where it is. */
  filler: boolean;
  /** Where the "no sé" or "¿no?" it is part of starts: said whole or not at all. */
  whole?: number;
}

function tokens(text: string, language: SpeechLanguage, added: boolean): Token[] {
  const fillers = emptyFillers(text, language, added);
  return placedWords(text).map((one) => {
    const hit = fillers.find(({ from, to }) => from <= one.from && one.to <= to);
    const denied = hit && plainWords(text.slice(hit.from, hit.to)).some((word) => denies(word, NEGATIONS[language]));
    return { ...one, filler: !!hit, ...(denied ? { whole: hit.from } : {}) };
  });
}

export function findProof(quote: string, transcript: string, language: SpeechLanguage): TranscriptSpan[] | null {
  const negations = NEGATIONS[language];
  const words = tokens(transcript, language, false);
  const quoted = tokens(quote, language, true);

  // What can be left out: the fillers and, without them, whatever is said
  // twice in a row ("la gente la gente").
  const extra = words.map(({ filler }) => filler);
  const core = words.flatMap((_, i) => (extra[i] ? [] : [i]));
  for (let size = 1; size <= 4; size++)
    for (let i = size; i + size <= core.length; i++) {
      const again = core.slice(i, i + size);
      if (again.every((at, k) => words[at].word === words[core[i + k - size]].word)) again.forEach((at) => (extra[at] = true));
    }

  const marked = (i: number) => MARK.test(transcript.slice(words[i].to, words[i + 1]?.from));
  const opensClause = (i: number) => negations.links.test(words[i].word) || negations.far.test(words[i].word);
  /** A negation left out just before. */
  const deniedBefore = (first: number) => {
    if (opensClause(first)) return false;
    for (let i = first - 1, left = REACH, next = true; i >= 0 && left > 0; i--) {
      const gap = transcript.slice(words[i].to, words[i + 1].from);
      // "No, eh, es bueno": its marks are the filler's.
      const hesitates = next && (words[i].filler || (i + 1 < first && words[i + 1].filler));
      if ((hesitates ? /[.?!]/ : MARK).test(gap)) return false;
      if (words[i].filler) continue;
      if (negations.far.test(words[i].word) || (next && negations.near.test(words[i].word))) return true;
      if (negations.links.test(words[i].word)) return false;
      next = false;
      left--;
    }
    return false;
  };
  const deniedAfter = (last: number) => {
    let i = last;
    while (i + 1 < words.length && !marked(i) && words[i + 1].filler) i++;
    return !!negations.after && i + 1 < words.length && !marked(i) && negations.after.test(words[i + 1].word);
  };
  /** "No" goes with what follows it in both, or in neither. */
  const ends = (text: string, all: Token[], from: number, to: number) =>
    (to > from + 1 ? /[.?!]/ : /[,.;:?!]/).test(text.slice(all[from].to, all[to].from));
  const sameAnswer = (pairs: [number, number][]) =>
    pairs.every(([at, k], i) => {
      const next = pairs[i + 1];
      if (!next || !ANSWER.test(words[at].word) || denies(words[next[0]].word, negations)) return true;
      return ends(transcript, words, at, next[0]) === ends(quote, quoted, k, next[1]);
    });

  /** `piece`: positions in the quote. */
  const said = (piece: number[], start: number, cut: boolean): { first: number; last: number } | null => {
    for (let first = start; first < words.length; first++) {
      if (words[first].word !== quoted[piece[0]].word) continue;
      const pairs: [number, number][] = [];
      let at = first;
      let k = 0;
      while (k < piece.length) {
        if (at < words.length && words[at].word === quoted[piece[k]].word) pairs.push([at++, piece[k++]]);
        else if (at < words.length && extra[at]) at++;
        else if (quoted[piece[k]].filler) k++;
        else break;
      }
      if (k < piece.length) continue;
      const last = pairs[pairs.length - 1][0];
      // "No […] es bueno": what it denied isn't there.
      // Nor is "no" an end: it goes with what comes next.
      const hangs = (cut ? denies(words[last].word, negations) : ANSWER.test(words[last].word)) && last + 1 < words.length && !marked(last);
      const halved = words.some(({ whole }, i) => whole !== undefined && pairs.some(([w]) => words[w].whole === whole) && !pairs.some(([w]) => w === i));
      if (!hangs && !halved && !deniedBefore(first) && !deniedAfter(last) && sameAnswer(pairs)) return { first, last };
    }
    return null;
  };

  for (const split of [GAP, SENTENCE]) {
    const pieces = quoted
      .reduce<number[][]>((all, token, i) => {
        if (!i || split.test(quote.slice(quoted[i - 1].to, token.from))) all.push([]);
        all[all.length - 1].push(i);
        return all;
      }, [])
      .filter((piece) => piece.some((i) => !quoted[i].filler));
    // Loose words, "la … mañana", show nothing. With its sentences apart, each
    // needs words enough to be one.
    const enough = (piece: number[]) => piece.length > 1;
    if (!pieces.some(enough) || (split === SENTENCE && !pieces.every(enough))) continue;
    let start = 0;
    const spans: TranscriptSpan[] = [];
    for (const [n, piece] of pieces.entries()) {
      const cut = n < pieces.length - 1;
      const bare = piece.slice(piece.findIndex((i) => !quoted[i].filler));
      const found = said(piece, start, cut) ?? said(piece, 0, cut) ?? (enough(bare) ? (said(bare, start, cut) ?? said(bare, 0, cut)) : null);
      if (!found) break;
      const to = words[found.last].to;
      spans.push({ from: words[found.first].from, to: to + (transcript.slice(to).match(CLOSING)?.[0].length ?? 0) });
      start = found.last + 1;
    }
    if (spans.length < pieces.length) continue;
    spans.sort((a, b) => a.from - b.from);
    return spans.reduce<TranscriptSpan[]>((all, span) => {
      const previous = all[all.length - 1];
      if (previous && !plainWords(transcript.slice(previous.to, span.from)).length) previous.to = Math.max(previous.to, span.to);
      else all.push({ ...span });
      return all;
    }, []);
  }
  return null;
}
