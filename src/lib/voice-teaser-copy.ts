import type { Locale } from "@/lib/i18n";
import type { Goal } from "@/lib/onboarding";

/**
 * Text for the 10-second recording at the end of the app's first questions
 * (components/onboarding/voice-teaser). Placeholders in {braces} are filled
 * with fill() from "@/lib/challenges".
 */
export interface VoiceTeaserCopy {
  title: string;
  subtitle: string;
  /** What to talk about, from the first goal they chose. */
  prompts: Record<Goal | "default", string>;
  record: string;
  recording: string;
  stop: string;
  secondsLeft: string;
  working: string;
  resultTitle: string;
  yourWords: string;
  fillerLegend: string;
  pace: string;
  paceValue: string;
  paceLabel: { slow: string; ideal: string; fast: string };
  fillers: string;
  fillersNone: string;
  fillersSome: string;
  pauses: string;
  pausesNone: string;
  pausesSome: string;
  tip: string;
  tips: { fillers: string; fast: string; slow: string; pauses: string; good: string };
  continue: string;
  skip: string;
  again: string;
  notHeardTitle: string;
  notHeardText: string;
  networkTitle: string;
  networkText: string;
  retrySame: string;
  micTitle: string;
  micText: string;
  /** The words of a 10-second take on the paywall's first card. */
  paywallTitle: string;
}

const es: VoiceTeaserCopy = {
  title: "Prueba tu voz: 10 segundos",
  subtitle: "Habla 10 segundos y te enseñamos al momento cómo suenas.",
  prompts: {
    work: "Explica a qué te dedicas en una frase.",
    interview: "¿Por qué deberían contratarte?",
    pitch: "Cuenta tu idea en 10 segundos.",
    studies: "Presenta el tema que estás estudiando.",
    confidence: "Preséntate en 10 segundos.",
    default: "Preséntate en 10 segundos.",
  },
  record: "Grabar 10 segundos",
  recording: "Te escuchamos…",
  stop: "Terminar",
  secondsLeft: "{n} s",
  working: "Escuchando lo que has dicho…",
  resultTitle: "Así has sonado",
  yourWords: "Tus palabras",
  fillerLegend: "En color, las muletillas",
  pace: "Ritmo",
  paceValue: "{n} palabras/min",
  paceLabel: { slow: "Pausado", ideal: "Bueno", fast: "Rápido" },
  fillers: "Muletillas",
  fillersNone: "Ninguna",
  fillersSome: "{n} · sobre todo «{word}»",
  pauses: "Pausas largas",
  pausesNone: "Ninguna",
  pausesSome: "{n}",
  tip: "Tu consejo",
  tips: {
    fillers: "Cuando notes que va a salir «{word}», calla un segundo: una pausa suena más segura que una muletilla.",
    fast: "Vas a {n} palabras por minuto. Baja un poco y deja que cada idea respire.",
    slow: "Vas a {n} palabras por minuto. Piensa la frase entera antes de empezar y sube un poco el ritmo.",
    pauses: "Has hecho {n} pausas largas. Antes de hablar, ten clara tu primera frase.",
    good: "Buen comienzo. Siguiente paso: termina con una frase que se recuerde.",
  },
  continue: "Continuar",
  skip: "Saltar",
  again: "Repetir",
  notHeardTitle: "No te hemos oído bien",
  notHeardText: "Solo nos ha llegado ruido. Acércate un poco al móvil y vuelve a probar.",
  networkTitle: "No hemos podido analizarlo",
  networkText: "Parece que falla la conexión. Tu grabación sigue aquí: vuelve a intentarlo sin grabar de nuevo.",
  retrySame: "Reintentar sin volver a grabar",
  micTitle: "Necesitamos el micrófono",
  micText: "Para escucharte, permite el micrófono en los ajustes del móvil. También puedes saltar este paso.",
  paywallTitle: "Tus 10 segundos",
};

const en: VoiceTeaserCopy = {
  title: "Try your voice: 10 seconds",
  subtitle: "Talk for 10 seconds and see right away how you sound.",
  prompts: {
    work: "Explain what you do in one sentence.",
    interview: "Why should they hire you?",
    pitch: "Pitch your idea in 10 seconds.",
    studies: "Introduce the topic you're studying.",
    confidence: "Introduce yourself in 10 seconds.",
    default: "Introduce yourself in 10 seconds.",
  },
  record: "Record 10 seconds",
  recording: "Listening…",
  stop: "Done",
  secondsLeft: "{n} s",
  working: "Listening to what you said…",
  resultTitle: "How you sounded",
  yourWords: "Your words",
  fillerLegend: "Fillers in color",
  pace: "Pace",
  paceValue: "{n} words/min",
  paceLabel: { slow: "Slow", ideal: "Good", fast: "Fast" },
  fillers: "Fillers",
  fillersNone: "None",
  fillersSome: "{n} · mostly “{word}”",
  pauses: "Long pauses",
  pausesNone: "None",
  pausesSome: "{n}",
  tip: "Your tip",
  tips: {
    fillers: "When you feel “{word}” coming, stop for a second: a pause sounds surer than a filler.",
    fast: "You're at {n} words a minute. Slow down a little and let each idea breathe.",
    slow: "You're at {n} words a minute. Think the whole sentence before you start, and pick up the pace a bit.",
    pauses: "You made {n} long pauses. Before you speak, know your first sentence.",
    good: "Good start. Next step: end on a sentence people remember.",
  },
  continue: "Continue",
  skip: "Skip",
  again: "Try again",
  notHeardTitle: "We couldn't hear you",
  notHeardText: "Only noise came through. Move a little closer to the phone and try again.",
  networkTitle: "We couldn't analyze it",
  networkText: "The connection seems to be failing. Your recording is still here: try again without recording again.",
  retrySame: "Try again without re-recording",
  micTitle: "We need the microphone",
  micText: "To hear you, allow the microphone in your phone's settings. You can also skip this step.",
  paywallTitle: "Your 10 seconds",
};

const fr: VoiceTeaserCopy = {
  title: "Teste ta voix : 10 secondes",
  subtitle: "Parle 10 secondes et découvre tout de suite comment tu sonnes.",
  prompts: {
    work: "Explique ce que tu fais en une phrase.",
    interview: "Pourquoi devrait-on t'embaucher ?",
    pitch: "Présente ton idée en 10 secondes.",
    studies: "Présente le sujet que tu étudies.",
    confidence: "Présente-toi en 10 secondes.",
    default: "Présente-toi en 10 secondes.",
  },
  record: "Enregistrer 10 secondes",
  recording: "On t'écoute…",
  stop: "Terminer",
  secondsLeft: "{n} s",
  working: "On écoute ce que tu as dit…",
  resultTitle: "Voilà comment tu sonnes",
  yourWords: "Tes mots",
  fillerLegend: "En couleur, les tics de langage",
  pace: "Rythme",
  paceValue: "{n} mots/min",
  paceLabel: { slow: "Posé", ideal: "Bon", fast: "Rapide" },
  fillers: "Tics de langage",
  fillersNone: "Aucun",
  fillersSome: "{n} · surtout « {word} »",
  pauses: "Longues pauses",
  pausesNone: "Aucune",
  pausesSome: "{n}",
  tip: "Ton conseil",
  tips: {
    fillers: "Quand tu sens venir « {word} », tais-toi une seconde : une pause sonne plus sûr qu'un tic.",
    fast: "Tu es à {n} mots par minute. Ralentis un peu et laisse respirer chaque idée.",
    slow: "Tu es à {n} mots par minute. Pense la phrase entière avant de commencer et accélère un peu.",
    pauses: "Tu as fait {n} longues pauses. Avant de parler, aie ta première phrase en tête.",
    good: "Bon début. Prochaine étape : termine sur une phrase qu'on retient.",
  },
  continue: "Continuer",
  skip: "Passer",
  again: "Recommencer",
  notHeardTitle: "On ne t'a pas bien entendu",
  notHeardText: "Seul du bruit nous est parvenu. Rapproche-toi un peu du téléphone et réessaie.",
  networkTitle: "Impossible de l'analyser",
  networkText: "La connexion semble coupée. Ton enregistrement est toujours là : réessaie sans enregistrer à nouveau.",
  retrySame: "Réessayer sans réenregistrer",
  micTitle: "Il nous faut le micro",
  micText: "Pour t'entendre, autorise le micro dans les réglages du téléphone. Tu peux aussi passer cette étape.",
  paywallTitle: "Tes 10 secondes",
};

export const VOICE_TEASER_COPY: Record<Locale, VoiceTeaserCopy> = { es, en, fr };
