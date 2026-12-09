import type { Locale } from "@/lib/i18n";

/**
 * The people you can face in "Look at me". Each one looks and behaves
 * differently, but all of them react only to what is really measured —
 * where you look and for how long — never to anything made up.
 */
export const CHARACTER_IDS = ["audience", "examiner", "investor", "recruiter"] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

export interface CharacterLook {
  /** Base hue of the hologram (HSL degrees). */
  hue: number;
  accessory: "none" | "glasses" | "headset" | "tie";
  /** Mood with your eyes on them, and without. */
  moodLooking: number;
  moodAway: number;
}

export const CHARACTER_LOOKS: Record<CharacterId, CharacterLook> = {
  audience: { hue: 250, accessory: "none", moodLooking: 0.6, moodAway: -0.6 },
  examiner: { hue: 205, accessory: "glasses", moodLooking: 0.05, moodAway: -0.9 },
  investor: { hue: 42, accessory: "tie", moodLooking: 0.35, moodAway: -0.7 },
  recruiter: { hue: 165, accessory: "headset", moodLooking: 0.5, moodAway: -0.5 },
};

export interface CharacterCopy {
  name: string;
  tagline: string;
  topics: string[];
  looking: string;
  away: string;
  /** examiner: after a counted look-away. */
  noted?: string;
  /** investor: when your connection is low. */
  bored?: string;
  /** investor: near the end. */
  hurry?: string;
  /** recruiter: the questions it asks during the take. */
  questions?: string[];
}

type Copy = Record<CharacterId, CharacterCopy> & { pickTitle: string; questionLabel: string };

const es: Copy = {
  pickTitle: "¿A quién quieres convencer?",
  questionLabel: "Te pregunta",
  audience: {
    name: "El público",
    tagline: "Tres caras que te escuchan. Para empezar.",
    topics: [],
    looking: "El público te mira. Mírales a los ojos",
    away: "¡Les has perdido! Vuelve a mirarles",
  },
  examiner: {
    name: "El examinador",
    tagline: "Serio. Anota cada vez que apartas la mirada.",
    topics: [
      "Explica un tema que domines como si fuera un examen oral",
      "Defiende la idea más importante que has aprendido este año",
      "¿Qué cambiarías del sistema educativo?",
      "Explica por qué es importante leer",
      "Presenta un personaje histórico que admires",
      "¿La inteligencia artificial ayuda o perjudica a los estudiantes?",
    ],
    looking: "Te está evaluando. Sostén su mirada",
    away: "Has apartado la mirada. Vuelve a él",
    noted: "Lo ha anotado",
  },
  investor: {
    name: "La inversora",
    tagline: "Impaciente. Si no la enganchas, mira el reloj.",
    topics: [
      "Véndeme tu idea de negocio en un minuto",
      "¿Por qué debería invertir en ti?",
      "Convénceme de comprar el último producto que te encantó",
      "Presenta una app que resolvería un problema de tu día a día",
      "¿Por qué tu proyecto va a funcionar?",
      "Véndeme algo que tengas a mano ahora mismo",
    ],
    looking: "Te escucha. Mírala y convéncela",
    away: "Se está distrayendo. Vuelve a mirarla",
    bored: "Está mirando el reloj: engánchala",
    hurry: "Quedan 15 segundos: cierra con fuerza",
  },
  recruiter: {
    name: "El reclutador",
    tagline: "Te interrumpe con preguntas, como en una entrevista.",
    topics: [
      "Háblame de ti",
      "¿Por qué deberíamos elegirte a ti?",
      "Cuéntame un reto que hayas superado",
      "¿Cuál es tu mayor fortaleza?",
      "¿Dónde te ves dentro de cinco años?",
      "Cuéntame un proyecto del que estés orgulloso",
    ],
    looking: "Te escucha con atención. Mírale",
    away: "Mírale al responder: transmite seguridad",
    questions: [
      "¿Y por qué tú?",
      "¿Me das un ejemplo concreto?",
      "¿Qué aprendiste de eso?",
      "¿Y cuál fue el resultado?",
    ],
  },
};

const en: Copy = {
  pickTitle: "Who do you want to convince?",
  questionLabel: "Asks you",
  audience: {
    name: "The audience",
    tagline: "Three faces listening. A good place to start.",
    topics: [],
    looking: "The audience is watching. Look them in the eyes",
    away: "You lost them! Look back at them",
  },
  examiner: {
    name: "The examiner",
    tagline: "Serious. Notes every time you look away.",
    topics: [
      "Explain a topic you know well as if it were an oral exam",
      "Defend the most important idea you learned this year",
      "What would you change about the education system?",
      "Explain why reading matters",
      "Present a historical figure you admire",
      "Does AI help or harm students?",
    ],
    looking: "He's assessing you. Hold his gaze",
    away: "You looked away. Come back to him",
    noted: "He noted it",
  },
  investor: {
    name: "The investor",
    tagline: "Impatient. If you don't hook her, she checks her watch.",
    topics: [
      "Sell me your business idea in one minute",
      "Why should I invest in you?",
      "Convince me to buy the last product you loved",
      "Pitch an app that would fix a problem in your day",
      "Why will your project work?",
      "Sell me something you have at hand right now",
    ],
    looking: "She's listening. Look at her and convince her",
    away: "She's getting distracted. Look back at her",
    bored: "She's checking her watch: hook her",
    hurry: "15 seconds left: finish strong",
  },
  recruiter: {
    name: "The recruiter",
    tagline: "Interrupts with questions, like a real interview.",
    topics: [
      "Tell me about yourself",
      "Why should we choose you?",
      "Tell me about a challenge you overcame",
      "What's your greatest strength?",
      "Where do you see yourself in five years?",
      "Tell me about a project you're proud of",
    ],
    looking: "He's listening closely. Look at him",
    away: "Look at him as you answer: it shows confidence",
    questions: [
      "And why you?",
      "Can you give me a concrete example?",
      "What did you learn from it?",
      "And what was the result?",
    ],
  },
};

const fr: Copy = {
  pickTitle: "Qui veux-tu convaincre ?",
  questionLabel: "Te demande",
  audience: {
    name: "Le public",
    tagline: "Trois visages qui t'écoutent. Pour commencer.",
    topics: [],
    looking: "Le public te regarde. Regarde-le dans les yeux",
    away: "Tu l'as perdu ! Regarde-le à nouveau",
  },
  examiner: {
    name: "L'examinateur",
    tagline: "Sérieux. Il note chaque fois que tu détournes les yeux.",
    topics: [
      "Explique un sujet que tu maîtrises comme à un oral d'examen",
      "Défends l'idée la plus importante que tu as apprise cette année",
      "Que changerais-tu dans le système éducatif ?",
      "Explique pourquoi lire est important",
      "Présente un personnage historique que tu admires",
      "L'intelligence artificielle aide-t-elle ou nuit-elle aux élèves ?",
    ],
    looking: "Il t'évalue. Soutiens son regard",
    away: "Tu as détourné les yeux. Reviens vers lui",
    noted: "Il l'a noté",
  },
  investor: {
    name: "L'investisseuse",
    tagline: "Impatiente. Si tu ne l'accroches pas, elle regarde sa montre.",
    topics: [
      "Vends-moi ton idée de business en une minute",
      "Pourquoi devrais-je investir en toi ?",
      "Convaincs-moi d'acheter le dernier produit que tu as adoré",
      "Présente une appli qui résoudrait un problème de ton quotidien",
      "Pourquoi ton projet va marcher ?",
      "Vends-moi un objet que tu as sous la main",
    ],
    looking: "Elle t'écoute. Regarde-la et convaincs-la",
    away: "Elle se déconcentre. Regarde-la à nouveau",
    bored: "Elle regarde sa montre : accroche-la",
    hurry: "Plus que 15 secondes : termine en force",
  },
  recruiter: {
    name: "Le recruteur",
    tagline: "Il t'interrompt avec des questions, comme en entretien.",
    topics: [
      "Parle-moi de toi",
      "Pourquoi devrions-nous te choisir ?",
      "Raconte-moi un défi que tu as surmonté",
      "Quelle est ta plus grande qualité ?",
      "Où te vois-tu dans cinq ans ?",
      "Parle-moi d'un projet dont tu es fier",
    ],
    looking: "Il t'écoute attentivement. Regarde-le",
    away: "Regarde-le en répondant : ça montre ton assurance",
    questions: [
      "Et pourquoi toi ?",
      "Tu peux me donner un exemple concret ?",
      "Qu'est-ce que tu en as appris ?",
      "Et quel a été le résultat ?",
    ],
  },
};

export const CHARACTER_COPY: Record<Locale, Copy> = { es, en, fr };

const STORAGE_KEY = "eloq-hologram-character";

export function savedCharacter(): CharacterId {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return (CHARACTER_IDS as readonly string[]).includes(value ?? "") ? (value as CharacterId) : "audience";
  } catch {
    return "audience";
  }
}

export function saveCharacter(id: CharacterId) {
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Not kept: the default comes back next time.
  }
}
