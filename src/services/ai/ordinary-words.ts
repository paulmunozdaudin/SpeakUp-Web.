/**
 * Words a sentence can use without telling anything new: the verbs, adverbs
 * and general nouns any example needs. What someone did, with whom, where
 * and with what never belongs here. Without accents, as plainWords gives
 * them. Every form is written out (verbs by their conjugation), never
 * compared by its root: "casa" isn't "caso", nor "novio" "nuevo".
 */

import type { SpeechLanguage } from "@/types";

const list = (words: string) => words.trim().split(/\s+/);

/* ── Every form of a word ────────────────────────────────────────────── */

const CLITICS = list("me te se lo la le nos los las les");

/** "pensar:piens" is a verb whose stressed root changes. Regular forms; the
 *  irregular ones are written apart. */
function spanishVerb(entry: string): string[] {
  const [verb, strong = verb.slice(0, -2)] = entry.split(":");
  const root = verb.slice(0, -2);
  const ar = verb.endsWith("ar");
  // "busco" but "busque", "llego" but "llegue", "empiezo" but "empiece".
  const soft = (stem: string) => (ar ? stem.replace(/c$/, "qu").replace(/g$/, "gu").replace(/z$/, "c") : stem);
  const ends = (stem: string, endings: string) => list(endings).map((ending) => stem + ending);
  const common = [verb, ...CLITICS.map((clitic) => verb + clitic), ...ends(verb, "e as a emos an ia ias iamos ian")];
  return ar
    ? [
        ...common,
        ...ends(strong, "o as a an"),
        ...ends(soft(strong), "e es en"),
        ...ends(soft(root), "e emos"),
        ...ends(root, "amos aste o aron aba abas abamos aban ara aras aramos aran ando ado"),
      ]
    : [
        ...common,
        ...ends(strong, "o es e en a as an"),
        ...ends(root, "emos imos amos i iste io ieron ia ias iamos ian iera ieras ieramos ieran iendo ido"),
      ];
}

/** Spanish nouns in singular and plural; adjectives in -o also in -a. */
const spanishNoun = (word: string) => [word, word + (/[aeiou]$/.test(word) ? "s" : "es")];
const spanishAdjective = (word: string) =>
  word.endsWith("o") ? ["o", "a", "os", "as"].map((ending) => word.slice(0, -1) + ending) : spanishNoun(word);

function englishVerb(verb: string): string[] {
  const shortVowel = /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(verb);
  const base = shortVowel ? verb + verb.slice(-1) : verb.replace(/e$/, "");
  const past = /[^aeiou]y$/.test(verb) ? `${verb.slice(0, -1)}ied` : `${base}ed`;
  return [verb, englishPlural(verb), past, `${/ee$/.test(verb) ? verb : base}ing`];
}
const englishPlural = (word: string) =>
  /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : word + (/(?:[sxz]|ch|sh|o)$/.test(word) ? "es" : "s");

/** Verbs in -er. */
function frenchVerb(verb: string): string[] {
  const root = verb.slice(0, -2);
  // "mangeons"; "essaie" beside "essayer".
  const open = /g$/.test(root) ? `${root}e` : root;
  const weak = root.replace(/y$/, "i");
  return [
    ...list("er ez iez ions ee ees").map((ending) => root + ending),
    ...list("ons ais ait aient ant").map((ending) => open + ending),
    ...list("e es ent era erai eras erais erait erons erez eront").map((ending) => weak + ending),
  ];
}
const frenchPlural = (word: string) => [word, /[sx]$/.test(word) ? word : `${word}s`];
const frenchAdjective = (word: string) => [...frenchPlural(word), ...frenchPlural(/e$/.test(word) ? word : `${word}e`)];

/* ── The list ────────────────────────────────────────────────────────── */

const ORDINARY: Record<SpeechLanguage, Set<string>> = {
  es: new Set([
    ...list(
      `contar:cuent explicar hablar pensar:piens mirar imaginar empezar:empiez acabar terminar quedar dejar llegar pasar ganar
      cambiar recordar:recuerd acordar:acuerd olvidar necesitar buscar encontrar:encuentr probar:prueb intentar ayudar
      costar:cuest importar gustar notar bastar demostrar:demuestr mostrar:muestr lograr evitar mejorar aumentar funcionar durar
      tratar preguntar escuchar dudar confiar comparar faltar sobrar resultar esperar disfrutar fijar interesar preocupar parar
      avanzar practicar entrar
      defender:defiend entender:entiend deber creer aprender volver:vuelv depender suceder ocurrir responder permitir decidir
      existir repetir:repit`,
    ).flatMap(spanishVerb),
    ...list(
      `decir digo dices dice dicen decimos dije dijo dijiste dijeron dijera decia decian dicho diciendo diga digas digan diria diras dire
      saber se sabes sabe saben sabemos supe supo sepa sepas sabia sabian sabria
      querer quiero quieres quiere quieren queremos quise quiso queria querian quiera quieras quisiera querria
      poder puedo puedes puede pueden podemos pude pudo pudieron podia podian pueda puedas pudiera podria podrias podrian podre podras podra
      tener tengo tienes tiene tienen tenemos tuve tuvo tuvieron tenia tenian tenga tengas tuviera tendria tendre tendra ten teniendo tenido
      hacer hago haces hace hacen hacemos hice hizo hicieron hacia hacian haga hagas hiciera haria hare hara haz hecho haciendo hacerlo hacerme
      ir voy vas va van vamos iba iban ibas ido yendo vaya vayas vayan fuera fueran ire iras ira irme irse
      venir vengo vienes viene vienen vine venia venian venga vengan ven venido
      ver veo ves ve ven vemos vi viste vio vieron veia veian vea veas vean viendo visto verlo verme vera veras
      elegir elijo eliges elige eligen elegimos elegi eligio elegia elija eligiendo elegido elegirlo
      preferir prefiero prefieres prefiere prefieren preferimos preferi prefirio preferia prefiera preferiria preferido
      sentir siento sientes siente sienten sentimos senti sintio sentia sienta sintiendo sentirme sentirse
      seguir sigo sigues sigue siguen seguimos segui siguio seguia siga siguiendo seguido
      servir sirve sirven sirvio servia sirva servido
      parecer parece parecen parecio parecia parezca parecido aparecer aparece aparecen aparecio
      conocer conozco conoces conoce conocen conocemos conoci conocia conozca conociendo conocido
      crecer crece crecen crecio crecido merecer merece merecen merecio merezca
      conseguir consigo consigues consigue consiguen consegui consiguio consiga conseguido
      proponer propongo propone propuse proponia suponer supongo supone suponia
      poner pongo pones pone ponen ponemos puse puso ponia ponga pongas pon poniendo ponerme ponerse ponerlo
      dar doy das da dan damos di dio dieron daba daban daria dando dado demos darme darse darte
      salir salgo sales sale salen salimos sali salio salia salga saliendo salido
      valer vale valen valio valia valga soler suelo suele suelen solia solian
      haber he has ha han hemos hay hubo habia habian habra habria haya hayan habido
      ser era eras eran eramos sera seran seria serian sea seas sean sido siendo fuera fueran
      estar estas estamos estan estaba estabas estabamos estaban estuve estuvo este estando estado estaria
      dijeras dijeran hubiera hubieras hubieran tuvieras tuvieran hicieras hicieran pudieras pudieran quisieras quisieran supiera
      supieran pusiera estuviera estuvieran vinieran
      me te se nos tus nuestro nuestra nuestros nuestras mia mio mios mias tuyo tuya suyo suya cuyo aquel aquello aquellos unos
      vez veces fin buen gran mal claro bien mejor mejores peor peores
      rapido despacio pronto tarde antes despues luego ahora hoy nunca jamas casi quiza quizas menos bastante bastantes
      repente algo alguien nadie todavia incluso ademas tampoco mientras durante demas cerca lejos
      dentro fuera arriba abajo delante detras encima debajo justo`,
    ),
    ...list(
      "cosa momento idea razon motivo parte final principio manera forma ejemplo verdad dia rato tiempo caso pregunta respuesta palabra frase diferencia gente persona",
    ).flatMap(spanishNoun),
    ...list(
      "simple facil dificil bueno malo grande pequeno nuevo mismo propio unico igual distinto diferente cierto importante entero demasiado poco otro mucho",
    ).flatMap(spanishAdjective),
  ]),
  en: new Set([
    ...list(
      `talk need want look start finish stay seem choose happen matter turn ask answer show explain prove allow avoid improve work
      depend exist last try wait hope doubt trust decide compare miss expect enjoy care worry repeat stop move listen change learn
      help change imagine remember`,
    ).flatMap(englishVerb),
    ...list(
      `say says said saying tell tells told telling speak speaks spoke spoken speaking think thinks thought thinking know knows knew known
      knowing believe believes believed can't cannot couldn't should shouldn't must may might have has had having get gets got getting
      go goes going went gone come comes coming came see sees seeing saw seen begin begins beginning began begun end ends ended ending
      keep keeps keeping kept leave leaves leaving left become becomes becoming became feel feels feeling felt chose chosen prefer
      prefers preferred understand understands understood forget forgets forgot forgotten find finds finding found make makes making made
      take takes taking took taken give gives giving gave given put puts putting let lets letting mean means meaning meant win wins
      won winning grow grows growing grew grown cost costs proven shown
      me him them us mine yours hers ours theirs out off up down back around does doing done
      clear clearly simple simply easy easily hard good better best bad worse worst big bigger small smaller great new last first next
      whole same different true truly real really right wrong sure only even still already yet again never always ever often maybe almost
      enough actually before after later soon now today while during until since without within into onto through between much many
      little few less least own other others another each every everyone everybody someone somebody anyone anybody nobody something
      anything nothing everything instead though although however also both either neither once if nor people
      i'll i'd i've you're you'll you've we're they're isn't aren't wasn't weren't don't doesn't didn't won't wouldn't let's here's
      there's what's who's being were hadn't haven't hasn't`,
    ),
    ...list("time thing moment way reason idea part beginning example truth day lot one point question word kind difference choice person").flatMap(
      (word) => [word, englishPlural(word)],
    ),
  ]),
  fr: new Set([
    ...list(
      `raconter parler penser regarder imaginer commencer rester laisser arriver passer gagner preferer changer sembler rappeler chercher
      trouver essayer aider donner aimer meriter garder demander expliquer prouver montrer eviter ameliorer marcher exister durer
      couter proposer ecouter douter decider comparer manquer esperer interesser inquieter repeter arreter avancer bouger`,
    ).flatMap(frenchVerb),
    ...list(
      `dire dis dit disent disait disais disant savoir sais sait savent savait savais su croire crois croit croient croyais cru
      vouloir veux veut veulent voulait voulais voudrais voulu pouvoir peux peut peuvent pouvait pouvais pourrait pourrais pourra pu
      devoir dois doit doivent devait devais devrait devrais avoir aurai aura aurais aurait avais avaient ayant serai sera serais serait
      etais etaient etant soit faire fais fait font faisait faisais ferai fera ferait faisant allait allais allaient irai ira irait
      viens vient viennent venir venait venu venue revenir reviens revient reviendrai revenu voir vois voit voient voyais voyait vu vue
      verra verras finir finis finit finissait fini suivre suis suit suivait suivi choisir choisis choisit choisi
      defendre defends defend defendait defendu comprendre comprends comprend comprennent comprenait compris sentir sens sent sentais
      sentait senti souvenir souviens souvient servir sert servait servi mettre mets met mettent mettait mis mise
      connaitre connais connait connaissais connu apprendre apprends apprend apprenait appris sortir sors sort sortait sorti entrer
      entre faut fallait faudrait signifier signifie repondre reponds repond repondu prendre prends prend prennent prenais prenait pris
      devenir deviens devient devenait devenu suffire suffit suffisait permettre permet permettait permis grandir grandis grandit grandi
      dependre depend dependait valoir vaut valait attendre attends attend attendait attendu aille
      nos votre vos leurs mien mienne tien tienne sien sienne fois temps gens monde bon bons bonne bonnes mieux pire nouveau nouvelle
      seul seule seuls seules faux fausse dernier derniere premier premiere autre autres chaque quelque quelques plusieurs aucun aucune
      rien jamais toujours souvent encore deja bientot tard tot avant apres ensuite puis alors maintenant aujourd'hui demain presque
      assez trop peu beaucoup moins tant aussi vraiment surtout pourtant cependant lorsque pendant depuis vers contre devant
      derriere dessus dessous dedans dehors ici ainsi voila celui celle ceux celles dont si`,
    ),
    ...list("chose moment idee raison facon maniere fin debut exemple verite jour cas question reponse mot phrase difference point personne").flatMap(
      frenchPlural,
    ),
    ...list("clair simple facile difficile meilleur mauvais grand petit propre vrai important different").flatMap(frenchAdjective),
  ]),
};

/** Whether it is one of them. */
export const isOrdinary = (word: string, language: SpeechLanguage) => ORDINARY[language].has(word);

/** What a comment about a talk may open with, besides the ordinary words:
 *  anything else with a capital letter there could be a name. */
const COMMENT_OPENERS: Record<SpeechLanguage, Set<string>> = {
  es: new Set([
    ...list(
      `abrir arrancar cerrar:cierr tardar divagar enlazar saltar cortar unir juntar nombrar sonar:suen enganchar sorprender aclarar
      resumir convencer arrastrar enredar perder:pierd desviar:desvi alargar respirar describir situar presentar plantear rematar
      prometer citar usar quitar sumar anadir lanzar soltar:suelt encadenar mezclar confundir dibujar pintar separar dividir llenar
      apoyar atrapar conectar transmitir guardar narrar relatar simplificar concretar definir comenzar:comienz lucir animar cansar
      despistar romper alejar acercar llevar tirar mover:muev marcar repasar apuntar invitar`,
    ).flatMap(spanishVerb),
    ...list(
      `historia comparacion imagen escena inicio comienzo cierre arranque introduccion desenlace nudo hilo conclusion mensaje opinion
      dato detalle rodeo salto tema punto texto concepto termino explicacion descripcion dialogo silencio pausa problema sorpresa
      postura decision oyente publico anecdota`,
    ).flatMap(spanishNoun),
    ...list("directo sencillo concreto corto largo breve vago confuso bonito").flatMap(spanishAdjective),
    ...list("enseguida aqui asi solo van faltan"),
  ]),
  en: new Set([
    ...list(
      `open close link connect jump drift wander cut join name sound hook surprise clear sum pull lose break describe set present
      raise promise quote use drop add throw mix confuse draw paint separate split fill support lead bring hold land pick`,
    ).flatMap(englishVerb),
    ...list("story comparison image picture scene opening ending start close thread conclusion message opinion fact detail detour jump topic sentence text concept term explanation pause problem surprise listener example").flatMap(
      (word) => [word, englishPlural(word)],
    ),
    ...list("straight short long concrete vague direct lost"),
  ]),
  fr: new Set([
    ...list(
      `enchainer relier sauter couper nommer sonner accrocher eclairer resumer entrainer embrouiller allonger respirer situer presenter poser
      citer utiliser enlever ajouter lancer melanger dessiner separer diviser appuyer terminer fermer demarrer conclure tirer placer`,
    ).flatMap(frenchVerb),
    ...list(
      "histoire comparaison image scene ouverture introduction denouement fil conclusion message opinion fait detail detour saut sujet texte concept terme explication pause probleme surprise auditeur",
    ).flatMap(frenchPlural),
    ...list("direct directe court courte long longue concret concrete vague perdu"),
  ]),
};
export const opensComment = (word: string, language: SpeechLanguage) =>
  isOrdinary(word, language) || COMMENT_OPENERS[language].has(word);

/** Numbers, told by their form. Never taken for a form of another word. */
const NUMBERS: Record<SpeechLanguage, RegExp> = {
  es: /^(?:dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\p{L}+|veinte|veinti\p{L}+|(?:tre|cuare|cincue|sese|sete|oche|nove)i?nta|cien(?:to|tos|tas)?|\p{L}+cient[oa]s|quinient[oa]s|mil|miles|millon(?:es)?|\p{L}?illon(?:es)?|mitad(?:es)?|doble|triple|tercio|decenas?|docenas?|quincena|veintena|centenar(?:es)?|millar(?:es)?)$/u,
  en: /^(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\p{L}+teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|hundreds?|thousands?|\p{L}*illions?|half|halves|double|twice|triple|dozens?)$/u,
  fr: /^(?:deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingts?|(?:tre|quara|cinqua|soixa|septa|hui?ta|octa|nona)nte|cents?|mille|milliers?|millions?|milliards?|moitie|double|triple|tiers|dizaines?|douzaines?|quinzaine|vingtaine|trentaine|quarantaine|cinquantaine|soixantaine|centaines?)$/u,
};
export const isNumberWord = (word: string, language: SpeechLanguage) => /\d/.test(word) || NUMBERS[language].test(word);

/* ── Two forms of a word that was said ───────────────────────────────── */

const isPlural = (one: string, more: string, language: SpeechLanguage) =>
  one.length >= 3 &&
  (language === "es"
    ? spanishNoun(one)[1] === more || (one.endsWith("z") && `${one.slice(0, -1)}ces` === more)
    : language === "en"
      ? englishPlural(one) === more
      : `${one}s` === more || `${one}x` === more);

/** "piedrecitas" and "piedras". */
function isDiminutive(small: string, word: string): boolean {
  const [, root, end] = /^(\p{L}{4,}?)(?:ec|c)?it([oa]s?)$/u.exec(small) ?? [];
  return !!root && root + end === word;
}

/** Verbs with a short root, or whose forms don't share one: only these, which
 *  a root of three letters would mix with other words. */
const SHORT_VERBS: Record<SpeechLanguage, Set<string>[]> = {
  es: [
    ...list("comer beber subir bajar usar pagar tocar sacar tomar jugar:jueg nadar vivir cenar amar lavar atender:atiend rendir:rind pedir:pid").map(
      (verb) => new Set(spanishVerb(verb).filter((form) => !/^(?:como|nada|nadas|bajo|amo|ama)$/.test(form))),
    ),
    ...[
      "andar ando anda andas andan andaba andaban andando andado anduve anduvo",
      "abrir abro abre abres abren abri abrio abrieron abria abrian abra abriendo abierto abierta abiertos abiertas",
      "romper rompo rompe rompen rompi rompio rompieron rompia rompa rompiendo roto rota rotos rotas",
      "leer leo lee lees leen lei leyo leia leian lea leyendo leido",
      "oir oigo oye oyes oyen oi oyo oia oian oiga oyendo oido",
      "caer caigo cae caen cai cayo cayeron caia caian caiga cayendo caido",
      "morir muero muere mueren murio murieron moria muera muriendo muerto",
      "escribir escribo escribe escriben escribi escribio escribia escriba escribiendo escrito escrita",
    ].map((forms) => new Set(list(forms))),
  ],
  en: [],
  fr: [],
};

interface Form {
  root: string;
  kind: "a" | "i" | "any";
}

/** An ending that only verbs have (told by its conjugation), or a vowel that
 *  any word can have. */
const ENDINGS: Record<"es" | "fr", [RegExp, Form["kind"]][]> = {
  es: [
    [/^(\p{L}{4,}?)(?:(?:ar|ando)(?:me|te|se|lo|la|le|nos|los|las|les)?|amos|aba[sn]?|abamos|ad[oa]s?|aron|aste|ara[sn]?|are|aremos|aria[sn]?)$/u, "a"],
    [/^(\p{L}{4,}?)(?:(?:[ei]r|iendo)(?:me|te|se|lo|la|le|nos|los|las|les)?|[ei]mos|ia[sn]?|iamos|ido|idos|ieron|iste|io|i|iera[sn]?|[ei]ria[sn]?)$/u, "i"],
    [/^(\p{L}{4,}?)(?:[aeo]|[ae][sn])$/u, "any"],
  ],
  fr: [
    [/^(\p{L}{4,}?)(?:er|ez|ons|ais|ait|aient|ions|iez|ant|era[is]?|erait|erais|eront|ees?)$/u, "a"],
    [/^(\p{L}{4,}?)(?:ir|iss(?:ent|ons|ez|ais|ait|aient|ant)|ira[is]?|irait)$/u, "i"],
    [/^(\p{L}{4,}?)(?:i|is|it)$/u, "i"],
    [/^(\p{L}{4,}?)(?:e|es|ent)$/u, "any"],
  ],
};
/** Roots that several words share: "parte" isn't "partido", nor "porte"
 *  "porter". */
const SHARED_ROOTS = new Set(list("part mont port punt marc cost cour bouch cont coup mari pint banc libr"));

function forms(word: string, language: "es" | "fr"): Form[] {
  return ENDINGS[language].flatMap(([pattern, kind]) => {
    const root = pattern.exec(word)?.[1];
    if (!root || SHARED_ROOTS.has(root)) return [];
    if (language === "fr") return [{ root: root.replace(/y$/, "i"), kind }];
    // "duermo" and "dormir", "empiezo" and "empezar".
    const even = root.replace(/(?<![qg])ue(?=\p{L})/u, "o").replace(/ie(?=\p{L})/u, "e");
    return even.length >= 4 && !SHARED_ROOTS.has(even) ? [{ root: even.replace(/qu$/, "c").replace(/gu$/, "g").replace(/z$/, "c"), kind }] : [];
  });
}

/** Not a form of the word it looks like. */
const NOT_A_FORM = new Set(list("evening news goods wedding glasses customs arms"));

/** The words an English one may come from. */
function englishBases(word: string): string[] {
  if (NOT_A_FORM.has(word)) return [word];
  const bases = [word];
  const stem = /^(\p{L}{2,}?)(?:s|es|ies|ied|ed|d|ing|ly)$/u.exec(word)?.[1];
  if (!stem) return bases;
  for (const cut of [1, 2, 3]) {
    const root = word.slice(0, -cut);
    for (const base of [root, `${root}e`, `${root}y`, root.replace(/(\p{L})\1$/u, "$1")]) {
      if (base.length >= 3 && (englishVerb(base).includes(word) || (base.length >= 4 && `${base}ly` === word))) bases.push(base);
    }
  }
  return bases;
}

/** "viaje" and "viajes", "aprendí" and "aprendido"; never two numbers. In
 *  doubt ("parto" and "parte"), no. */
export function sameRoot(a: string, b: string, language: SpeechLanguage): boolean {
  if (a === b) return true;
  if (isNumberWord(a, language) || isNumberWord(b, language)) return false;
  if (NOT_A_FORM.has(a) || NOT_A_FORM.has(b)) return false;
  if (isPlural(a, b, language) || isPlural(b, a, language)) return true;
  if (language === "es" && (isDiminutive(a, b) || isDiminutive(b, a))) return true;
  if (SHORT_VERBS[language].some((verb) => verb.has(a) && verb.has(b))) return true;
  if (language === "en") {
    const bases = englishBases(a);
    return englishBases(b).some((base) => bases.includes(base));
  }
  const others = forms(b, language);
  return forms(a, language).some((one) =>
    others.some((other) => one.root === other.root && (one.kind !== "any" || other.kind !== "any") && (one.kind === other.kind || one.kind === "any" || other.kind === "any")),
  );
}
