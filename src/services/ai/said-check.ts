/**
 * Keeps the model from putting words in the speaker's mouth: a sentence it
 * proposes may only use what was said (or the topic), plus the small words
 * any sentence needs. A figure, a name, a place or a claim that wasn't said
 * throws the whole sentence out.
 */

import type { SpeechLanguage } from "@/types";
import { findFillers } from "@/services/analysis/fillers";
import { plainWords } from "@/lib/reading-stops";
import { isNumberWord, isOrdinary, sameRoot } from "./ordinary-words";

const MAX_WORDS = 30;

const list = (words: string) => new Set(words.split(/\s+/));

/** Without accents, as plainWords gives them. No numbers among them. */
const SMALL_WORDS: Record<SpeechLanguage, Set<string>> = {
  es: list(
    `a al ante aquel aquella aqui asi aun aunque cada como con cual cuales cuando cuanto de del desde donde e el ella ellas
    ellos en entonces era eran eres es esa ese eso esos esta estaba estan estas este esto estos estoy fue fueron fui fuimos ha habia han
    has hasta hay he hemos la las le les lo los mas me mi mis mucho muy nada ni no nos nosotros o para pero por porque que
    quien se sea ser si sido siempre sin sobre solo somos son soy su sus tambien tan te tengo tiene tienen todo todos primero primera ultimo ultima demas otro otra otros otras tu un una
    unas uno unos va vamos van voy y ya yo`,
  ),
  en: list(
    `a about all also am an and any are as at be because been but by can could did do does for from had has have he her here his
    how i i'm in is it it's its just me more most my no not of on or our she should so than that that's the their them then
    there these they this those to too us very was we were what when where which who why will with would you your`,
  ),
  fr: list(
    `a ai as au aux avec avait avez avons c'est c'etait car ce cela ces cet cette comme comment d'un d'une dans de des donc du
    elle elles en est et etait ete etre eu il ils j'ai je l la le les leur leurs lui ma mais me mes moi mon n'est ne nos notre
    nous on ont ou par parce pas plus pour pourquoi qu'est qu'il qu'on quand que quel quelle qui sa sans se ses si son sont suis
    sur ta te tes toi ton tous tout tres tu un une va vais vont vos votre vous y`,
  ),
};

export function onlyWhatWasSaid(sentence: string, said: string, language: SpeechLanguage): boolean {
  const words = plainWords(sentence);
  if (words.length < 2 || words.length > MAX_WORDS) return false;
  if (findFillers(sentence, language).some((hit) => hit.filler)) return false;
  const known = new Set(plainWords(said));
  const small = SMALL_WORDS[language];
  const isKnown = (word: string) => known.has(word) || small.has(word);
  // A capital letter anywhere may be a name: that exact word was said.
  for (const [word] of sentence.matchAll(/\p{Lu}[\p{L}\p{M}'’]*/gu)) {
    if (!plainWords(word).every(isKnown)) {
      // Opening a sentence, an ordinary word may be in another form.
      const opens = new RegExp(`(?:^|[.?!…:]\\s+)[¿¡«"“]*${word}`, "u").test(sentence);
      if (!opens) return false;
    }
  }
  return newWords(words, said, language, false).length === 0;
}

/** "Two reasons" or "both of the two" count what the speaker says: they
 *  aren't figures. */
const FEW = /^(dos|tres|two|three|deux|trois)$/;
const COUNTED = /^(razon|idea|motivo|cosa|frase|palabra|parte|reason|thing|sentence|word|part|raison|chose|phrase|mot)/;

const POINTED = /^(las|los|tus|estas|estos|the|your|these|les|tes|ces)$/;
const UNITS = /^(ano|mese?|dia|semana|hora|minuto|vece|euro|kilometro|year|month|day|week|hour|minute|time|mile|an|mois|jour|semaine|heure|fois)s?$/;

/** Any figure, name or place that wasn't said. */
function bringsData(text: string, said: string, language: SpeechLanguage, example: boolean): boolean {
  const words = plainWords(text);
  const known = new Set(plainWords(said));
  const isFigure = (word: string, i: number) => {
    const next = words[i + 1] ?? "";
    if (/^(medi[oa]|demi|half)$/.test(word) && UNITS.test(next)) return !known.has(word);
    if (known.has(word) || !isNumberWord(word, language)) return false;
    if (FEW.test(word) && COUNTED.test(next)) return false;
    return example || /\d/.test(word) || !POINTED.test(words[i - 1] ?? "") || UNITS.test(next);
  };
  if (words.some(isFigure)) return true;
  for (const match of text.matchAll(/\p{Lu}[\p{L}\p{M}'’]*/gu)) {
    if (plainWords(match[0]).every((word) => known.has(word) || SMALL_WORDS[language].has(word))) continue;
    const opens = /(?:^|[.?!…:]\s+)[¿¡«"“]*$/.test(text.slice(0, match.index));
    if (!opens) return true;
  }
  return false;
}

/** For the model's comments, which need words of their own. */
export const addsNoData = (text: string, said: string, language: SpeechLanguage) => !bringsData(text, said, language, false);

/** "l'école" is "école": what goes before doesn't matter. */
const bare = (word: string, language: SpeechLanguage) => (language === "fr" ? word.replace(/^(?:[ldjmtsnc]|qu|jusqu|lorsqu|puisqu)'(?=.)/, "") : word);

const BEFORE_NOUN = /^(el|la|los|las|un|una|mi|mis|tu|tus|su|sus|nuestr[oa]s?|otr[oa]s?|est[ea]|es[ea]|con|de)$/;
const lastVowel = (word: string) => /([aeo])s?$/.exec(word)?.[1];

/** The ones that weren't said, aren't in the topic and do tell something;
 *  without `ordinary`, all but the small ones. */
export function newWords(words: string[], said: string, language: SpeechLanguage, ordinary = true): string[] {
  const known = [...new Set(plainWords(said).flatMap((word) => [word, bare(word, language)]))];
  return words.filter((word, i) => {
    if (SMALL_WORDS[language].has(word) || (ordinary && FEW.test(word)) || known.includes(word)) return false;
    if (ordinary && isOrdinary(word, language)) return false;
    // "mi jefa" isn't "mi jefe".
    const noun = language === "es" && BEFORE_NOUN.test(words[i - 1] ?? "");
    return !known.some((other) => sameRoot(word, other, language) && !(noun && lastVowel(word) !== lastVowel(other)));
  });
}

/** A gap for the speaker to fill in: "llevo ___ haciendo ___". */
const MAX_GAPS = 4;

/**
 * For a sentence put in the speaker's mouth: every word was said, is in the
 * topic or is one of those that tell nothing new, so no person, place,
 * object or event can be made up. Where something is missing, "___".
 */
export function inventsNothing(text: string, said: string, language: SpeechLanguage): boolean {
  if (bringsData(text, said, language, true)) return false;
  if ((text.match(/_{2,}/g) ?? []).length > MAX_GAPS) return false;
  // "a las ___ semanas": what is counted goes with the gap.
  const words = plainWords(text.replace(/_{2,}\s+\p{L}+/gu, (gap) => (UNITS.test(plainWords(gap)[0] ?? "") ? " " : gap)).replace(/_+/g, " ")).map(
    (word) => bare(word, language),
  );
  return words.length >= 3 && newWords(words, said, language).length === 0;
}
