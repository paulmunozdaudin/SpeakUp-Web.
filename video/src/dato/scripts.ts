/**
 * The three "dato" shorts: what is said (and shown word by word at the top)
 * and when. Each phrase's `from`/`to` are seconds; the visuals key off the
 * same marks. The figures come from the app itself: the ideal pace range
 * and the filler-word score (100 − 9 × fillers per minute) are the ones in
 * src/services/ai/heuristic-provider.ts, the levels and XP thresholds the
 * ones in src/lib/challenges.ts.
 */
export type DatoKind = "ritmo" | "muletillas" | "niveles";

export interface Phrase {
  from: number;
  to: number;
  text: string;
}

export interface DatoScript {
  seconds: number;
  /** Start of the closing call to action. */
  cta: number;
  phrases: Phrase[];
  ctaLine: string;
}

export const DATO_FPS = 30;

export const DATO: Record<DatoKind, DatoScript> = {
  ritmo: {
    seconds: 18.5,
    cta: 15.2,
    ctaLine: "Mide tu ritmo gratis",
    phrases: [
      { from: 0.1, to: 2.4, text: "¿Hablas demasiado rápido?" },
      { from: 2.6, to: 7.4, text: "Lo ideal es hablar entre 110 y 165 palabras por minuto." },
      { from: 7.6, to: 9.6, text: "Por debajo, suenas lento." },
      { from: 9.8, to: 12.4, text: "Por encima, la gente deja de seguirte." },
      { from: 12.6, to: 15.0, text: "Y con nervios, casi todos aceleramos." },
      { from: 15.3, to: 18.0, text: "Mide tu ritmo gratis en Eloq." },
    ],
  },
  muletillas: {
    seconds: 18.5,
    cta: 15.2,
    ctaLine: "Cuenta las tuyas gratis",
    phrases: [
      { from: 0.1, to: 2.6, text: "¿Cuántas muletillas dices por minuto?" },
      { from: 2.8, to: 5.2, text: "De cero a una: hablas limpio." },
      { from: 5.4, to: 7.6, text: "Dos o tres: es lo normal." },
      { from: 7.8, to: 10.2, text: "De cuatro a seis: ya se nota." },
      { from: 10.4, to: 13.0, text: "Siete o más: nadie escucha el mensaje." },
      { from: 13.2, to: 15.0, text: "¿Cuál eres tú?" },
      { from: 15.3, to: 18.0, text: "Cuéntalas gratis en Eloq." },
    ],
  },
  niveles: {
    seconds: 18.5,
    cta: 15.4,
    ctaLine: "Sube de nivel gratis",
    phrases: [
      { from: 0.1, to: 2.7, text: "Los siete niveles de la oratoria." },
      { from: 2.9, to: 4.5, text: "¿En cuál estás tú?" },
      { from: 4.7, to: 5.7, text: "Principiante." },
      { from: 5.8, to: 6.7, text: "Aprendiz." },
      { from: 6.8, to: 7.8, text: "Comunicador." },
      { from: 7.9, to: 8.8, text: "Orador." },
      { from: 8.9, to: 10.1, text: "Orador experto." },
      { from: 10.2, to: 11.2, text: "Elocuente." },
      { from: 11.3, to: 12.8, text: "Maestro de la oratoria." },
      { from: 13.0, to: 15.2, text: "Cada reto de un minuto te da experiencia." },
      { from: 15.5, to: 18.0, text: "Empieza gratis en Eloq." },
    ],
  },
};

/** Ideal pace for a presentation, in words per minute (the app's range). */
export const PACE = { min: 80, max: 220, idealFrom: 110, idealTo: 165 };

/** Filler words per minute → the score Eloq gives (100 − 9 per minute). */
export const FILLER_TIERS = [
  { range: "0–1", label: "Limpio", score: 95, fillers: [], color: "#34d399", at: 2.8 },
  { range: "2–3", label: "Normal", score: 78, fillers: ["eh…"], color: "#38bdf8", at: 5.4 },
  { range: "4–6", label: "Se nota", score: 55, fillers: ["eh…", "o sea…"], color: "#fbbf24", at: 7.8 },
  { range: "7+", label: "Distrae", score: 30, fillers: ["eh…", "o sea…", "en plan…"], color: "#f87171", at: 10.4 },
];

/** The app's seven levels and the XP each one starts at. */
export const LEVELS = [
  { name: "Principiante", xp: 0, at: 4.7 },
  { name: "Aprendiz", xp: 300, at: 5.8 },
  { name: "Comunicador", xp: 800, at: 6.8 },
  { name: "Orador", xp: 1600, at: 7.9 },
  { name: "Orador experto", xp: 2800, at: 8.9 },
  { name: "Elocuente", xp: 4500, at: 10.2 },
  { name: "Maestro de la oratoria", xp: 7000, at: 11.3 },
];
