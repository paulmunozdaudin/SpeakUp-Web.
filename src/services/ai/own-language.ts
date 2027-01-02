/**
 * Whether a text of the model is in the speaker's language. It is asked for
 * that, but it slips into the language of its instructions; such a text is
 * never shown, and the fixed one of that place is used. Told by its words,
 * with no model: the ones of each language and the way they are written. What
 * the speaker said and what goes between quotation marks don't count against
 * it, nor does a loanword on its own ("feedback"). In doubt, it isn't shown.
 */

import type { SpeechLanguage } from "@/types";
import { plainWords } from "@/lib/reading-stops";
import { isNumberWord, opensComment } from "./ordinary-words";
import { isSmall } from "./said-check";
import { isEveryday, looksLike } from "./word-shape";

const list = (words: string) => new Set(words.trim().split(/\s+/));

/** Besides the small and ordinary ones: what comments about a talk are made
 *  of, and common words that would be taken for another language's. Without
 *  accents, as plainWords gives them. */
const COMMON: Record<SpeechLanguage, Set<string>> = {
  es: list(
    `abierto abierta absurdo accion adelanta adelante ademas ahorro aislamiento algun alguna algunas algunos amigo amigos anade anima ante arranca arranque
    atencion atrapa aprieta ayuda basta bonita bonitas breves buena buenas buenos calle campo capta casa castellano cercana cercano cerrada cerrado
    cierra claridad clara claras claro claros come como comun concisa conciso concreta concretas concretos conexion confunde confusa confusas confusion
    conmigo consejo contigo contexto continua conviene cosas cotidiana cotidiano creible crea cualquier cualquiera cuerpo curiosidad cuidado curva
    da debil decidida decision deja del demasiada demasiadas demasiados desorden despista detalles dibuja dificiles dinero directa directas discurso
    divertida divertido duda durante efecto eficaz ella emocion emocionante emociones enfoque enganchado engancha enredada enredadas enredado
    enseguida enseñanza entendible entra entre error escenas escucha escuchas especifica especifico esfuerzo espacio estilo estructura evidente
    evita explicaciones expresion extensa extenso facilita falta faltan familiar fiel firme flojo floja fluida fluidez fluido frase frases fuerte
    fuertes fuerza gancho general gracia gusto habla hablas hilo hora idea ideas imaginacion imagenes imaginar impacto incompleta incompleto interes
    interesante intencion lado largas largos lejos lenguaje lento ligera linea llama llena lleno logica logico lugar madre memorable mensajes mente
    mezcla mirada mitad muestra mucha muchas muchos mundo muletilla muletillas natural naturalidad negativo ninguna ninguno ningun nivel nota notable
    novedad ocasion oido oraciones orden ordenada ordenado original otra otras padre palabras par pasado pena pesada pie pista poca pocas pocos
    posicion positivo practica precisa preciso presente primer primeras primeros profundidad propuesta publico pueda pues punto puntos realidad recorrido
    recto redonda redondo refuerza relato relacion relacionas relevante relleno remate resalta respuestas resumen rica rico rima ritmo rodeos rotundo rutina
    segunda segundo segura seguro sencilla sencillas sencillez sencillos sensacion sentido sentimiento separada sigue sinceridad situacion situa
    sobra sobran solida solido sorprendente sorprendido suave suelta sueltas sueltos suena suenan suficiente suspense sur tecnica tecnicas tecnicos tema tensa tension
    terminas tipo tono trabajo tras ultimas unica unicas util utiles vaga vagas vale variedad velocidad vida viaje visual vivas vivo viva vistazo voz
    vuelta vuelve cuanta cuantos dime red sale pan pies actor once sin final falto falsa falso corto cortas cortos salta saltos ahi alli acaba acabas
    arriesgada asunto asombro ayer barrio bloque bueno capaz cara carga causa centro comparaciones comparado completo completa comprender conclusiones
    consecuencia contraste cuentas cuerpo cuestion describes desarrollo destaca destacas detallada dominas edad ejemplos elegida elegido empatia
    empieza empiezas encaja entiendes escasa escaso escena espera esperado exacto exagerado expresas extrano fondo frescura futuro grupo guia habitual
    historias hogar humor humano igualdad incluyes informacion intensidad justa larga lectura libre limpio limpia llano llana luz llega llegas
    manos mantienes mencionas metes mano minimo minuto minutos motivos nadie necesaria necesario ninos ofreces oyentes pareces paso pasos pausas
    personajes personal personales planteas popular posible precision problemas profundo proximo queda quedas raro razones reales recuerdos recurso
    repites repeticion repeticiones respeto resultados riesgo sabor salto sencillo sensaciones separa serio sientes siempre silencios simplicidad
    sonido sorpresas temas termina textos tiempos titulo trama transicion transiciones tranquila tranquilo unes usas variado velocidades verbos
    vocabulario cercania dialogos explicas logras mejora practicar pensamiento real total
    capture captures cause causes par pares pare pares tires oral base local legal sensible pose poses pases cite cites invite invites dure lance doble
    principal principales asi algunos evolucion nota notas anecdota anecdotas intriga misterio tranquilidad error errores horrible`,
  ),
  en: list(
    `across action add added adding adds adult advice against ahead along alone already although always among amount another apart argument around aside
    asks attention audience away background balance basic beat bit bits body bold bounces bounce bring brings building but buy calm capture captures care careful
    case catches catchy cause causes chance change chunk clarity clearer cleaner close closes closing cohesive colorful colourful comes comment comments common comparisons compelling
    complete complex conclusion conclude concludes concise concrete conclusions confident confusing connected connecting connection connections contains content context convey conveys
    convincing could cover covers create creates curious daily deep deeper delivery describe described describes describing detailed details develop developed different difficult direct directly disconnected
    disjointed down dramatic dull during each ear easier effective effort emotion emotional emotions emphasis emphasise emphasize energy engages engage engaging english entertaining
    evening event events everyday evokes exciting experience explaining explains explanations express expressed expresses expression extra eyes face fact facts
    fails fall falls familiar family far fast father feature feelings few fine finished first fits flat flow flows flowing focus focused focuses follow followed following follows food force friend friends
    funny general gets getting given gives giving goes great ground grabs guess habit half hand hands happens happened hardly hear heard hearing helpful helping helps high highlights hooked house however human
    illustrate illustrates images imagery impact important improved include included includes including incomplete information inside interest interesting into intriguing introduces introduction
    issue items it job kept keeps key kids lack lacked lacking lacks language large later laugh lead leads leading left less letting level life light likes lines link linked linking links list listen listeners listening
    little lively live logical logic long longer look looks loose lots loud love made main makes making manner many meaningful meandering memorable memories memory mention mentioned mentions mind minute minutes missing mix
    mixed moments mood morning mostly mother move moves moving muddled narrative natural naturally near needed needs next nice night nobody noise none note nothing noticeable numbers
    offer offers off often once one ones only opened opening openings opens order ordinary others our out outcome over overall own pace paint paints paragraph parts past path
    pause people personal phrases phrase picture pictures piece pieces place places plain plot points portray power powerful practical practice precise present presents pretty previous provide provided provides providing
    quick quickly quiet quite quotes raises rambles rambling rather reach reaches read real relatable relate related relates relating relevant repeated repeats repetitive resolution
    resolved result results rhythm rich road room rushed sad same saving scattered scenes sea see seems sense sensory sentence sentences sequence setting several shape share shared shares sharp
    shift shifts short shorter show showing shown shows side simpler simplicity simply sin sit situation skills slow slowly smooth smoothly solid solution some son soon sound sounds space
    speaker specific specifics speech spoken staying step sticks stories straightforward strong stronger structure structured stuck stumbles style sudden suddenly sum summary support supporting supports supposed surprising
    take takes talk talks tangents tangled tense tension terms than thanks thing things thoughtful thoughts throughout tie tied ties tiny together tone topics total touch touching transition transitions trail trails try turn turning twist
    unclear uncertain under understandable understanding understood unexpected unfinished unfocused unique unnecessary unrelated until up upon use used useful uses using usually vague vaguely value variety varied
    very video views vivid voice wait walk wanders warm warmth water ways weak well whole why wide wonder wonders wordy words work works world writing year years young your era
    idea ideas plus good job keep spoke tell told you final finally finale original visual
    habitual suspense precision decision decisions confusion impression impressions complicated exact accent lecture intention intentions imagination
    large effects evident intense intensity actor red pan error horrible possible importance grand public present passage image intrigue surprises
    sensation conviction introduction description variation continue continues passion simplify vocabulary arrive arrives arrival anecdote anecdotes
    money cash fuel sugar salt price prices rise rises tax taxes debt loan loans bank banks air particle particles heat cold blood heart brain wave waves
    oil engine engines car cars plant plants animal animals skin bone bones rock rocks stone stones ball balls earth star stars ice rain wind
    file mere note notes pauses rhythm sober age serve served route sort court main local legal moral oral sensible base`,
  ),
  fr: list(
    `abord absence accent accroche accrocheur action agreable aide ailleurs ajoute ajoutes allure ambiance ami amis amour amuse amusant amusante amusement anecdote appui
    attention aucune auditeurs autour avance belle belles besoin bonne bref breve but c'est calme captivant captivante captive car caractere claire clairement claires clairs clarte
    clef cle cloture coherent coherence commences comparaisons complet complete complexe complexes comprehensible concis concise conclus concrete concretes concrets confus confuse
    confusion confuses connexion conseil contexte continue conviction convaincant convaincante coule court courtes courts creer cree crees curiosite debute decousu decousues decris decrit description destin
    detaille detaillee details deroule detours deux directement discours donne donnes doute drole dynamique effet efficace efficaces elan eloigne emotion emotions emmele emmelees encore energie enfant enfants ennui enchaine enchainent
    enchainement entend entends environ espace esprit essentiel etape etapes evidente exact exacte exacts excellent excellente explications explique expliques expression expressions famille fidele file finale finit
    flou floue flous fluide fluidite force fort forte fortes forts frappant frappante general generale gros grosse habituel histoires humour idees images imagee imagees imagine impact implique impression inattendu
    information informations interessant interessante intrigue intrigant introduit inutile inutiles jeu joli jolie justesse l'auditeur l'idee langage langue lance lecture leger legere lent lien liens ligne limpide logique loin lourd lourde lumiere
    main maison manque manquent matin melange melangees memorable mention mentionnes mentionne mere message messages minute minutes mise mots montre montres moitie mystere naturel naturelle naturellement net nette nettes nom nombre
    nouvelles nuance ordre oral orale original originale ouvre ouvres parfait parfois parle parles partage partie parties passage passages passe pauses pensee perd perds pere personnel personnelle personnelles personnages petites petits peur phrases pied place plaisir
    plutot points positif pose poses posee pratique precis precise precisement precises premieres premiers presence present presente presentes presque pres principal principale prends progresse propos public puissant puissante qualite quotidien quotidienne
    racontes raconte rapide rapidement rapport realite recit relie relies reliees repetition repetitions repete repetes resolution ressens ressenti resultat reussi reussie reussis rend rends reste restent reste rythme saisit sauts sautes
    scenes sens sensation sensations sentiment sentiments serre seulement silences simples simplement simplicite situation soir solide solides solution sonne sonnent souffle sourire souvenirs specifique specifiques structure structuree suit
    suite sujets sur surprenant surprenante surprises tension termes termines tete texte tissu titre ton tourne touchant touchante tous toute toutes trace trait transition transitions transmet transmets travail tres triste trop trouve trouves type utile utiles utilises utilise
    valeur vague vagues varie variee vers verbe vie vif vite vive vivant vivante vivantes visuel visuelle vocabulaire voix voyage chute chemin choses claire cela celle coeur corps dechaine lors malgre meme memes notamment parmi sinon sous tandis selon
    ni es vas bien mal coup coups effort efforts evolution note notes haute haut defi defis relever entendu lu perdu perdue perdus exercice exercices faite faites
    final finales finalement absence capture captures cause causes contact content contente important importante importantes importants impressions
    instant intention intentions long longs longues moral mine observation opinions pages part parts partent pars passion plan plans possible possibles rare
    rares rire rires risque risques sensible source style suspense table talent tensions unique uniques usage visible chance change culture distance explose
    extrait arrive arrives oublie oublies oublier saute cherche public intense intensite mysterieux base local legal total totale horrible erreur erreurs
    precision decision decisions impact emotionnel emotionnelle`,
  ),
};

/** Ways of writing that aren't of that language, accents included. */
const STRANGE: Record<SpeechLanguage, RegExp> = {
  es: /(?<!^)[st]ion$|^(?!kil).*k|w|th|sh|gh|ph|tt|pp|ss|ff|mm|nn|dd|bb|gg|[çàèìòùâêîôûëïœæ]|[bcfghkmpqtv]$|[^aeiouáéíóúü]s$|[^aeou]y$|(?<!qu)ier$|[^aeiouáéíóú][iu]$|'/u,
  en: /[áéíóúñüàèìòùâêîôûëïçœ]|(?:[aei]ndo|mente|cion|[ai]d[oa]s?|aient|eux|euse)$/u,
  fr: /[áíóúñì]|w|[^aeiouéè]o$|ia$|sh|gh|[^aeiou]y$|ings?$|(?:[aei]ndo|mente|cion|[ai]d[oa]s?)$/u,
};

/** "L'histoire", "qu'on": only French puts words together like this. */
const ELIDED = /^(?:[ldjmtsnc]|qu|jusqu|lorsqu|puisqu)'(?=.)/;

const others = (language: SpeechLanguage) => (["es", "en", "fr"] as const).filter((other) => other !== language);

function belongs(word: string, language: SpeechLanguage): boolean {
  const known = (one: string) => isSmall(one, language) || opensComment(one, language) || COMMON[language].has(one) || isNumberWord(one, language);
  return known(word) || (language === "fr" && ELIDED.test(word)) || (language === "en" && /\p{L}'(?:s|d|ll|re|ve|m)$|n't$/u.test(word));
}

/** Said and written the same everywhere. */
const EVERYWHERE = "test software hardware internet web online email marketing feedback club chip app zoom jeans hobby sushi kiwi ketchup iceberg whisky sandwich".split(" ");
/** Common words of another language that are also used as they are. */
const LOANS = new Set([...EVERYWHERE, ..."focus hook show speech mix live power look job kids flow plot beat feeling twist team story".split(" ")]);

interface Evidence {
  /** Words of this language, and the most that are of one of the others. */
  own: number;
  other: number;
  /** Words of another language, or written in a way that isn't of this one. */
  strange: number;
  /** "The", "avec", "para": no loanword brings them. */
  small: boolean;
}

function evidence(text: string, said: Set<string>, language: SpeechLanguage, example: boolean): Evidence {
  const rivals = others(language);
  const shared = [0, 0];
  const found: Evidence = { own: 0, other: 0, strange: 0, small: false };
  for (const [raw] of text.replace(/’/g, "'").matchAll(/[\p{L}\p{M}]+(?:'[\p{L}\p{M}]+)*/gu)) {
    const written = raw.toLowerCase().normalize("NFC");
    const [word = ""] = plainWords(written);
    const own = belongs(word, language) && !(language === "es" && /[st]ion$/.test(written));
    if (said.has(word) && (example || !own)) {
      if (example) found.own++;
      continue;
    }
    if (own) found.own++;
    if (LOANS.has(word)) continue;
    const of = rivals.map((rival) => belongs(word, rival));
    of.forEach((yes, i) => yes && shared[i]++);
    if (own) continue;
    if (of.includes(true) || STRANGE[language].test(written)) found.strange++;
    if (rivals.some((rival) => isSmall(word, rival) || (rival === "fr" && ELIDED.test(word)))) found.small = true;
  }
  return { ...found, other: Math.max(...shared) };
}

/**
 * `said`: the transcript and the topic. With `example`, a text made of what
 * was said, or a few words of it: with nothing against it, it is taken.
 */
export function isInLanguage(text: string, said: string, language: SpeechLanguage, example = false): boolean {
  const known = new Set(plainWords(said));
  const sentences = text
    .replace(/[«“"][^»”"]*[»”"]/g, " ")
    .split(/(?<=[.!?…:;])\s+/)
    .map((sentence) => evidence(sentence, known, language, example));
  const isOther = ({ own, other, strange, small }: Evidence) => small || other > own || (strange > 0 && Math.max(other, strange) >= own);
  if (sentences.some(isOther)) return false;
  return example || sentences.some((one) => one.own > 0);
}

/** Endings that hardly any word of the others has. */
const ENDINGS: Record<SpeechLanguage, RegExp> = {
  es: /(?:[dt]ad|tud|cion|eza|anza|ncia|ill[oa]|miento|aje|ador|[aei]rse)s?$|.{3}[^l]ar$/,
  en: /(?:ness|ship|hood|less|ful|tion|[^aeiou]y|ght|ck)$/,
  fr: /(?:eur|euse|oire?|ette|eau|aille|ouille|iere|isse|euil|onge|ement|eux)s?$/,
};
/** How much more a word that no list has must look like the language than
 *  like another one. English is the one that slips in, and French shares most
 *  of its spelling. */
const SURE: Record<SpeechLanguage, Partial<Record<SpeechLanguage, number>>> = {
  es: { en: 1.5, fr: -1 },
  en: { es: -2, fr: -2 },
  fr: { en: 2, es: 0 },
};
/** Next to words that are only of that language. */
const IN_COMPANY = 3;

/**
 * The same for a few words on their own ("trocitos diminutos"), where there
 * is hardly anything around to tell: every one of them has to be of that
 * language, or look like it. In doubt, no.
 */
export function areInLanguage(text: string, said: string, language: SpeechLanguage): boolean {
  const known = new Set(plainWords(said));
  const isOf = (word: string, one: SpeechLanguage) => belongs(word, one) || isEveryday(word, one);
  const doubts: string[] = [];
  let sure = 0;
  let own = 0;
  for (const [raw] of text.replace(/’/g, "'").matchAll(/[\p{L}\p{M}]+(?:'[\p{L}\p{M}]+)*/gu)) {
    const written = raw.toLowerCase().normalize("NFC");
    const [word = ""] = plainWords(written);
    const rivals = others(language).filter((other) => isOf(word, other));
    if (isOf(word, language)) {
      own++;
      if (!rivals.length) sure++;
    } else if (known.has(word) || EVERYWHERE.includes(word)) own++;
    else if (rivals.length || STRANGE[language].test(written)) return false;
    else if (language !== "en" && (language === "es" ? /[áíóúñ]/ : /[àâçéèêîôùûœ]/).test(written)) sure++;
    else if (ENDINGS[language].test(word)) own++;
    else doubts.push(word);
  }
  const enough = (word: string) => others(language).every((other) => looksLike(word, language, other) > SURE[language][other]! - (sure ? IN_COMPANY : 0));
  return own + sure + doubts.length > 0 && doubts.every(enough);
}
