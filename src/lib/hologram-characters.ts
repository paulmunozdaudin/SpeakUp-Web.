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
    frames: "round",
    trait: "severe",
    shape: shape({ width: 0.95, height: 1.08, jaw: 0.25, nose: 1.15, hair: "receding", beard: true, eyeOpen: 0.75, clothes: "cardigan" }),
    colors: { skin: "#f1c6a6", hair: "#b8bcc6", clothes: "#8a5a3c", iris: "#4b6b8a" },
    moodLooking: 0.05,
    moodAway: -0.9,
  },
  // The business shark: huge jaw, gelled hair, pinstripes and a gold watch.
  investor: {
    hue: 42,
    accessory: "tie",
    stubble: true,
    trait: "shark",
    shape: shape({ width: 1.04, height: 1.03, jaw: 0, nose: 1.15, hair: "slick", eyeOpen: 0.9, clothes: "blazer" }),
    colors: { skin: "#d9a074", hair: "#2a1b14", clothes: "#27345f", iris: "#5b3a1f" },
    moodLooking: 0.35,
    moodAway: -0.7,
  },
  // A young man: rounder face, short hair with a quiff, headset, T-shirt.
  recruiter: {
    hue: 165,
    accessory: "headset",
    trait: "recruiter",
    shape: shape({ width: 1.06, height: 0.97, jaw: 0.4, nose: 0.95, hair: "short", eyeOpen: 1.15, clothes: "tee" }),
    colors: { skin: "#f3cfa6", hair: "#7a4a24", clothes: "#14b8a6", iris: "#3f6212" },
    moodLooking: 0.5,
    moodAway: -0.5,
  },
  audience: { hue: 250, span: 60, accessory: "none", moodLooking: 0.6, moodAway: -0.6 },
};

/** The five people in the audience: the first three in front, two behind. */
export const AUDIENCE_LOOKS: HologramLook[] = [
  { hue: 280, span: 30, accessory: "glasses", frames: "round", trait: "nerd", shape: shape({ width: 1.02, hair: "curly", jaw: 0.4, clothes: "sweater" }), colors: { skin: "#8d5a3b", hair: "#1f140e", clothes: "#8b5cf6", iris: "#3b2414" } },
  { hue: 250, span: 50, accessory: "earrings", lashes: true, trait: "fan", shape: shape({ width: 0.94, height: 1.02, hair: "long", jaw: 0.75, nose: 0.8, clothes: "tee" }), colors: { skin: "#f6d0b8", hair: "#e0a43c", clothes: "#e5488f", iris: "#2f6fd6", lips: "#cf4a63" } },
  { hue: 215, span: 30, accessory: "glasses", lashes: true, trait: "sceptic", shape: shape({ width: 0.97, hair: "bob", jaw: 0.6, nose: 0.85, clothes: "sweater" }), colors: { skin: "#c98d60", hair: "#20181c", clothes: "#3478e5", iris: "#3b2414", lips: "#a8455a" } },
  { hue: 190, accessory: "none", trait: "sleeper", shape: shape({ width: 1.04, hair: "short", jaw: 0.3, clothes: "sweater" }), colors: { skin: "#f3c9a5", hair: "#b4532a", clothes: "#1f9d6b", iris: "#3f6212" } },
  { hue: 265, accessory: "earrings", lashes: true, trait: "phone", shape: shape({ width: 0.95, hair: "long", jaw: 0.65, nose: 0.85, clothes: "tee" }), colors: { skin: "#a86f48", hair: "#1b1210", clothes: "#e8772e", iris: "#3b2414", lips: "#8f3a48" } },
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
  /** investor: the ring becomes how convinced he is. */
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
    name: "El inversor",
    tagline: "Impaciente. Si no le enganchas, mira el reloj.",
    topics: [
      "Véndeme tu idea de negocio en un minuto",
      "¿Por qué debería invertir en ti?",
      "Convénceme de comprar el último producto que te encantó",
      "Presenta una app que resolvería un problema de tu día a día",
      "¿Por qué tu proyecto va a funcionar?",
      "Véndeme algo que tengas a mano ahora mismo",
    ],
    looking: "Te escucha. Mírale y convéncele",
    away: "Se está distrayendo. Vuelve a mirarle",
    bored: "Está mirando el reloj: engánchale",
    hurry: "Quedan 15 segundos: cierra con fuerza",
    meter: {
      label: "Convencido",
      low: "Aún no le convence. Mírale y háblale",
      mid: "Le empieza a interesar",
      high: "Le estás convenciendo",
      won: "¡Le tienes convencido!",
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
    tagline: "Impatient. If you don't hook him, he checks his watch.",
    topics: [
      "Sell me your business idea in one minute",
      "Why should I invest in you?",
      "Convince me to buy the last product you loved",
      "Pitch an app that would fix a problem in your day",
      "Why will your project work?",
      "Sell me something you have at hand right now",
    ],
    looking: "He's listening. Look at him and convince him",
    away: "He's getting distracted. Look back at him",
    bored: "He's checking his watch: hook him",
    hurry: "15 seconds left: finish strong",
    meter: {
      label: "Convinced",
      low: "Not convinced yet. Look at him and talk",
      mid: "He's getting interested",
      high: "You're convincing him",
      won: "You've convinced him!",
      reacts: "He says",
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
    name: "L'investisseur",
    tagline: "Impatient. Si tu ne l'accroches pas, il regarde sa montre.",
    topics: [
      "Vends-moi ton idée de business en une minute",
      "Pourquoi devrais-je investir en toi ?",
      "Convaincs-moi d'acheter le dernier produit que tu as adoré",
      "Présente une appli qui résoudrait un problème de ton quotidien",
      "Pourquoi ton projet va marcher ?",
      "Vends-moi un objet que tu as sous la main",
    ],
    looking: "Il t'écoute. Regarde-le et convaincs-le",
    away: "Il se déconcentre. Regarde-le à nouveau",
    bored: "Il regarde sa montre : accroche-le",
    hurry: "Plus que 15 secondes : termine en force",
    meter: {
      label: "Convaincu",
      low: "Pas encore convaincu. Regarde-le et parle-lui",
      mid: "Il commence à s'intéresser",
      high: "Tu es en train de le convaincre",
      won: "Tu l'as convaincu !",
      reacts: "Il te dit",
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
