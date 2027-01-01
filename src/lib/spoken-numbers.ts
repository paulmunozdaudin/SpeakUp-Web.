/**
 * Numbers as they are said and as they are written: "tres mil cuatrocientos"
 * and "3.400" are the same one. Up to the millions, without decimals.
 */

import type { SpeechLanguage } from "@/types";
import type { PlacedWord } from "@/lib/said-quotes";

/** "uno un una=1 dos=2": each word and its number. */
const values = (pairs: string) =>
  new Map(
    pairs
      .trim()
      .split(/\s+/)
      .map((pair): [string, number] => [pair.split("=")[0], Number(pair.split("=")[1])]),
  );

/** Without accents, as plainWords gives them. */
const WORDS: Record<SpeechLanguage, Map<string, number>> = {
  es: values(
    `cero=0 un=1 uno=1 una=1 dos=2 tres=3 cuatro=4 cinco=5 seis=6 siete=7 ocho=8 nueve=9 diez=10 once=11 doce=12 trece=13 catorce=14
    quince=15 dieciseis=16 diecisiete=17 dieciocho=18 diecinueve=19 veinte=20 veintiuno=21 veintiun=21 veintiuna=21 veintidos=22
    veintitres=23 veinticuatro=24 veinticinco=25 veintiseis=26 veintisiete=27 veintiocho=28 veintinueve=29 treinta=30 cuarenta=40
    cincuenta=50 sesenta=60 setenta=70 ochenta=80 noventa=90 cien=100 ciento=100 doscientos=200 doscientas=200 trescientos=300
    trescientas=300 cuatrocientos=400 cuatrocientas=400 quinientos=500 quinientas=500 seiscientos=600 seiscientas=600 setecientos=700
    setecientas=700 ochocientos=800 ochocientas=800 novecientos=900 novecientas=900 mil=1000 millon=1000000 millones=1000000`,
  ),
  en: values(
    `zero=0 one=1 two=2 three=3 four=4 five=5 six=6 seven=7 eight=8 nine=9 ten=10 eleven=11 twelve=12 thirteen=13 fourteen=14 fifteen=15
    sixteen=16 seventeen=17 eighteen=18 nineteen=19 twenty=20 thirty=30 forty=40 fifty=50 sixty=60 seventy=70 eighty=80 ninety=90
    hundred=100 thousand=1000 million=1000000`,
  ),
  fr: values(
    `zero=0 un=1 une=1 deux=2 trois=3 quatre=4 cinq=5 six=6 sept=7 huit=8 neuf=9 dix=10 onze=11 douze=12 treize=13 quatorze=14 quinze=15
    seize=16 vingt=20 vingts=20 trente=30 quarante=40 cinquante=50 soixante=60 cent=100 cents=100 mille=1000 million=1000000
    millions=1000000`,
  ),
};
const AND: Record<SpeechLanguage, string> = { es: "y", en: "and", fr: "et" };

/** The number that starts at a word, and how many words it takes. */
function spokenAt(words: PlacedWord[], start: number, text: string, language: SpeechLanguage): { value: number; length: number } | null {
  const table = WORDS[language];
  const goesOn = (i: number) => i < words.length && !/[^\s-]/.test(text.slice(words[i - 1].to, words[i].from));
  let total = 0;
  /** Below a thousand, so far. */
  let group: number | null = null;
  /** What the next word has to be under to add to it: 0, nothing can. */
  let room = 1000;
  let scale = Infinity;
  let end = start;
  for (let i = start; i < words.length && (i === start || goesOn(i)); i++) {
    let value = table.get(words[i].word);
    if (value === undefined) {
      // "Treinta y dos", "a hundred and five", "vingt et un".
      const next = i > start && words[i].word === AND[language] && goesOn(i + 1) ? table.get(words[i + 1].word) : undefined;
      const fits =
        next !== undefined && next > 0 && (language === "en" ? next < 100 && (group ?? 0) % 100 === 0 && (group ?? 0) + total > 0 : next <= 11 && room === 10);
      if (!fits) break;
      value = next;
      i++;
    }
    if (value >= 1000) {
      if (value >= scale || group === 0) break;
      total += (group ?? 1) * value;
      scale = value;
      group = null;
      room = 1000;
    } else if (value === 100 && language !== "es" && (group === null || (group > 1 && group < 10) || (group === 1 && language === "en"))) {
      group = (group ?? 1) * 100;
      room = 100;
    } else if (language === "fr" && value === 20 && group !== null && group % 100 === 4) {
      // "Quatre-vingt-dix".
      group += 76;
      room = 20;
    } else if (language === "fr" && value >= 10 && value < 20 && group !== null && (group % 100 === 60 || (group % 100 === 80 && room === 20))) {
      group += value;
      room = value === 10 ? 10 : 0;
    } else if (group === null || (value > 0 && value < room)) {
      group = (group ?? 0) + value;
      room = value >= 100 ? 100 : value >= 20 && value % 10 === 0 ? 10 : value === 10 && language === "fr" ? 10 : 0;
    } else break;
    end = i;
  }
  return end > start || table.has(words[start].word) ? { value: total + (group ?? 0), length: end - start + 1 } : null;
}

/** The same words, with each number in one piece and what it is worth. */
export function withNumbers<T extends PlacedWord>(words: T[], text: string, language: SpeechLanguage): (T & { value?: number; digits?: boolean })[] {
  const all: (T & { value?: number; digits?: boolean })[] = [];
  for (let i = 0; i < words.length; ) {
    let length = 1;
    let value: number | undefined;
    const digits = /^\d+$/.test(words[i].word);
    if (digits) {
      // "3.400", "3,400", "3 400".
      let figure = words[i].word;
      while (
        figure.length <= 9 &&
        words[i].word.length <= 3 &&
        /^\d{3}$/.test(words[i + length]?.word ?? "") &&
        /^[.,\u00a0\u202f ]$/.test(text.slice(words[i + length - 1].to, words[i + length].from))
      )
        figure += words[i + length++].word;
      value = Number(figure);
    } else {
      const spoken = spokenAt(words, i, text, language);
      if (spoken) ({ value, length } = spoken);
    }
    const last = words[i + length - 1];
    all.push({
      ...words[i],
      to: last.to,
      word: words.slice(i, i + length).map(({ word }) => word).join(""),
      ...(value === undefined ? {} : { value, digits }),
    });
    i += length;
  }
  return all;
}
