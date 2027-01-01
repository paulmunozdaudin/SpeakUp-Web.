/**
 * Whether a quote of the model proves something: that the speaker said it, and
 * said it that way round. Its capitals, its marks, a filler left out or added
 * in its place, something said twice in a row or two sentences quoted together
 * without "[…]" don't make it false. A word that wasn't said does, and so does
 * a negation added or left out. Word for word and in one go, it only fails when
 * the negation is right before it: without marks, the "no" of the sentence
 * before would throw good quotes out. "2" is "dos", and a long quote can miss
 * one small word.
 */

import type { SpeechLanguage, TranscriptSpan } from "@/types";
import { plainWords } from "@/lib/reading-stops";
import { GAP, placedWords, type PlacedWord } from "@/lib/said-quotes";
import { withNumbers } from "@/lib/spoken-numbers";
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
  /** What denies a literal quote, right before it… */
  joined: RegExp;
  /** …unless it closes another denial: "no le vi nunca". */
  closing: RegExp;
  /** …with nothing but these in between: "no me ha gustado". */
  small: RegExp;
  /** They never follow a "no" in its clause: "creo que no yo prefiero". */
  subjects: RegExp;
}

const NEGATIONS: Record<SpeechLanguage, Negations> = {
  es: {
    far: /^(?:no|nunca|jamas|nadie|ni|tampoco|ningun[oa]?s?|apenas)$/,
    near: /^(?:sin|nada)$/,
    after: null,
    links: /^(?:y|e|pero|porque|aunque|entonces|asi|cuando)$/,
    joined: /^(?:no|ni|sin|nunca|jamas|nadie|tampoco|apenas)$/,
    closing: /^(?:nunca|jamas|nadie|tampoco)$/,
    small: /^(?:me|te|se|nos|les?|l[ao]s?|el|una?|h[ae]|ha[ns]|hay|es|son|era|fue|esta|estaba|ser|muy|tan)$/,
    subjects: /^(?:yo|ellas?|ellos|nosotr[oa]s)$/,
  },
  en: {
    far: /^(?:no|not|never|nobody|nothing|none|neither|nor|cannot|hardly|\p{L}+n't)$/u,
    near: /^without$/,
    after: /^not$/,
    links: /^(?:and|but|because|so|although|then|when)$/,
    joined: /^(?:no|not|never|nobody|neither|nor|cannot|hardly|without|\p{L}+n't)$/u,
    closing: /^(?:never|nobody|neither)$/,
    small: /^(?:an?|the|is|are|was|be|been|have|has|had|to|very|really|even|that|too)$/,
    subjects: /^(?:i|he|she|we|they)(?:'\p{L}+)?$/u,
  },
  fr: {
    far: /^(?:ne|non|pas|jamais|rien|ni|aucune?|n'\p{L}+)$/u,
    near: /^(?:sans|personne)$/,
    after: /^(?:pas|jamais|rien)$/,
    links: /^(?:et|mais|parce|alors|donc|quand)$/,
    joined: /^(?:ne|non|pas|jamais|ni|sans|aucune?|n'\p{L}+)$/u,
    closing: /^jamais$/,
    small: /^(?:me|te|se|les?|la|l'|en|y|une?|du|des?|est|ai|as?|ont|etait|tres|trop|si|aussi)$/,
    subjects: /^(?:je|tu|ils?|elles?|on|moi|[jt]'\p{L}+)$/u,
  },
};

/** What a model drops without noticing. Nothing that changes the meaning, like
 *  "si", "sin" or "pero". */
const SMALL: Record<SpeechLanguage, RegExp> = {
  es: /^(?:a|al|de|del|en|con|por|para|el|l[ao]s?|lo|me|te|se|nos|les?|y|e|que|yo|tu|mi|ya|muy|pues|ahi|eso)$/,
  en: /^(?:an?|the|of|to|in|on|at|for|with|and|that|i|you|it|my|so|just|very|there|then)$/,
  fr: /^(?:a|au|aux|de|du|des?|en|dans|pour|avec|les?|la|me|te|se|y|et|que|je|tu|on|ca|mon|ma|tres|la|alors)$/,
};
/** In quotes of this many words or more. */
const LONG_QUOTE = 6;
/** They say nothing either, though nobody counts them as fillers. */
const OPENERS: Record<SpeechLanguage, RegExp> = {
  es: /(?<!\p{L})(?:a ver|la verdad|en fin|vamos|claro|total)(?!\p{L})/giu,
  en: /\b(?:so|yeah|okay|ok|anyway|i guess|i mean)\b/giu,
  fr: /(?<!\p{L})(?:alors|bref|enfin|ben|oui|ouais)(?!\p{L})/giu,
};

/** How far back a negation is looked for, in words. */
const REACH = 6;
/** "No", on its own, is an answer: "No, es bueno" isn't "No es bueno". */
const ANSWER = /^(?:no|non)$/;
const THAT = /^(?:que|that)$/;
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

/** Only fillers, small words or the same one again: it shows nothing. */
function saysNothing(quote: string, language: SpeechLanguage): boolean {
  let left = quote;
  for (const { from, to } of findFillers(quote, language)) left = left.slice(0, from) + " ".repeat(to - from) + left.slice(to);
  const words = new Set(placedWords(left.replace(OPENERS[language], " ")).map(({ word }) => word));
  return words.size < 2 || [...words].every((word) => SMALL[language].test(word) || SOUND.test(word));
}

interface Token extends PlacedWord {
  /** What it is worth, if it is a number, and whether it is in figures. */
  value?: number;
  digits?: boolean;
  /** Says nothing where it is. */
  filler: boolean;
  /** Where the "no sé" or "¿no?" it is part of starts: said whole or not at all. */
  whole?: number;
}

function tokens(text: string, language: SpeechLanguage, added: boolean): Token[] {
  const fillers = emptyFillers(text, language, added);
  return withNumbers(placedWords(text), text, language).map((one) => {
    const hit = fillers.find(({ from, to }) => from <= one.from && one.to <= to);
    const denied = hit && plainWords(text.slice(hit.from, hit.to)).some((word) => denies(word, NEGATIONS[language]));
    return { ...one, filler: !!hit, ...(denied ? { whole: hit.from } : {}) };
  });
}

export function findProof(quote: string, transcript: string, language: SpeechLanguage): TranscriptSpan[] | null {
  const negations = NEGATIONS[language];
  if (saysNothing(quote, language)) return null;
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

  const same = (one: Token, other: Token) =>
    one.word === other.word || (one.value !== undefined && one.value === other.value && !!(one.digits || other.digits));
  /** Small words it can miss. */
  let spare = quoted.length >= LONG_QUOTE ? 1 : 0;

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
  /** The same for a literal quote. */
  const deniedRightBefore = (first: number) => {
    // "No creo que sea bueno": nothing ends in "que".
    if (first && !marked(first - 1) && THAT.test(words[first - 1].word)) return deniedBefore(first);
    // A capital letter starts a sentence, with its marks or without them.
    const opens = /^\p{Lu}/u.test(transcript.slice(words[first].from)) && /\p{Ll}/u.test(transcript);
    if (opens || opensClause(first) || negations.subjects.test(words[first].word)) return false;
    for (let i = first - 1; i >= 0; i--) {
      const hesitates = words[i].filler || (i + 1 < first && words[i + 1].filler);
      if ((hesitates ? /[.?!]/ : MARK).test(transcript.slice(words[i].to, words[i + 1].from))) return false;
      if (words[i].filler || negations.small.test(words[i].word)) continue;
      if (!negations.joined.test(words[i].word)) return false;
      if (!negations.closing.test(words[i].word)) return true;
      for (let k = i - 1; k >= 0 && k >= i - REACH && !marked(k); k--) if (negations.far.test(words[k].word)) return false;
      return true;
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
  const said = (piece: number[], start: number, cut: boolean, literal = false): { first: number; last: number } | null => {
    for (let first = start; first < words.length; first++) {
      if (!same(words[first], quoted[piece[0]])) continue;
      const pairs: [number, number][] = [];
      let at = first;
      let k = 0;
      let missed = 0;
      while (k < piece.length) {
        if (at < words.length && same(words[at], quoted[piece[k]])) pairs.push([at++, piece[k++]]);
        else if (literal) break;
        else if (at < words.length && extra[at]) at++;
        else if (quoted[piece[k]].filler) k++;
        else if (at < words.length && missed < spare && SMALL[language].test(words[at].word) && !marked(at - 1) && !marked(at)) {
          missed++;
          at++;
        } else break;
      }
      if (k < piece.length) continue;
      const last = pairs[pairs.length - 1][0];
      // "No […] es bueno": what it denied isn't there.
      // Nor is "no" an end: it goes with what comes next.
      const hangs = (cut ? denies(words[last].word, negations) : ANSWER.test(words[last].word)) && last + 1 < words.length && !marked(last) && (!literal || (last > first && /[.?!]/.test(transcript.slice(words[last - 1].to, words[last].from))));
      const halved = words.some(({ whole }, i) => whole !== undefined && pairs.some(([w]) => words[w].whole === whole) && !pairs.some(([w]) => w === i));
      if (!hangs && !halved && !(literal ? deniedRightBefore : deniedBefore)(first) && !deniedAfter(last) && sameAnswer(pairs)) {
        spare -= missed;
        return { first, last };
      }
    }
    return null;
  };

  const spanOf = ({ first, last }: { first: number; last: number }): TranscriptSpan => {
    const to = words[last].to;
    return { from: words[first].from, to: to + (transcript.slice(to).match(CLOSING)?.[0].length ?? 0) };
  };
  // Loose words, "la … mañana", show nothing.
  const literal = quoted.length > 1 && quote.split(GAP).some((piece) => placedWords(piece).length > 1) && said([...quoted.keys()], 0, false, true);
  if (literal) return [spanOf(literal)];

  const allowed = spare;
  for (const split of [GAP, SENTENCE]) {
    spare = allowed;
    const pieces = quoted
      .reduce<number[][]>((all, token, i) => {
        if (!i || split.test(quote.slice(quoted[i - 1].to, token.from))) all.push([]);
        all[all.length - 1].push(i);
        return all;
      }, [])
      .filter((piece) => piece.some((i) => !quoted[i].filler));
    // With its sentences apart, each needs words enough to be one.
    const enough = (piece: number[]) => piece.length > 1;
    if (!pieces.some(enough) || (split === SENTENCE && !pieces.every(enough))) continue;
    let start = 0;
    const spans: TranscriptSpan[] = [];
    for (const [n, piece] of pieces.entries()) {
      const cut = n < pieces.length - 1;
      const bare = piece.slice(piece.findIndex((i) => !quoted[i].filler));
      const found = said(piece, start, cut) ?? said(piece, 0, cut) ?? (enough(bare) ? (said(bare, start, cut) ?? said(bare, 0, cut)) : null);
      if (!found) break;
      spans.push(spanOf(found));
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
