/**
 * Whether what the model says of a criterion goes with its score. A line is
 * shown only when it clearly does: a fault below 100, something that works
 * with a 100. When in doubt, the fixed line of that score is used.
 */

const word = (list: string) => new RegExp(`(?<![\\p{L}])(?:${list})(?![\\p{L}])`, "iu");

/** Said with a "no", but good: "no se pierde nadie", "sin esfuerzo". */
const GOOD_NEGATIONS = new RegExp(
  word(
    `(?:no|nadie|sin) (?:se |te )?pierd\\p{L}*(?: nadie)?|sin (?:perder\\p{L}*|esfuerzo|rodeos|saber|dudar)|(?:no )?(?:sobra|falta) nada|nada (?:que )?(?:sobr\\p{L}+|falt\\p{L}+|despist\\p{L}+)|(?:never|nobody|no one|without) (?:gets? |getting )?lost|with(?:out|\\s*no) (?:effort|detours|knowing)|nothing (?:is )?(?:missing|extra)|(?:on )?ne (?:se )?perd \\p{L}+|sans (?:se perdre|effort|détour|savoir|connaître)|rien ne manque|rien qui éloigne|nothing that leads away`,
  ).source,
  "giu",
);

const FAULT = word(
  `no|ni|nunca|ningun\\p{L}*|sin|nada|nadie|pero|aunque|apenas|falt\\p{L}*|demasiad\\p{L}*|podrías|tard\\p{L}+|te (?:vas|desvías|pierdes|quedas|alargas|cortas|saltas|lías|repites)|se (?:pierde|corta|alarga|queda|enreda|hace)\\p{L}*|saltos?|rodeos?|enred\\p{L}+|lí[oa]s?|vag[oa]s?|suelt[oa]s?|mezcl\\p{L}+|confus\\p{L}+|confund\\p{L}+|despist\\p{L}+|cuesta|de golpe|por encima|muy rápido|a medias|sobra\\p{L}*|difícil\\p{L}*|error\\p{L}*|falso|incorrect\\p{L}+|` +
    `not|never|none|nothing|from a distance|nobody|without|hardly|barely|\\p{L}+n['’]t|but|although|missing|lacks?|too|could|late|you (?:go off|drift|wander|repeat|break off|ramble)|gets? lost|jumps?|detours?|tangled|vague\\p{L}*|loose|mix(?:es|ed)?|confus\\p{L}+|distracts?|abrupt\\p{L}*|hard|difficult|wrong|false|mistakes?|errors?|` +
    `ne|n['’]\\p{L}+|jamais|aucun\\p{L}*|de loin|rien|sans|pas|mais|manque\\p{L}*|trop|pourrais|tard|à peine|tu (?:pars|t['’]éloignes|te perds|te répètes|t['’]arrêtes)|se perd|sauts?|détours?|embrouill\\p{L}+|emmêl\\p{L}+|vagues?|mélang\\p{L}+|flou\\p{L}*|difficiles?|faux|fausse|erreurs?`,
);

const PRAISE = word(
  `bien|buen[oa]?s?|mejor|excelente|genial|perfect\\p{L}*|estupend\\p{L}+|fuerte|logras|consigues|` +
    `good|great|nice|well|excellent|strong|clever|` +
    `bon(?:ne)?s?|parfait\\p{L}*|excellente?s?|réussi\\p{L}*|super`,
);

const WORKS = new RegExp(
  `${PRAISE.source}|${
    word(
      `un(?:e|es|en)|enlaz\\p{L}+|conect\\p{L}+|lleva\\p{L}*|(?:se|te) (?:ve|ven|oye|oyen|entiende|entienden|sigue|siguen|sabe|nota|imagina)|clar[oa]s?|sencill\\p{L}+|cort[oa]s|direct[oa]s?|concret[oa]s?|compar\\p{L}+|imagin\\p{L}+|ciert[oa]s?|correct[oa]s?|verdad|engancha\\p{L}*|sorprend\\p{L}+|avanza\\p{L}*|desde el principio|al grano|` +
        `links?|ties?|connects?|leads?|you can (?:see|hear|picture)|clear(?:ly)?|simple|short|direct|concrete|compar\\p{L}+|picture\\p{L}*|true|correct|right|hooks?|surpris\\p{L}+|moves?|from the start|to the point|` +
        `reli\\p{L}+|lie|mène|on (?:voit|entend|comprend|suit|sait|imagine)|clair\\p{L}*|simples?|courtes?|directe?s?|concr[eè]t\\p{L}*|imag\\p{L}+|vrai\\p{L}*|justes?|accroche\\p{L}*|surpren\\p{L}+|avance\\p{L}*|dès le début|droit au but`,
    ).source
  }`,
  "iu",
);

/** Without what is quoted from the speaker, which may have any word in it. */
const ownWords = (text: string) => text.replace(/[«“"][^»”"]*[»”"]/g, " ").replace(GOOD_NEGATIONS, " ");

/** For the line next to the score. After a colon goes what happened in the
 *  talk ("queda claro: no hay hojas"): a fault there isn't the speaker's. */
export function lineFits(line: string, score: number): boolean {
  const text = ownWords(line);
  const [head] = text.split(":");
  const works = WORKS.test(head) && !FAULT.test(head);
  return score < 100 ? !works && FAULT.test(text) && !PRAISE.test(text) : works;
}

/** For the reason inside, which can be longer and needn't praise: only what
 *  clearly says the opposite is out. */
export function reasonFits(why: string, score: number): boolean {
  const text = ownWords(why);
  return score < 100 ? FAULT.test(text) || !PRAISE.test(text) : !FAULT.test(text);
}
