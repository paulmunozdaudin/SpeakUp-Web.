import type { Locale } from "@/lib/i18n";
import type { HologramLook, HologramShape } from "@/components/challenges/hologram-face";

/**
 * The people you can face in "Look at me". Each one looks and behaves
 * differently, but all of them react only to what is really measured —
 * where you look and for how long — never to anything made up.
 */
export const CHARACTER_IDS = ["audience", "examiner", "investor", "recruiter"] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

export interface CharacterLook extends HologramLook {
  /** Mood with your eyes on them, and without. */
  moodLooking: number;
  moodAway: number;
}

const shape = (s: Partial<HologramShape>): HologramShape => ({
  width: 1,
  height: 1,
  jaw: 0.5,
  nose: 1,
  hair: "short",
  beard: false,
  eyeOpen: 1,
  clothes: "sweater",
  ...s,
});

export const CHARACTER_LOOKS: Record<CharacterId, CharacterLook> = {
  // An older man: long face, receding hair, a beard, glasses, cardigan and tie.
  examiner: {
    hue: 205,
    accessory: "glasses",
    shape: shape({ width: 0.95, height: 1.08, jaw: 0.25, nose: 1.15, hair: "receding", beard: true, eyeOpen: 0.75, clothes: "cardigan" }),
    colors: { skin: "#f1c6a6", hair: "#b8bcc6", clothes: "#8a5a3c", iris: "#4b6b8a" },
    moodLooking: 0.05,
    moodAway: -0.9,
  },
  // A woman: oval face, a bob with a swept fringe, earrings and necklace, blazer.
  investor: {
    hue: 42,
    accessory: "earrings",
    shape: shape({ width: 0.9, height: 1.02, jaw: 0.75, nose: 0.8, hair: "bob", eyeOpen: 0.95, clothes: "blazer" }),
    colors: { skin: "#d9a074", hair: "#2a1b14", clothes: "#1e3a8a", iris: "#5b3a1f" },
    moodLooking: 0.35,
    moodAway: -0.7,
  },
  // A young man: rounder face, short hair with a quiff, headset, T-shirt.
  recruiter: {
    hue: 165,
    accessory: "headset",
    shape: shape({ width: 1.06, height: 0.97, jaw: 0.4, nose: 0.95, hair: "short", eyeOpen: 1.15, clothes: "tee" }),
    colors: { skin: "#f3cfa6", hair: "#7a4a24", clothes: "#14b8a6", iris: "#3f6212" },
    moodLooking: 0.5,
    moodAway: -0.5,
  },
  audience: { hue: 250, span: 60, accessory: "none", moodLooking: 0.6, moodAway: -0.6 },
};

/** The three people in the audience, each different. */
export const AUDIENCE_LOOKS: HologramLook[] = [
  { hue: 280, span: 30, accessory: "none", shape: shape({ width: 1.02, hair: "curly", jaw: 0.45, clothes: "sweater" }), colors: { skin: "#8d5a3b", hair: "#1c120d", clothes: "#a855f7", iris: "#3b2414" } },
  { hue: 250, span: 50, accessory: "earrings", shape: shape({ width: 0.92, height: 1.02, hair: "long", jaw: 0.7, nose: 0.85, clothes: "tee" }), colors: { skin: "#f6d3bd", hair: "#e3b04b", clothes: "#ec4899", iris: "#2563eb" } },
  { hue: 215, span: 30, accessory: "glasses", shape: shape({ width: 1.0, hair: "short", jaw: 0.35, clothes: "sweater" }), colors: { skin: "#c68a5c", hair: "#18181b", clothes: "#3b82f6", iris: "#3b2414" } },
];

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
  /** investor: the ring becomes how convinced she is. */
  meter?: {
    label: string;
    low: string;
    mid: string;
    high: string;
    won: string;
    reacts: string;
    /** Shown as a mark out of 10 instead of a percentage. */
    outOf10?: boolean;
  };
}

type Copy = Record<CharacterId, CharacterCopy> & { pickTitle: string; questionLabel: string; saysLabel: string };

const es: Copy = {
  pickTitle: "¿A quién quieres convencer?",
  questionLabel: "Te pregunta",
  saysLabel: "Te dice",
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
    meter: {
      label: "Nota",
      low: "Suspenso por ahora: concreta más",
      mid: "Aprobado justo",
      high: "Buena exposición",
      won: "¡Sobresaliente!",
      reacts: "Te dice",
      outOf10: true,
    },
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
    meter: {
      label: "Convencida",
      low: "Aún no le convence. Mírala y háblale",
      mid: "Le empieza a interesar",
      high: "La estás convenciendo",
      won: "¡La tienes convencida!",
      reacts: "Te dice",
    },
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
    meter: {
      label: "Te contrataría",
      low: "Aún no le convences",
      mid: "Le empieza a interesar tu perfil",
      high: "Le estás convenciendo",
      won: "¡Te contrataría!",
      reacts: "Te pregunta",
    },
  },
};

const en: Copy = {
  pickTitle: "Who do you want to convince?",
  questionLabel: "Asks you",
  saysLabel: "Says",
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
    meter: {
      label: "Mark",
      low: "Failing for now: be more specific",
      mid: "Just passing",
      high: "Good answer",
      won: "Outstanding!",
      reacts: "He says",
      outOf10: true,
    },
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
    meter: {
      label: "Convinced",
      low: "Not convinced yet. Look at her and talk",
      mid: "She's getting interested",
      high: "You're convincing her",
      won: "You've convinced her!",
      reacts: "She says",
    },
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
    meter: {
      label: "Would hire you",
      low: "Not convinced yet",
      mid: "Your profile is starting to interest him",
      high: "You're convincing him",
      won: "He'd hire you!",
      reacts: "Asks you",
    },
  },
};

const fr: Copy = {
  pickTitle: "Qui veux-tu convaincre ?",
  questionLabel: "Te demande",
  saysLabel: "Te dit",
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
    meter: {
      label: "Note",
      low: "Insuffisant pour l'instant : sois plus précis",
      mid: "Tout juste la moyenne",
      high: "Bonne présentation",
      won: "Excellent !",
      reacts: "Il te dit",
      outOf10: true,
    },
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
    meter: {
      label: "Convaincue",
      low: "Pas encore convaincue. Regarde-la et parle-lui",
      mid: "Elle commence à s'intéresser",
      high: "Tu es en train de la convaincre",
      won: "Tu l'as convaincue !",
      reacts: "Elle te dit",
    },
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
    meter: {
      label: "T'embaucherait",
      low: "Pas encore convaincu",
      mid: "Ton profil commence à l'intéresser",
      high: "Tu es en train de le convaincre",
      won: "Il t'embaucherait !",
      reacts: "Te demande",
    },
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
