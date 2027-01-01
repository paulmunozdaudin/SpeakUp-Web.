/**
 * The comparison the app proposes when an explanation has none that works:
 * the only example that may use things nobody said. It speaks of the subject
 * with things anyone knows, never of the speaker: no first person, no people,
 * places or events of a life, no names, no figures that weren't said.
 * Whether it is true can't be told here: the model is asked for it.
 */

import type { SpeechLanguage } from "@/types";
import { plainWords } from "@/lib/reading-stops";
import { isNumberWord, isOrdinary } from "./ordinary-words";
import { isSmall, newWords } from "./said-check";

const MAX_WORDS = 45;
/** Written with a capital letter and nobody's name, with its article. */
const IN_THE_SKY = /(?<!\p{L})(?:la Tierra|la Luna|(?:el|al|del) Sol|(?:the )?Earth|the (?:Moon|Sun)|la (?:Terre|Lune)|(?:le|au|du) Soleil)(?!\p{L})/giu;

interface Rules {
  /** Without one of these it isn't a comparison (as written, accents too). */
  likens: RegExp;
  /** Also fine with a capital letter, when they open a sentence. */
  openers: RegExp;
  /** The speaker, or someone or something of theirs (without accents). */
  personal: RegExp[];
  /** The same, for what only the accents tell. */
  accented?: RegExp;
}

const RULES: Record<SpeechLanguage, Rules> = {
  es: {
    likens: /(?<!\p{L})(?:imagina|imagínate|piensa|como|igual que|parecid[oa]s?|parecen?)(?!\p{L})/iu,
    openers: /^(?:imagina|imaginate|piensa|funciona|ocurre|pasa)$/,
    personal: [
      /\b(?:yo|mi|mis|me|mi[oa]s?|conmigo|nos|nosotr[oa]s|nuestr[oa]s?|vosotr[oa]s|vuestr[oa]s?|os|imaginad|pensad)\b/,
      /\b(?:soy|estoy|voy|tengo|hago|digo|veo|creo|pienso|quiero|puedo|pongo|salgo|vengo|juego|conozco|recuerdo|uso|imagino|cocino|aprendo)\b/,
      /\b(?!(?:extremos|ramos|tramos|gramos|kilogramos|racimos|mismos|ultimos|primos|minimos|maximos|proximos|decimos|animos|optimos|remos|supremos)\b)\p{L}+[aei]mos\b/u,
      // What happened to someone, once: a comparison is in the present.
      /\b(?:ayer|anoche|fui|fue|fueron|era|eras|eran|estuve|estuvo|tuve|tuvo|hice|hizo|hiciste|dije|dijo|habia|habias|tenia|tenias|vivia|vivias|solias|solia)\b/,
      /\b(?!(?:silaba|guayaba)s?\b)\p{L}{2,}aba[sn]?\b/u,
      /\b(?!(?:paste|baste|gaste|contraste|desgaste|existe|resiste|insiste|consiste|triste|chiste|viste|aliste)\b)\p{L}{2,}[ai]ste\b/u,
      /\b(?:novi[oa]|marido|espos[oa]|madre|mama|padre|papa|herman[oa]|hij[oa]|ti[oa]|abuel[oa]|abuelit[oa]|sobrin[oa]|cunad[oa]|suegr[oa])s?\b/,
      /(?<!numeros? )\bprim[oa]s?\b/,
      /\b(?:tus?|sus?|el|la|los|las|del|al) (?:jef[ea]|vecin[oa]|amig[oa]|ex)s?\b/,
      /\btus? (?:profesor(?:a|es|as)?|companer[oa]s?|pareja|medico|medica|familia|equipo|gente|casa|piso|departamento|cuarto|habitacion|trabajo|oficina|empresa|barrio|pueblo|ciudad|pais|escuela|colegio|instituto|clase|universidad|infancia|vida|boda|viaje|vacaciones|perr[oa]|gat[oa]|hobby|carrera)\b/,
      /^(?!.*\b(?:imagina|piensa|si)\b).*\b(?:vives|trabajas|estudias|entrenas)\b/,
      /\bde (?:pequen|nin)[oa]s?\b/,
      // Another meaning in much of Latin America.
      /\bcog(?:er|es?|en|erl[oa]s?|iendo)\b/,
    ],
    accented: /(?<!\p{L})(?!(?:café|té|bebé|puré|qué|porqué|chimpancé|así|aquí|ahí|allí|sí|colibrí|bisturí|paté|canapé|después)(?!\p{L}))(?:\p{L}{2,}[éíó]|\p{L}+[áé]is)(?!\p{L})/iu,
  },
  en: {
    likens: /\b(?:imagine|picture|think of|like|as if|just as|same way)\b/i,
    openers: /^(?:imagine|picture|think)$/,
    personal: [
      /\b(?:i|i'm|i've|i'll|i'd|my|me|mine|myself|we|we're|we've|we'll|us|our|ours|let's)\b/,
      /\b(?:yesterday|was|did|went|last (?:night|week|year|summer))\b/,
      /\byou (?:were|had|lived|worked|moved|grew|learned|played|bought|used to)\b/,
      /\b(?:boyfriend|girlfriend|husband|wife|mother|mom|mum|father|dad|brother|sister|son|daughter|uncle|aunt|cousin|nephew|niece|grandma|grandpa|grandmother|grandfather)s?\b/,
      /\b(?:your|his|her|the) (?:boss|neighbou?r|friend|ex)(?:e?s)?\b/,
      /\byour (?:teacher|classmate|colleague|partner|doctor|family|team|house|home|flat|apartment|room|bedroom|job|office|company|neighbou?rhood|town|city|country|school|class|university|college|childhood|life|wedding|trip|holidays?|vacation|dog|cat|hobby)\b/,
      /^(?!.*\b(?:imagine|picture|think|if)\b).*\byou (?:live|work|study|train)\b/,
      /\bas a (?:kid|child)\b/,
    ],
  },
  fr: {
    likens: /(?<!\p{L})(?:imagine|pense|comme|pareil|ressemblent?|même façon)(?!\p{L})/iu,
    openers: /^(?:imagine|pense)$/,
    personal: [
      /\b(?:je|moi|mon|ma|mes|me|mien|mienne|nous|notre|nos|vous|votre|vos|imaginez|pensez)\b|\b[jm]'/,
      /\b(?:hier|l'an dernier)\b/,
      /\bquand tu (?:etais|avais|vivais|jouais)\b/,
      /\b(?:petit ami|petite amie|copain|copine|mari|mere|maman|pere|papa|frere|soeur|oncle|tante|cousine?|neveu|niece|mamie|papi)s?\b/,
      /\b(?:ton|ta|tes|son|sa|ses|le|la|les|du|au) (?:chef|cheffe|patronne|voisine?|amie?|ex)s?\b/,
      /\b(?:ton|ta|tes) (?:fils|fille|femme|patron|prof|professeure?|camarade|collegue|medecin|famille|equipe|maison|appartement|chambre|travail|bureau|entreprise|quartier|village|ville|pays|ecole|college|lycee|classe|universite|enfance|vie|mariage|voyage|vacances|chien|chienne|chat|chatte)s?\b/,
      /\bchez (?:toi|moi|nous)\b/,
      /^(?!.*\b(?:imagine|pense|si)\b).*\btu (?:vis|habites|travailles|etudies)\b/,
    ],
  },
};

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/’/g, "'")
    .replace(/-/g, " ");

export function isSafeComparison(text: string, said: string, language: SpeechLanguage): boolean {
  const { likens, openers, personal, accented } = RULES[language];
  const words = plainWords(text);
  if (words.length < 5 || words.length > MAX_WORDS) return false;
  // Nobody is quoted in it and there is nothing to fill in.
  if (/["«»“”_]/.test(text) || !likens.test(text)) return false;
  if (personal.some((pattern) => pattern.test(plain(text))) || accented?.test(text)) return false;
  const known = new Set(plainWords(said));
  if (words.some((word) => isNumberWord(word, language) && !known.has(word))) return false;
  // A capital letter may be a name.
  const named = text.replace(IN_THE_SKY, (name) => name.toLowerCase());
  for (const match of named.matchAll(/\p{Lu}[\p{L}\p{M}'’]*/gu)) {
    const opens = /(?:^|[.?!…:]\s+)[¿¡]*$/.test(named.slice(0, match.index));
    const fits = (word: string) =>
      known.has(word) || (opens && (isSmall(word, language) || isOrdinary(word, language) || openers.test(word)));
    if (!plainWords(match[0]).every(fits)) return false;
  }
  // It names something of what is being explained.
  const content = words.filter((word) => !isSmall(word, language) && !isOrdinary(word, language));
  return newWords(content, said, language).length < content.length;
}
