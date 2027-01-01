/**
 * Words a sentence can use without telling anything new: the verbs, adverbs
 * and general nouns any example needs. What someone did, with whom, where
 * and with what never belongs here. Without accents, as plainWords gives
 * them; verbs in their base form plus the irregular ones.
 */

import type { SpeechLanguage } from "@/types";

const list = (words: string) => words.trim().split(/\s+/);

const ORDINARY_WORDS: Record<SpeechLanguage, string[]> = {
  es: list(
    `decir digo dice dicen dices dijo dije dijera dicho diga contar cuento explicar hablar saber sabes supe supo sepa pensar creer querer
    quiero quiere quise poder puedo puede pude pudo podria deber tener tuve tuvo ten tendria hacer hago hace hizo hice hecho haz
    ir iba iban ido venir ven viene vino ver veo ve ves visto vi vio mirar imaginar empezar empece acabar terminar seguir sigo sigue
    siguio quedar dejar llegar pasar ganar elegir elijo elige preferir prefiero defender cambiar entender parecer aparecer sentir
    siento sintio recordar acordar olvidar necesitar buscar encontrar probar intentar ayudar servir sirve poner pon pongo puse
    puso dar doy da dio demos conocer aprender volver salir entrar estuve estuvo estaban haber habia habian hubo habra sera seria
    significar importar gustar merecer notar bastar demostrar demuestra mostrar muestra permitir lograr conseguir evitar mejorar
    crecer aumentar funcionar depender existir suceder ocurrir durar costar cuesta tratar proponer responder preguntar escuchar
    dudar confiar decidir comparar faltar sobrar suponer resultar esperar soler suele disfrutar fijar valer vale interesar
    preocupar repetir repite parar avanzar practicar venga vengan vaya sea sean
    me te se nos tus nuestro nuestra mia mio tuyo tuya suyo cuyo aquel aquellos unos
    vez veces cosa momento idea razon motivo parte final principio manera forma ejemplo verdad dia rato tiempo fin caso pregunta
    respuesta palabra frase diferencia gente persona
    claro simple facil dificil mejor peor bueno buen buena malo mal grande gran pequeno nuevo mismo propio unico igual distinto
    diferente cierto importante rapido despacio pronto tarde antes despues luego ahora hoy nunca jamas casi quiza quizas menos bastante
    entero repente demasiado poco algo alguien nadie todavia incluso ademas tampoco mientras durante demas otro otra aquello eran cerca lejos
    dentro fuera arriba abajo delante detras encima debajo justo`,
  ),
  en: list(
    `say said tell told talk speak spoke think thought know knew known believe want need can't couldn't should shouldn't must may
    might have having get got go goes went gone come came see saw seen look imagine start begin began begun end finish keep kept
    stay leave become became feel felt choose chose prefer change learn understand understood remember forget forgot try tries
    tried help find found make made take took give gave put let seem happen mean meant matter win turn ask answer show explain prove proves allow avoid improve grow work depend exist last cost try wait hope doubt trust
    decide compare miss expect enjoy care worry repeat stop move listen gets says does
    me him them us mine yours hers ours theirs out off up down back around
    time thing moment way reason idea part beginning example truth day lot one point question word kind difference choice person people
    clear simple easy hard good better best bad worse worst big small great new last first next whole same different true real
    right wrong sure only even still already yet again never always ever often maybe almost enough really actually before after
    later soon now today while during until since without within into onto through between much many little few less least own
    other another each every everyone everybody someone somebody anyone anybody nobody something anything nothing everything
    instead though although however also both either neither once if nor
    i'll i'd i've you're you'll you've we're they're isn't aren't wasn't weren't don't doesn't didn't won't wouldn't let's here's
    there's what's who's being were hadn't haven't hasn't`,
  ),
  fr: list(
    `dire dis dit disent raconter parler savoir sais sait savait penser croire crois croit vouloir veux veut voulait pouvoir peux
    peut pouvait pourrait pourra devoir dois doit devait devrait avoir aurai aura aurais aurait avais serai sera serais serait
    etais soit faire fais fait faisait allait irai viens vient venir venu revenir reviens reviendrai voir vois voit vu verra
    verras voyait regarder imaginer commencer finir suivre suis rester laisser arriver passer gagner choisir choisi preferer
    defendre changer comprendre comprends compris sembler sentir rappeler souvenir souviens chercher trouver essayer aider servir
    mettre mets mis donner connaitre connais apprendre appris sortir entrer faut fallait signifier aimer meriter garder demander
    repondre expliquer prendre prends pris prenais devenir suffire suffit prouver montrer permettre permet eviter ameliorer grandir marcher dependre exister
    durer couter proposer ecouter douter decider comparer manquer esperer valoir vaut interesser inquieter repeter arreter avancer
    bouger attendre attend
    nos votre vos leurs mien tien sien
    fois chose moment idee raison facon maniere partie fin debut exemple verite jour temps cas question reponse mot phrase
    difference point personne gens monde
    clair simple facile difficile bon bonne mieux meilleur pire mauvais grand petit nouveau nouvelle propre seul vrai faux
    important different premier dernier autre chaque quelque plusieurs aucun aucune rien jamais toujours souvent encore deja
    bientot tard tot avant apres ensuite puis alors maintenant aujourd'hui demain presque assez trop peu beaucoup moins tant
    aussi vraiment surtout pourtant cependant lorsque pendant depuis entre vers contre devant derriere arriere dessus dessous
    dedans dehors ici ainsi voila celui celle ceux celles dont si`,
  ),
};

/** Numbers, told by their form. Never taken for a form of another word. */
const NUMBERS: Record<SpeechLanguage, RegExp> = {
  es: /^(?:dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\p{L}+|veinte|veinti\p{L}+|(?:tre|cuare|cincue|sese|sete|oche|nove)i?nta|cien(?:to|tos|tas)?|\p{L}+cient[oa]s|quinient[oa]s|mil|miles|millon(?:es)?|\p{L}?illon(?:es)?|mitad(?:es)?|doble|triple|tercio|decenas?|docenas?|quincena|veintena|centenar(?:es)?|millar(?:es)?)$/u,
  en: /^(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\p{L}+teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|hundreds?|thousands?|\p{L}*illions?|half|halves|double|twice|triple|dozens?)$/u,
  fr: /^(?:deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingts?|(?:tre|quara|cinqua|soixa|septa|hui?ta|octa|nona)nte|cents?|mille|milliers?|millions?|milliards?|moitie|double|triple|tiers|dizaines?|douzaines?|quinzaine|vingtaine|trentaine|quarantaine|cinquantaine|soixantaine|centaines?)$/u,
};
export const isNumberWord = (word: string, language: SpeechLanguage) => /\d/.test(word) || NUMBERS[language].test(word);

/** Endings that don't change what a word is about; the longest that leaves
 *  three letters goes. */
const ENDINGS: Record<SpeechLanguage, RegExp> = {
  es: /(?<=\p{L}{3})(?:(?:ar|er|ir|ando|iendo)(?:me|te|se|lo|la|le|nos|los|las|les|melo|telo|selo)|amos|emos|imos|aba[sn]?|abamos|ia[sn]?|iamos|aron|ieron|aste|iste|io|ado|ada|ido|ida|ando|iendo|ar|er|ir|ara[sn]?|era[sn]?|iera[sn]?|ecito|ecita|cito|cita|ito|ita|an|en|as|es|os|a|e|i|o)s?$/u,
  en: /(?<=\p{L}{3})(?:ing|ies|ied|ed|es|er|est|ly|'s|s|e|y)$/u,
  fr: /(?<=\p{L}{3})(?:issons|issent|issait|erais|erait|aient|ions|iez|ons|ent|ais|ait|ant|era|erai|ees|ee|es|er|ez|ir|ai|as|is|it|e|a|s|x|i)$/u,
};

function stem(word: string, language: SpeechLanguage): string {
  const base = word.replace(ENDINGS[language], "");
  // "cuento" and "contar", "juega" and "jugar", "pierde" and "perder".
  if (language === "es") return base.replace(/ue(?=\p{L})/u, "o").replace(/ie(?=\p{L})/u, "e").replace(/u/gu, "o");
  // "essaie" and "essayer"; "stopped" and "stop".
  return language === "fr" ? base.replace(/y$/, "i") : base.replace(/(\p{L})\1$/u, "$1");
}

/** Whether it is one of them, in any form. */
export const isOrdinary = (word: string, language: SpeechLanguage) =>
  ORDINARY_WORDS[language].some((other) => sameRoot(word, other, language));

/** "viaje" and "viajes", "aprendí" and "aprendido"; never two numbers. */
export function sameRoot(a: string, b: string, language: SpeechLanguage): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4 || isNumberWord(a, language) || isNumberWord(b, language)) return false;
  return stem(a, language) === stem(b, language);
}
