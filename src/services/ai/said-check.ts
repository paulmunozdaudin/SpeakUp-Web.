/**
 * Keeps the model from putting words in the speaker's mouth: a sentence it
 * proposes may only use what was said (or the topic), plus the small words
 * any sentence needs. A figure, a name, a place or a claim that wasn't said
 * throws the whole sentence out.
 */

import type { SpeechLanguage } from "@/types";
import { findFillers } from "@/services/analysis/fillers";
import { plainWords } from "@/lib/reading-stops";

const MAX_WORDS = 30;

const list = (words: string) => new Set(words.split(/\s+/));

/** Without accents, as plainWords gives them. No numbers among them. */
const SMALL_WORDS: Record<SpeechLanguage, Set<string>> = {
  es: list(
    `a al ante aquel aquella aqui asi aun aunque cada como con cual cuales cuando cuanto de del desde donde e el ella ellas
    ellos en entonces era eran eres es esa ese eso esos esta estaba estan estas este esto estos estoy fue fueron fui fuimos ha habia han
    has hasta hay he hemos la las le les lo los mas me mi mis mucho muy nada ni no nos nosotros o para pero por porque que
    quien se sea ser si sido siempre sin sobre solo somos son soy su sus tambien tan te tengo tiene tienen todo todos tu un una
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

/** "viaje" and "viajes", "aprendí" and "aprendido". */
function sameRoot(a: string, b: string): boolean {
  const shortest = Math.min(a.length, b.length);
  if (shortest < 4 || /\d/.test(a + b) || Math.abs(a.length - b.length) > 4) return false;
  const needed = shortest >= 6 ? 5 : 4;
  return a.slice(0, needed) === b.slice(0, needed);
}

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
  return words.every((word) => isKnown(word) || [...known].some((other) => sameRoot(word, other)));
}
