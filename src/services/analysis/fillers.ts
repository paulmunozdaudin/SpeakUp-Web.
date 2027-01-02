/**
 * Where the filler words of a take are, for the challenges that show them.
 *
 * In Spanish, words like "bueno" or "pues" are only filler sometimes ("muy
 * bueno", "pues lo hizo mi abuela"). Here each one found is either sure or
 * left in doubt with a best guess: the model settles those (see
 * fillers-judge), and the guess stands when there is no model. When nothing
 * points to a filler, it isn't counted. English and French keep their list.
 */

import type { SpeechLanguage } from "@/types";
import { FILLERS, fillerPattern } from "@/services/analysis/engine";

export interface FoundFiller {
  /** Positions in the transcript as it is. */
  from: number;
  to: number;
  /** How it is shown: "ehh" and "eeeh" are both "eh". */
  word: string;
  /** Whether it counts, as far as the words around it tell. */
  filler: boolean;
  /** The words around don't settle it. */
  doubt: boolean;
}

interface Token {
  from: number;
  to: number;
  word: string;
}

type Verdict = "sure" | "likely" | "unlikely" | "no";

/** What surrounds a word or phrase. */
interface Around {
  /** Punctuation (or the start / end) right before and right after. */
  before: boolean;
  after: boolean;
  /** …and that after is a question mark: "¿no?". */
  asks: boolean;
  prev: string;
  next: string;
  /** Right after a "y", "pero", "que"… or another filler. */
  linked: boolean;
  /** Words since the previous punctuation. */
  clause: number;
  /** Only a comma (or semicolon) before it. */
  comma: boolean;
}

const set = (words: string) => new Set(words.split(" "));

const LINKS = set("y e pero que porque entonces o");
const BEFORE_GOOD = set(
  "muy un el lo los más tan algo nada es era fue será sería está estaba estuvo estará sea sido ser siendo estar parece parecía qué súper super bastante realmente igual menos demasiado del al este ese aquel mi tu su ningún cualquier tiempo lado",
);
const DETERMINERS = set("un el este ese aquel otro algún ningún cualquier qué cada mismo mi tu su del al de ese dicho único primer segundo todo");
const AFTER_DONT_KNOW = set("si que qué cómo como cuándo cuando dónde donde cuál cual cuáles quién quien cuánto cuánta por nada exactamente bien muy hacer de a");

/** One to three words, in order; longer ones first. */
const SPANISH: { words: string[]; label: string; judge: (around: Around) => Verdict }[] = [
  {
    // "Entonces nada funcionó": "nothing", not a filler.
    words: ["entonces", "nada"],
    label: "entonces nada",
    judge: (a) => (a.after ? "likely" : a.next === "más" ? "no" : "unlikely"),
  },
  { words: ["o", "sea"], label: "o sea", judge: () => "sure" },
  {
    // "Hablan en plan de igualdad", "en plan B".
    words: ["en", "plan"],
    label: "en plan",
    judge: (a) => (!a.after && (a.next === "de" || a.next.length === 1) ? "unlikely" : "likely"),
  },
  {
    // "Lo importante es decir la verdad", "Es decir que no lo que me cuesta".
    words: ["es", "decir"],
    label: "es decir",
    judge: (a) => (a.after || ((a.before || a.linked) && a.next !== "que") ? "likely" : "unlikely"),
  },
  {
    words: ["como", "que"],
    label: "como que",
    judge: (a) => (set("parece parecía hace hacer hacía es era tanto así").has(a.prev) && !a.before ? "no" : "likely"),
  },
  {
    words: ["ya", "sabes"],
    label: "ya sabes",
    judge: (a) => ((a.before || a.linked) && a.after ? "likely" : a.after ? "unlikely" : "no"),
  },
  {
    words: ["no", "sé"],
    label: "no sé",
    judge: (a) =>
      (a.before || a.linked) && a.after ? "likely" : !a.after && AFTER_DONT_KNOW.has(a.next) ? "no" : "unlikely",
  },
  { words: ["básicamente"], label: "básicamente", judge: () => "sure" },
  {
    // "Digamos la verdad".
    words: ["digamos"],
    label: "digamos",
    judge: (a) => (!a.after && /^(?:la|lo|las|los|que)$/.test(a.next) ? "unlikely" : "likely"),
  },
  {
    words: ["bueno"],
    label: "bueno",
    judge: (a) => {
      if (!a.before && BEFORE_GOOD.has(a.prev)) return "no";
      if (!a.before && !a.linked) return "unlikely";
      return !a.after && (a.next === "para" || a.next === "de") ? "unlikely" : "likely";
    },
  },
  {
    words: ["pues"],
    label: "pues",
    judge: (a) => {
      if (a.prev === "así" && !a.before) return "no";
      if (a.linked || a.after) return "likely";
      // "Estaba muy bueno, pues lo hizo mi abuela": it means "because".
      if (!a.before || (a.comma && a.clause >= 3)) return "unlikely";
      return "likely";
    },
  },
  {
    words: ["tipo"],
    label: "tipo",
    judge: (a) => {
      if ((!a.before && DETERMINERS.has(a.prev)) || (!a.after && a.next === "de")) return "no";
      return (a.before || a.linked) && a.after ? "likely" : "unlikely";
    },
  },
  {
    words: ["este"],
    label: "este",
    judge: (a) => (!a.after ? "no" : a.before || a.linked ? "likely" : "unlikely"),
  },
  {
    words: ["vale"],
    label: "vale",
    judge: (a) => ((a.before || a.linked) && a.after ? "likely" : a.before ? "unlikely" : "no"),
  },
  {
    words: ["sabes"],
    label: "¿sabes?",
    judge: (a) => (a.before && a.after ? "likely" : "no"),
  },
  { words: ["no"], label: "¿no?", judge: (a) => (a.before && a.asks && a.prev ? "likely" : "no") },
];

/** Hesitations written in any length. */
const SPANISH_SOUNDS: [RegExp, string][] = [
  [/^e+h+$/, "eh"],
  [/^e+h+m+$/, "ehm"],
  [/^e+m+$/, "emm"],
  [/^(?:m{2,}|h+m+)$/, "mmm"],
  [/^a+h+$/, "ah"],
];

const PUNCTUATION = /[,.;:!?¿¡…()«»"“”—–]/;

function findSpanish(text: string): FoundFiller[] {
  const tokens: Token[] = [...text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)].map((m) => ({
    from: m.index,
    to: m.index + m[0].length,
    word: m[0].toLowerCase().normalize("NFC"),
  }));
  const between = (i: number) => text.slice(i > 0 ? tokens[i - 1].to : 0, i < tokens.length ? tokens[i].from : undefined);
  const sound = (i: number) => SPANISH_SOUNDS.find(([pattern]) => pattern.test(tokens[i]?.word ?? ""))?.[1];
  const found: FoundFiller[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const hesitation = sound(i);
    if (hesitation) {
      found.push({ from: tokens[i].from, to: tokens[i].to, word: hesitation, filler: true, doubt: false });
      continue;
    }
    const entry = SPANISH.find(({ words }) =>
      words.every((word, k) => tokens[i + k]?.word === word && (k === 0 || !PUNCTUATION.test(between(i + k)))),
    );
    if (!entry) continue;
    const last = i + entry.words.length - 1;
    const pre = between(i);
    const post = between(last + 1);
    let clause = 0;
    for (let k = i - 1; k >= 0; k--) {
      clause++;
      if (PUNCTUATION.test(between(k))) break;
    }
    const previous = found[found.length - 1];
    const asks = /^\s*\?/.test(post);
    const verdict = entry.judge({
      before: i === 0 || PUNCTUATION.test(pre),
      after: last === tokens.length - 1 || PUNCTUATION.test(post),
      asks,
      prev: tokens[i - 1]?.word ?? "",
      next: tokens[last + 1]?.word ?? "",
      linked: i > 0 && (LINKS.has(tokens[i - 1].word) || (!!previous?.filler && previous.to >= tokens[i - 1].to)),
      clause,
      comma: /^\s*[,;]\s*$/.test(pre),
    });
    if (verdict !== "no") {
      // "¿no?" goes with its question marks.
      const from = tokens[i].from - (asks ? (pre.match(/¿\s*$/)?.[0].length ?? 0) : 0);
      const to = tokens[last].to + (asks ? (post.match(/^\s*\?/)?.[0].length ?? 0) : 0);
      found.push({ from, to, word: entry.label, filler: verdict === "sure" || verdict === "likely", doubt: verdict !== "sure" });
    }
    i = last;
  }
  return found;
}

export function findFillers(text: string, language: SpeechLanguage): FoundFiller[] {
  if (language === "es") return findSpanish(text);
  const found: FoundFiller[] = [];
  for (const word of [...FILLERS[language]].sort((a, b) => b.length - a.length)) {
    // On the text as it is: in lower case some letters ("İ") take more room,
    // and every position after them would be off.
    for (const match of text.matchAll(new RegExp(fillerPattern(word, language), "giu"))) {
      const from = match.index;
      const to = from + match[0].length;
      if (!found.some((other) => from < other.to && other.from < to)) found.push({ from, to, word, filler: true, doubt: false });
    }
  }
  return found.sort((a, b) => a.from - b.from);
}
