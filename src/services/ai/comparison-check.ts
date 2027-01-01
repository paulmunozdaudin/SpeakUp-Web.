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
  /** "Your", and the only things that can follow it: the ones anyone has.
   *  Whatever else is theirs (people, work, money troubles) is their life. */
  your: RegExp;
  anyones: Set<string>;
  /** The speaker, people of theirs or what happened to them (without accents). */
  personal: RegExp[];
  /** The same, for what only the accents tell. */
  accented?: RegExp;
}

const list = (words: string) => new Set(words.trim().split(/\s+/));

const RULES: Record<SpeechLanguage, Rules> = {
  es: {
    likens: /(?<!\p{L})(?:imagina|imagínate|piensa|como|igual que|parecid[oa]s?|parecen?)(?!\p{L})/iu,
    openers: /^(?:imagina|imaginate|piensa|funciona|ocurre|pasa)$/,
    your: /(?<!\p{L})(?:tus?|tuy[oa]s?)(?!\p{L})(?:\s+propi[oa]s?)?\s*(\p{L}*)/giu,
    anyones: list(
      `mano manos cuerpo cabeza cara ojo ojos oido oidos boca nariz lengua dientes brazo brazos pierna piernas pie pies dedo dedos piel pelo
      espalda estomago pulmones corazon cerebro sangre musculos huesos celulas defensas mente voz sombra peso
      bolsillo bolsillos mochila ropa zapatos abrigo paraguas reloj movil telefono celular computadora ordenador pantalla dinero
      lado alrededor turno`,
    ),
    personal: [
      /\b(?:yo|mi|mis|me|mi[oa]s?|conmigo|nos|nosotr[oa]s|nuestr[oa]s?|vosotr[oa]s|vuestr[oa]s?|os|imaginad|pensad)\b/,
      /\b(?:soy|estoy|voy|tengo|hago|digo|veo|creo|pienso|quiero|puedo|pongo|salgo|vengo|juego|conozco|recuerdo|uso|imagino|cocino|aprendo)\b/,
      /\b(?!(?:extremos|ramos|tramos|gramos|kilogramos|racimos|mismos|ultimos|primos|minimos|maximos|proximos|decimos|animos|optimos|remos|supremos)\b)\p{L}+[aei]mos\b/u,
      // What happened to someone, once: a comparison is in the present.
      /\b(?:ayer|anoche|fui|fue|fueron|era|eras|eran|estuve|estuvo|tuve|tuvo|hice|hizo|hiciste|dije|dijo|habia|tenia|vivia|solia|iba|ibas|iban|diste|has \p{L}+(?:ad|id|t|s|ch)[oa]s?|habias?)\b/u,
      /(?<!\bse )\bviste\b/,
      /\b(?:recuerdas?|acuerdas?|acuerdate|aquel(?:la)? (?:vez|dia|verano|noche)|(?:la|aquella) vez que)\b/,
      /\b(?!(?:silaba|guayaba)s?\b)\p{L}{2,}aba[sn]?\b/u,
      /\b(?!(?:paste|baste|gaste|contraste|desgaste|existe|resiste|insiste|consiste|triste|chiste|viste|aliste)\b)\p{L}{2,}[ai]ste\b/u,
      /\b(?:novi[oa]|marido|espos[oa]|madre|mama|padre|papa|herman[oa]|hij[oa]|ti[oa]|abuel[oa]|abuelit[oa]|(?:bis)?niet[oa]|sobrin[oa]|cunad[oa]|suegr[oa]|yerno|nuera)s?\b/,
      /(?<!numeros? )\bprim[oa]s?\b/,
      /\b(?:tus?|sus?|el|la|los|las|del|al) (?:jef[ea]|vecin[oa]|amig[oa]|ex)s?\b/,
      /^(?!.*\b(?:imagina|piensa|si)\b).*\b(?:vives|trabajas|estudias|entrenas)\b/,
      // "De pequeño", but not "igual de pequeño".
      /(?<!\b(?:igual|algo|nada|lo|tan) )\bde (?:pequen|nin)[oa]s?\b/,
      // "La vacuna que te pusieron".
      /\b\p{L}{2,}(?:aron|ieron|jeron)\b/u,
      // Places and habits of someone: "de la esquina, donde compras siempre".
      /\bde (?:la esquina|toda la vida)\b|\bdel barrio\b/,
      /\b(?:a?donde|que) (?:tu )?(?:(?:te|lo) )?\p{L}+[ae]s (?:tu )?(?:siempre|a diario|cada (?:dia|semana|verano)|tod[oa]s l[oa]s)\b/u,
      /\b(?:a?donde|que) (?:tu )?siempre \p{L}+[ae]s\b/u,
      // "Tu dinero de la herencia": one of a life, not anybody's.
      /\btus? (?:dinero|ropa|zapatos|mochila|abrigo|paraguas|reloj|movil|telefono|celular|computadora|ordenador) (?:del|de l[ao]s?) (?!bolsillo|banco)/,
      // Another meaning in much of Latin America.
      /\bcog(?:er|es?|en|erl[oa]s?|iendo)\b/,
    ],
    // "Vivías", "salías"; "podrías" and "tuberías" are fine.
    accented: /(?<!\p{L})(?:querías|(?!(?:días|mediodías|energías|frías|vías|vacías|mayorías|alegrías|guías|crías|compañías|fotografías|minorías)(?!\p{L}))(?!\p{L}*(?:[aeiou]|[dbr])rías(?!\p{L}))\p{L}+ías)(?!\p{L})|(?<!\p{L})(?!(?:café|té|bebé|puré|qué|porqué|chimpancé|así|aquí|ahí|allí|sí|colibrí|bisturí|paté|canapé|después)(?!\p{L}))(?:\p{L}{2,}[éíó]|\p{L}+[áé]is)(?!\p{L})/iu,
  },
  en: {
    likens: /\b(?:imagine|picture|think of|like|as if|just as|same way)\b/i,
    openers: /^(?:imagine|picture|think)$/,
    your: /\byour(?:s|self)?\b(?:\s+own)?\s*(\p{L}*)/giu,
    anyones: list(
      `hand hands body head face eye eyes ear ears mouth nose tongue teeth arm arms leg legs foot feet finger fingers skin hair back stomach lungs
      heart brain blood muscles bones cells mind voice shadow weight pocket pockets backpack clothes shoes coat umbrella watch phone computer
      screen money side turn`,
    ),
    personal: [
      /\b(?:i|i'm|i've|i'll|i'd|my|me|mine|myself|we|we're|we've|we'll|us|our|ours|let's)\b/,
      /\b(?:yesterday|was|did|went|last (?:night|week|year|summer))\b/,
      /\byou(?: (?:just|first|once|never|always|ever|already|only|almost|finally|\p{L}+ly))? (?!(?:need|feed|bleed|speed|breed|seed|exceed|proceed|succeed)\b)\p{L}+ed\b/u,
      /\byou(?: (?:just|first|once|never|always|ever|already|only|almost|finally|\p{L}+ly))? (?:were|had|did|got|went|saw|made|took|gave|came|said|told|found|left|felt|kept|knew|thought|bought|brought|taught|caught|built|broke|chose|drove|ate|fell|flew|forgot|grew|heard|held|lost|met|paid|ran|rode|sang|sat|sent|slept|sold|spent|spoke|stood|swam|threw|understood|woke|won|wore|wrote|began|drank|drew|fought|lent|learnt|became|quit)\b/u,
      /\byou've\b|\byou have (?:been|had|seen|done|gone|\p{L}+ed)\b/u,
      /\b(?:remember|that time|the time you|the day you)\b/,
      /\b(?:boyfriend|girlfriend|husband|wife|mother|mom|mum|father|dad|brother|sister|son|daughter|uncle|aunt|cousin|nephew|niece|grandma|grandpa|(?:grand|step)(?:mother|father|son|daughter|child|children|parent)|fiancee?)s?\b/,
      /\b(?:your|his|her|the) (?:boss|neighbou?r|friend|ex)(?:e?s)?\b/,
      /^(?!.*\b(?:imagine|picture|think|if)\b).*\byou (?:live|work|study|train)\b/,
      /\bas a (?:kid|child)\b/,
      /\b(?!(?:need|feed|speed|seed)\b)(?:\p{L}+ed|gave|told|taught|made|sent|lent|brought|sold|left|bought|showed) (?:to )?you\b/u,
      /\bwhere you (?:always|usually|often|shop|buy|go|live|work|grew)\b|\byou (?:always|usually) (?:go|buy|shop|eat|visit)\b/,
      /\b(?:on|at|from) the corner\b(?! of)|\bdown the (?:street|road)\b/,
      /\byour (?:money|clothes|shoes|backpack|coat|umbrella|watch|phone|computer) from (?!the bank|your)/,
    ],
  },
  fr: {
    likens: /(?<!\p{L})(?:imagine|pense|comme|pareil|ressemblent?|même façon)(?!\p{L})/iu,
    openers: /^(?:imagine|pense)$/,
    your: /(?<!\p{L})(?:ton|ta|tes|tiens?|tiennes?)(?!\p{L})(?:\s+propres?)?\s*(\p{L}*)/giu,
    anyones: list(
      `main mains corps tete visage oeil yeux oreille oreilles bouche nez langue dents bras jambe jambes pied pieds doigt doigts peau cheveux
      dos ventre estomac poumons coeur cerveau sang muscles os cellules defenses esprit voix ombre poids
      poche poches sac vetements chaussures manteau parapluie montre telephone portable ordinateur ecran argent tour`,
    ),
    personal: [
      /\b(?:je|moi|mon|ma|mes|me|mien|mienne|nous|notre|nos|vous|votre|vos|imaginez|pensez)\b|\b[jm]'/,
      /\b(?:hier|l'an dernier)\b/,
      /(?<!\bsi )(?<!\bimagine que )\btu (?:(?:ne|te|y|en|le|la|les) |[ntl]')*(?!(?:fais|sais|connais|reconnais|parais|disparais|apparais|plais|tais|nais)\b)\p{L}*[^r\s]ais\b/u,
      /\b(?:tu|t') ?(?:es|etais) (?:\p{L}+ )?(?:ne|nee|alle|tombe|parti|venu|devenu|sorti|rentre|arrive|reste|monte|descendu|marie|divorce)e?\b/u,
      // "Tu t'es cassé la jambe", "on t'a donné".
      /\btu (?:ne )?t'(?:es|etais)\b|\bt'(?:a|ont|avait|avaient)\b/,
      /\bdu (?:coin|quartier)\b|\bou tu (?:vas|achetes|manges|fais)\b/,
      /\b(?:ton|tes) (?:argent|sac|vetements|chaussures|manteau|parapluie|montre|telephone|portable|ordinateur) (?:du|des|de (?:la|l')) ?(?!poche|banque)/,
      /\b(?:souviens|rappelles?|la fois ou|le jour ou tu|cet ete la)\b/,
      /\b(?:petit ami|petite amie|copain|copine|mari|mere|maman|pere|papa|frere|soeur|oncle|tante|cousine?|neveu|niece|mamie|papi|petit fils|petits fils|petite fille|gendre|belle fille|epou(?:x|se)|fiancee?)s?\b/,
      /\b(?:ton|ta|tes|son|sa|ses|le|la|les|du|au) (?:chef|cheffe|patronne|voisine?|amie?|ex)s?\b/,
      /\bchez (?:toi|moi|nous)\b/,
      /^(?!.*\b(?:imagine|pense|si)\b).*\btu (?:vis|habites|travailles|etudies)\b/,
    ],
    // "Tu as perdu", "tu avais oublié"; "tu as un seau" is fine.
    accented: /(?<!\p{L})(?:tu (?:(?:ne|les?|la|en|y|lui|leur) |[nl]['’])*|t['’])(?:as|avais)(?: (?:déjà|toujours|jamais|bien|mal|trop|beaucoup|enfin|tout))? (?:(?!(?:peu|ici|aussi)(?!\p{L}))\p{L}{2,}(?:ée?s?|i|u|is|it|ert|eint|aint)|[lvbsep]u|dû|eu|mis|ri)(?!\p{L})/iu,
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
  const { likens, openers, your, anyones, personal, accented } = RULES[language];
  const words = plainWords(text);
  if (words.length < 5 || words.length > MAX_WORDS) return false;
  // Nobody is quoted in it and there is nothing to fill in.
  if (/["«»“”_]/.test(text) || !likens.test(text)) return false;
  if (personal.some((pattern) => pattern.test(plain(text))) || accented?.test(text)) return false;
  if ([...text.matchAll(your)].some(([, next]) => !anyones.has(plain(next)))) return false;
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
