import type { Locale } from "@/lib/i18n";

/**
 * Text of the two screens about the free trial, between the first questions
 * and the prices (components/billing/trial). `demo` is the made-up practice
 * shown inside the phone of the first one; what the app already says on those
 * screens comes from lib/i18n/translations.
 */
export interface TrialCopy {
  /** The headline of the first screen; the lectern goes before "Eloq". */
  introTitle: [string, string];
  introButton: string;
  noPayment: string;
  /** Line breaks are part of the headline. */
  reminderTitle: string;
  reminderNote: string;
  reminderButton: string;
  /** The arrow of the second screen. */
  back: string;
  demo: {
    /** The topic of the practice, in the two lines of the recording screen. */
    topic: [string, string];
    tip: string;
    summary: string;
    comments: { onTopic: string; structure: string; fluency: string; vocabulary: string; confidence: string };
    worked: [string, string];
    improve: [string, string];
  };
}

const es: TrialCopy = {
  introTitle: ["Queremos que pruebes", "Eloq gratis"],
  introButton: "Probar gratis",
  noPayment: "Hoy no pagas nada",
  reminderTitle: "Te enviaremos un\nrecordatorio antes\nde que termine tu prueba",
  reminderNote: "Siempre que tengas las notificaciones activadas",
  reminderButton: "Continuar GRATIS",
  back: "Atrás",
  demo: {
    topic: ["El mejor consejo", "que te han dado"],
    tip: "Cierra con una frase corta que repita tu idea principal.",
    summary: "Has respondido al tema con una idea clara y un buen ejemplo. Te faltó cerrar repitiendo tu idea.",
    comments: {
      onTopic: "Respondes a la pregunta desde el principio y no te vas a otro tema.",
      structure: "La idea y el ejemplo se entienden, pero el final se queda abierto.",
      fluency: "Hablas seguido, con pocas pausas largas y sin atascarte.",
      vocabulary: "Usas palabras claras. Repites «cosa» varias veces.",
      confidence: "Afirmas lo que piensas. Sobra algún «creo que».",
    },
    worked: ["Dices tu idea en la primera frase.", "El ejemplo es concreto y se entiende."],
    improve: ["Cierra repitiendo tu idea principal.", "Cambia las muletillas por una pausa."],
  },
};

const en: TrialCopy = {
  introTitle: ["We want you to try", "Eloq for free"],
  introButton: "Try Now",
  noPayment: "No Payment Due Now",
  reminderTitle: "We'll send a reminder before your trial ends",
  reminderNote: "As long as notifications are enabled",
  reminderButton: "Continue for FREE",
  back: "Back",
  demo: {
    topic: ["The best advice", "you've ever received"],
    tip: "End with a short sentence that repeats your main idea.",
    summary: "You answered the topic with a clear idea and a good example. What was missing was an ending that repeats your idea.",
    comments: {
      onTopic: "You answer the question from the start and don't drift to another topic.",
      structure: "The idea and the example come across, but the ending is left open.",
      fluency: "You keep talking, with few long pauses and without getting stuck.",
      vocabulary: "You use clear words. You repeat “thing” several times.",
      confidence: "You state what you think. There's an “I guess” too many.",
    },
    worked: ["You say your idea in the first sentence.", "The example is concrete and easy to follow."],
    improve: ["End by repeating your main idea.", "Swap filler words for a pause."],
  },
};

const fr: TrialCopy = {
  introTitle: ["Nous voulons que tu essaies", "Eloq gratuitement"],
  introButton: "Essayer gratuitement",
  noPayment: "Rien à payer aujourd'hui",
  reminderTitle: "Nous t'enverrons un rappel avant la fin de ton essai",
  reminderNote: "Tant que les notifications sont activées",
  reminderButton: "Continuer GRATUITEMENT",
  back: "Retour",
  demo: {
    topic: ["Le meilleur conseil", "qu'on t'ait donné"],
    tip: "Termine par une phrase courte qui répète ton idée principale.",
    summary: "Tu as répondu au sujet avec une idée claire et un bon exemple. Il manquait une fin qui répète ton idée.",
    comments: {
      onTopic: "Tu réponds à la question dès le début sans changer de sujet.",
      structure: "L'idée et l'exemple se comprennent, mais la fin reste ouverte.",
      fluency: "Tu enchaînes, avec peu de longues pauses et sans bloquer.",
      vocabulary: "Tes mots sont clairs. Tu répètes « chose » plusieurs fois.",
      confidence: "Tu affirmes ce que tu penses. Il y a un « je crois » de trop.",
    },
    worked: ["Tu dis ton idée dès la première phrase.", "L'exemple est concret et facile à suivre."],
    improve: ["Termine en répétant ton idée principale.", "Remplace les tics de langage par une pause."],
  },
};

export const TRIAL_COPY: Record<Locale, TrialCopy> = { es, en, fr };
