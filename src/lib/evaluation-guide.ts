import type { Locale } from "@/lib/i18n";

/**
 * "How Eloq scores you" (Settings → Help): the scoring rules in plain
 * words. Every number here is the one the scorers actually use — the caps
 * in realismCap(), the pace ranges, the reading rule — so keep the two in
 * step when either changes (src/services/analysis/engine.ts,
 * src/services/ai/challenge-evaluator.ts).
 */
export interface EvaluationGuide {
  title: string;
  intro: string;
  scaleTitle: string;
  /** Same bands and names as the label shown on every result. */
  scale: { range: string; label: string; text: string; score: number }[];
  scaleNote: string;
  measuredTitle: string;
  measuredIntro: string;
  measured: { name: string; text: string }[];
  judgedTitle: string;
  judgedIntro: string;
  judged: { name: string; text: string }[];
  challengesTitle: string;
  challenges: { type: "improvise" | "reading" | "explain" | "noFillers" | "story" | "eyeContact"; text: string }[];
  lowTitle: string;
  lowIntro: string;
  weakest: { name: string; text: string };
  capsTitle: string;
  caps: { when: string; max: string }[];
  tipsTitle: string;
  tips: string[];
}

const es: EvaluationGuide = {
  title: "Cómo te evalúa Eloq",
  intro:
    "Cada vez que hablas, Eloq escucha tu grabación, la pasa a texto y la revisa frase a frase. La nota va de 0 a 100 y es honesta a propósito: no regala puntos. Así, cuando sube, sabes que has mejorado de verdad.",
  scaleTitle: "La escala",
  scale: [
    { range: "90–100", label: "Excelente", score: 95, text: "Nivel profesional. Claro, bien construido y prácticamente sin fallos." },
    { range: "75–89", label: "Muy bien", score: 82, text: "Claro y bien hilado, con fallos pequeños que casi no se notan." },
    { range: "60–74", label: "Bien", score: 67, text: "Se entiende y tiene una idea, pero hay cosas que restan: dudas, repeticiones, un final flojo." },
    { range: "45–59", label: "Regular", score: 52, text: "Hablas todo el rato, pero das vueltas, faltan ejemplos o hay muchas muletillas." },
    { range: "0–44", label: "A mejorar", score: 25, text: "Casi no se dice nada, se sale del tema o hay dudas constantes. Un 25 es una nota normal para una toma así." },
  ],
  scaleNote:
    "La mayoría de la gente empieza entre 40 y 65. Es lo normal: la nota está para que veas tu avance, no para quedar bien.",
  measuredTitle: "Lo que se mide con exactitud",
  measuredIntro: "Estas cosas no son opinión: se cuentan en tu grabación.",
  measured: [
    { name: "Ritmo", text: "Palabras por minuto. Hablando, lo ideal es entre 110 y 165; leyendo en voz alta, entre 130 y 170." },
    { name: "Muletillas", text: "«Eh», «o sea», «bueno», «pues», «en plan»… Se cuentan una a una y se calculan por minuto. Solo cuentan cuando son relleno, no cuando forman parte de la frase." },
    { name: "Silencios largos", text: "Las pausas de más de 2 segundos en las que te quedas en blanco." },
    { name: "Precisión de lectura", text: "En el reto de leer, qué parte del texto has leído tal cual, sin saltarte ni cambiar palabras." },
    { name: "Duración", text: "Cuánto has hablado frente al tiempo que te proponías." },
  ],
  judgedTitle: "Lo que se valora de lo que dices",
  judgedIntro: "Esto se valora leyendo lo que has dicho, citando tus propias frases para explicarte cada punto.",
  judged: [
    { name: "Claridad", text: "Se entiende a la primera, sin tener que adivinar qué quieres decir." },
    { name: "Estructura", text: "Un inicio, un desarrollo y un cierre. Aunque sea en un minuto." },
    { name: "Seguridad", text: "Frases afirmativas. Un «creo que», «no sé» o «a lo mejor» en cada frase resta." },
    { name: "Argumentos", text: "Ejemplos, datos o razones que respaldan lo que dices." },
    { name: "Inicio y cierre", text: "¿Enganchas desde la primera frase? ¿Terminas con una idea clara?" },
    { name: "Precisión y naturalidad", text: "Palabras concretas, frases de un largo razonable y tu forma de hablar." },
  ],
  challengesTitle: "Cada reto tiene sus reglas",
  challenges: [
    { type: "improvise", text: "Tres partes que cuentan igual: estructura (arranque, hilo y cierre), claridad (sencillez, ejemplos e ir al grano) y fluidez (muletillas, pausas y ritmo). No hace falta seguir ningún esquema. Si dices muy poco, la nota no pasa de 40, y si te sales del tema, de 30." },
    { type: "reading", text: "Las palabras no son tuyas, así que solo cuenta cómo lees. La nota es la media de tres partes: pausas en los signos, ritmo y leer sin bloqueos (silencios de 5 segundos o más). Si no paras en casi ningún signo, no pasa de 60. Y nunca puede superar en más de 15 puntos tu precisión de lectura." },
    { type: "explain", text: "Dos partes que cuentan igual: explicación (palabras sencillas, ejemplos con cosas conocidas y datos correctos) y fluidez (muletillas, pausas y ritmo). Un dato solo baja la nota si es seguro que está mal. Si dices muy poco, la nota no pasa de 40, y si te sales del tema, de 30." },
    { type: "noFillers", text: "Las muletillas son 80 de cada 100 puntos. Los otros 20, hablar sin bloqueos (silencios de 5 segundos o más). Si dices muy poco, la nota no pasa de 40, y si te sales del tema, de 30." },
    { type: "story", text: "Tres partes que cuentan igual: estructura (introducción, nudo, desenlace e hilo), claridad (sencillez, ejemplos e ir al grano) y fluidez (muletillas, pausas y ritmo). Puedes contarla en el orden que quieras. Si dices muy poco, la nota no pasa de 40, y si te sales del tema, de 30." },
    { type: "eyeContact", text: "La cámara mide en tu móvil qué parte del minuto le miras a los ojos al avatar (el 40% de la nota). También cuentan que convenzas sobre el tema, la fluidez y la seguridad. Con menos de un 30% de contacto visual, la nota no pasa de 45." },
  ],
  lowTitle: "¿Por qué me ha salido una nota baja?",
  lowIntro: "Hay dos reglas que hacen que la nota sea realista. «Improvisa», «Cuenta una historia», «Explícalo fácil», «Lectura sorpresa» y «Cero muletillas» no las usan, tienen las suyas:",
  weakest: {
    name: "Tu punto más flojo pesa más",
    text: "La nota no es una media simple. Si lo haces bien en cuatro cosas y mal en una, esa una baja la nota más de lo que lo haría una media. Por ejemplo: 80, 80, 80 y 30 no da 68, da 56.",
  },
  capsTitle: "Hay problemas que ponen un máximo a la nota, por bien que esté lo demás:",
  caps: [
    { when: "Decir muy poco (menos de 25 palabras)", max: "25" },
    { when: "Menos de 50 palabras", max: "40" },
    { when: "Salirte del tema", max: "30" },
    { when: "12 muletillas o más por minuto", max: "40" },
    { when: "8 muletillas o más por minuto", max: "55" },
    { when: "5 muletillas o más por minuto", max: "70" },
    { when: "Hablar muy despacio (menos de 60 palabras por minuto)", max: "45" },
    { when: "Menos de 85 palabras por minuto", max: "65" },
    { when: "Quedarte en blanco 4 veces o más", max: "50" },
    { when: "Quedarte en blanco 3 veces", max: "62" },
    { when: "En una presentación, hablar menos del 40 % del tiempo previsto", max: "45" },
    { when: "Hablar menos del 60 % del tiempo previsto", max: "65" },
  ],
  tipsTitle: "Para sacarle partido",
  tips: [
    "Graba en un sitio tranquilo, con el móvil a un palmo de la boca.",
    "Lee el consejo para el siguiente intento: es lo que más rápido sube la nota.",
    "Compárate contigo mismo. Subir de 45 a 60 es un avance enorme.",
  ],
};

const en: EvaluationGuide = {
  title: "How Eloq scores you",
  intro:
    "Every time you speak, Eloq listens to your recording, turns it into text and goes through it sentence by sentence. The score runs from 0 to 100 and it is honest on purpose: no free points. So when it goes up, you know you really improved.",
  scaleTitle: "The scale",
  scale: [
    { range: "90–100", label: "Excellent", score: 95, text: "Professional level. Clear, well built and practically flawless." },
    { range: "75–89", label: "Great", score: 82, text: "Clear and well connected, with small flaws you barely notice." },
    { range: "60–74", label: "Good", score: 67, text: "Easy to follow and has a point, but some things hold it back: hesitation, repetition, a weak ending." },
    { range: "45–59", label: "Fair", score: 52, text: "You keep talking, but go round in circles, lack examples or use lots of fillers." },
    { range: "0–44", label: "Needs work", score: 25, text: "Hardly anything said, off topic or constant hesitation. A 25 is a normal score for a take like that." },
  ],
  scaleNote: "Most people start between 40 and 65. That's normal: the score is there to show your progress, not to flatter you.",
  measuredTitle: "What is measured exactly",
  measuredIntro: "These aren't opinions: they're counted in your recording.",
  measured: [
    { name: "Pace", text: "Words per minute. Speaking, 110 to 165 is ideal; reading aloud, 130 to 170." },
    { name: "Fillers", text: "“Um”, “uh”, “like”, “you know”, “so”… Counted one by one, per minute. They only count when they're filler, not when they're part of the sentence." },
    { name: "Long silences", text: "Pauses of more than 2 seconds where you go blank." },
    { name: "Reading accuracy", text: "In the reading challenge, how much of the text you read exactly, without skipping or changing words." },
    { name: "Length", text: "How long you spoke compared with the time you aimed for." },
  ],
  judgedTitle: "What is judged in what you say",
  judgedIntro: "This is judged by reading what you said, quoting your own sentences to explain each point.",
  judged: [
    { name: "Clarity", text: "It's understood the first time, without guessing what you mean." },
    { name: "Structure", text: "A beginning, a middle and an end. Even in one minute." },
    { name: "Confidence", text: "Assertive sentences. An “I think”, “I don't know” or “maybe” in every sentence costs points." },
    { name: "Arguments", text: "Examples, facts or reasons that back up what you say." },
    { name: "Opening and closing", text: "Do you hook from the first sentence? Do you end on a clear idea?" },
    { name: "Precision and naturalness", text: "Concrete words, sentences of a sensible length, and your own way of speaking." },
  ],
  challengesTitle: "Each challenge has its own rules",
  challenges: [
    { type: "improvise", text: "Three parts that count the same: structure (opening, thread and ending), clarity (simplicity, examples and getting to the point) and fluency (fillers, pauses and pace). You don't have to follow any outline. If you say very little, the score can't go above 40, and if you go off topic, 30." },
    { type: "reading", text: "The words aren't yours, so only your reading counts. The score is the average of three parts: pausing at the punctuation, pace, and reading without blanks (silences of 5 seconds or more). If you hardly stop at any punctuation mark, it can't go above 60. And it can never be more than 15 points above your reading accuracy." },
    { type: "explain", text: "Two parts that count the same: explanation (plain words, examples with familiar things and correct facts) and fluency (fillers, pauses and pace). A fact only lowers the score if it is certainly wrong. If you say very little, the score can't go above 40, and if you go off topic, 30." },
    { type: "noFillers", text: "Fillers are 80 of every 100 points. The other 20 are for speaking without blanks (silences of 5 seconds or more). If you say very little, the score can't go above 40, and if you go off topic, 30." },
    { type: "story", text: "Three parts that count the same: structure (introduction, turning point, outcome and thread), clarity (simplicity, examples and getting to the point) and fluency (fillers, pauses and pace). Tell it in any order you like. If you say very little, the score can't go above 40, and if you go off topic, 30." },
    { type: "eyeContact", text: "The camera measures, on your phone, how much of the minute you look the avatar in the eyes (40% of the score). Making your case on the topic, fluency and confidence count too. Under 30% eye contact, the score can't go above 45." },
  ],
  lowTitle: "Why did I get a low score?",
  lowIntro: "Two rules keep the score realistic. “Improvise”, “Tell a story”, “Explain it simply”, “Surprise reading” and “Zero fillers” don't use them, they have their own:",
  weakest: {
    name: "Your weakest point weighs more",
    text: "The score isn't a plain average. If you do four things well and one badly, that one pulls the score down more than an average would. For example: 80, 80, 80 and 30 doesn't give 68, it gives 56.",
  },
  capsTitle: "Some problems cap the score, however good the rest is:",
  caps: [
    { when: "Saying very little (under 25 words)", max: "25" },
    { when: "Under 50 words", max: "40" },
    { when: "Going off topic", max: "30" },
    { when: "12 or more fillers per minute", max: "40" },
    { when: "8 or more fillers per minute", max: "55" },
    { when: "5 or more fillers per minute", max: "70" },
    { when: "Speaking very slowly (under 60 words per minute)", max: "45" },
    { when: "Under 85 words per minute", max: "65" },
    { when: "Going blank 4 times or more", max: "50" },
    { when: "Going blank 3 times", max: "62" },
    { when: "In a presentation, speaking under 40% of the planned time", max: "45" },
    { when: "Speaking under 60% of the planned time", max: "65" },
  ],
  tipsTitle: "Getting the most out of it",
  tips: [
    "Record somewhere quiet, with the phone a hand's width from your mouth.",
    "Read the tip for your next attempt: it's the fastest way up.",
    "Compare yourself with yourself. Going from 45 to 60 is huge progress.",
  ],
};

const fr: EvaluationGuide = {
  title: "Comment Eloq t'évalue",
  intro:
    "Chaque fois que tu parles, Eloq écoute ton enregistrement, le transcrit et le passe en revue phrase par phrase. La note va de 0 à 100 et elle est honnête exprès : aucun point offert. Quand elle monte, tu sais que tu as vraiment progressé.",
  scaleTitle: "L'échelle",
  scale: [
    { range: "90–100", label: "Excellent", score: 95, text: "Niveau professionnel. Clair, bien construit et pratiquement sans défaut." },
    { range: "75–89", label: "Très bien", score: 82, text: "Clair et bien enchaîné, avec de petits défauts qu'on remarque à peine." },
    { range: "60–74", label: "Bien", score: 67, text: "On comprend et il y a une idée, mais certaines choses pénalisent : hésitations, répétitions, une fin faible." },
    { range: "45–59", label: "Moyen", score: 52, text: "Tu parles tout le temps, mais tu tournes en rond, il manque des exemples ou il y a beaucoup de tics." },
    { range: "0–44", label: "À travailler", score: 25, text: "Presque rien n'est dit, hors sujet ou hésitations constantes. Un 25 est une note normale pour une prise comme ça." },
  ],
  scaleNote: "La plupart des gens commencent entre 40 et 65. C'est normal : la note sert à voir ta progression, pas à te flatter.",
  measuredTitle: "Ce qui est mesuré exactement",
  measuredIntro: "Ce ne sont pas des avis : c'est compté dans ton enregistrement.",
  measured: [
    { name: "Rythme", text: "Mots par minute. À l'oral, l'idéal est entre 110 et 165 ; en lecture à voix haute, entre 130 et 170." },
    { name: "Tics de langage", text: "« Euh », « genre », « du coup », « bah », « en fait »… Comptés un par un, par minute. Seulement quand ils servent de remplissage, pas quand ils font partie de la phrase." },
    { name: "Longs silences", text: "Les pauses de plus de 2 secondes où tu as un blanc." },
    { name: "Précision de lecture", text: "Dans le défi de lecture, quelle part du texte tu as lue telle quelle, sans sauter ni changer de mots." },
    { name: "Durée", text: "Combien de temps tu as parlé par rapport au temps prévu." },
  ],
  judgedTitle: "Ce qui est évalué dans ce que tu dis",
  judgedIntro: "C'est évalué en lisant ce que tu as dit, en citant tes propres phrases pour expliquer chaque point.",
  judged: [
    { name: "Clarté", text: "On comprend du premier coup, sans deviner ce que tu veux dire." },
    { name: "Structure", text: "Un début, un développement et une fin. Même en une minute." },
    { name: "Assurance", text: "Des phrases affirmatives. Un « je crois », « je sais pas » ou « peut-être » à chaque phrase coûte des points." },
    { name: "Arguments", text: "Des exemples, des chiffres ou des raisons qui appuient ce que tu dis." },
    { name: "Début et fin", text: "Tu accroches dès la première phrase ? Tu termines sur une idée claire ?" },
    { name: "Précision et naturel", text: "Des mots concrets, des phrases de longueur raisonnable et ta façon de parler." },
  ],
  challengesTitle: "Chaque défi a ses règles",
  challenges: [
    { type: "improvise", text: "Trois parties qui comptent autant : structure (début, fil et fin), clarté (simplicité, exemples et aller droit au but) et fluidité (tics, pauses et rythme). Pas besoin de suivre un plan. Si tu dis très peu de choses, la note ne dépasse pas 40, et hors sujet, 30." },
    { type: "reading", text: "Les mots ne sont pas les tiens, donc seule ta lecture compte. La note est la moyenne de trois parties : les pauses aux signes, le rythme et lire sans blancs (silences de 5 secondes ou plus). Presque aucune pause aux signes : elle ne dépasse pas 60. Et elle ne peut jamais dépasser ta précision de lecture de plus de 15 points." },
    { type: "explain", text: "Deux parties qui comptent autant : explication (des mots simples, des exemples avec des choses connues et des faits corrects) et fluidité (tics, pauses et rythme). Un fait ne fait baisser la note que s'il est faux à coup sûr. Si tu dis très peu de choses, la note ne dépasse pas 40, et hors sujet, 30." },
    { type: "noFillers", text: "Les tics comptent pour 80 points sur 100. Les 20 autres, parler sans blancs (silences de 5 secondes ou plus). Si tu dis très peu de choses, la note ne dépasse pas 40, et hors sujet, 30." },
    { type: "story", text: "Trois parties qui comptent autant : structure (introduction, nœud, dénouement et fil), clarté (simplicité, exemples et aller droit au but) et fluidité (tics, pauses et rythme). Raconte-la dans l'ordre que tu veux. Si tu dis très peu de choses, la note ne dépasse pas 40, et hors sujet, 30." },
    { type: "eyeContact", text: "La caméra mesure, sur ton téléphone, quelle part de la minute tu regardes l'avatar dans les yeux (40 % de la note). Convaincre sur le sujet, la fluidité et l'assurance comptent aussi. Sous 30 % de contact visuel, la note ne dépasse pas 45." },
  ],
  lowTitle: "Pourquoi ma note est basse ?",
  lowIntro: "Deux règles rendent la note réaliste. « Improvise », « Raconte une histoire », « Explique simplement », « Lecture surprise » et « Zéro tic de langage » ne les utilisent pas, ils ont les leurs :",
  weakest: {
    name: "Ton point le plus faible pèse plus",
    text: "La note n'est pas une simple moyenne. Si tu réussis quatre choses et en rates une, celle-là fait baisser la note plus qu'une moyenne. Par exemple : 80, 80, 80 et 30 ne donnent pas 68, mais 56.",
  },
  capsTitle: "Certains problèmes plafonnent la note, même si le reste est bon :",
  caps: [
    { when: "Dire très peu (moins de 25 mots)", max: "25" },
    { when: "Moins de 50 mots", max: "40" },
    { when: "Être hors sujet", max: "30" },
    { when: "12 tics ou plus par minute", max: "40" },
    { when: "8 tics ou plus par minute", max: "55" },
    { when: "5 tics ou plus par minute", max: "70" },
    { when: "Parler très lentement (moins de 60 mots par minute)", max: "45" },
    { when: "Moins de 85 mots par minute", max: "65" },
    { when: "Avoir un blanc 4 fois ou plus", max: "50" },
    { when: "Avoir un blanc 3 fois", max: "62" },
    { when: "Dans une présentation, parler moins de 40 % du temps prévu", max: "45" },
    { when: "Parler moins de 60 % du temps prévu", max: "65" },
  ],
  tipsTitle: "Pour en tirer le meilleur",
  tips: [
    "Enregistre dans un endroit calme, le téléphone à une main de ta bouche.",
    "Lis le conseil pour ton prochain essai : c'est ce qui fait monter la note le plus vite.",
    "Compare-toi à toi-même. Passer de 45 à 60, c'est un énorme progrès.",
  ],
};

export const EVALUATION_GUIDE: Record<Locale, EvaluationGuide> = { es, en, fr };
