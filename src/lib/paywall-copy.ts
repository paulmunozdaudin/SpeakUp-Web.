import type { Locale } from "@/lib/i18n";
import { isAndroidApp } from "@/lib/native";
import type { PlanId } from "@/lib/plans";

/**
 * Text for the paywall's newer pieces: the "what you get" carousel, the
 * Premium screen of the apps, its free trial and "Ask your parents". Placeholders in {braces} are
 * filled with fill() from "@/lib/challenges".
 */
/** A text that depends on how long the free trial is: one day, or {n}. */
export interface TrialText {
  one: string;
  other: string;
}

export function trialText(text: TrialText, days: number): string {
  return days === 1 ? text.one : text.other.replaceAll("{n}", String(days));
}

export interface PaywallCopy {
  /** Same texts for the Android app, where Google Play takes payment. */
  android: { subscription: string; reminderBody: string; theirPhoneNote: string; yourPhoneNote: string };
  carouselTitle: string;
  /** Same heading, for someone who already has Premium. */
  carouselTitleActive: string;
  slides: {
    analysis: { title: string; strongest: string; strongestValue: string; improve: string; improveValue: string; tip: string };
    challenges: { title: string };
    progress: { title: string; caption: string };
    modes: { title: string };
  };
  /** Eloq is only for subscribers (Google Play asks for it to be said). */
  subscriptionNeeded: string;
  /** The store gave no prices, or there is no connection. */
  pricesFailed: string;
  retry: string;
  /** The notice the day before the free trial ends. */
  trial: { reminderTitle: string; reminderBody: string };
  /** The Premium screen of the apps. Line breaks are part of the headline. */
  app: {
    headlineTrial: TrialText;
    headline: string;
    band: TrialText;
    tryAndSave: string;
    tryFree: string;
    planAndSave: string;
    /** What is charged: "{price} a year". */
    charged: Record<PlanId, string>;
    /** Beside each plan, always short and on one line. */
    perWeek: string;
    payTrial: TrialText;
    pay: string;
    /** With a free trial: {store} is the App Store or Google Play. */
    subscription: string;
    cancelTrial: TrialText;
    cancel: string;
    restore: string;
    terms: string;
    privacy: string;
  };
  /** The screen before it: what happens each day of the free trial. */
  trialSteps: {
    title: string;
    today: string;
    day: string;
    todayText: string;
    noticeText: string;
    /** {plan} in lower case, {price} as charged. */
    startText: TrialText;
  };
  parents: {
    button: string;
    eyebrow: string;
    title: string;
    step1: string;
    cardTitle: string;
    cardText: string;
    step2: string;
    theirPhoneTitle: string;
    theirPhoneText: string;
    theirPhoneNote: string;
    yourPhoneTitle: string;
    yourPhoneText: string;
    yourPhoneNote: string;
    step3: string;
    step3Text: string;
    send: string;
    close: string;
    /** The message the student sends; the link to the parents page follows it. */
    message: string;
  };
}

const es: PaywallCopy = {
  carouselTitle: "Esto es lo que obtendrás:",
  carouselTitleActive: "Esto es lo que tienes:",
  slides: {
    analysis: {
      title: "Tu análisis completo",
      strongest: "Lo más fuerte",
      strongestValue: "Claridad",
      improve: "A mejorar",
      improveValue: "Muletillas",
      tip: "Haz una pausa en lugar de decir «eh».",
    },
    challenges: { title: "Retos sin límite" },
    progress: { title: "Tu progreso", caption: "Tu nota, semana a semana" },
    modes: { title: "Exámenes y entrevistas" },
  },
  subscriptionNeeded: "Para usar Eloq hace falta una suscripción.",
  pricesFailed: "No hemos podido cargar los precios. Comprueba tu conexión e inténtalo de nuevo.",
  retry: "Reintentar",
  trial: {
    reminderTitle: "Tu prueba gratis acaba mañana",
    reminderBody: "Si no quieres seguir, cancélala hoy en Ajustes › Apple ID › Suscripciones.",
  },
  android: {
    subscription: "Para usar Eloq hace falta una suscripción, que se renueva sola.",
    reminderBody: "Si no quieres seguir, cancélala hoy en Google Play › Pagos y suscripciones › Suscripciones.",
    theirPhoneNote: "Con el grupo familiar de Google",
    yourPhoneNote: "Si no usáis grupo familiar",
  },
  app: {
    headlineTrial: { one: "Empieza tu día\nGRATIS para continuar", other: "Empieza tus {n} días\nGRATIS para continuar" },
    headline: "Desbloquea Eloq y\nllega antes a tus metas",
    band: { one: "1 DÍA GRATIS", other: "{n} DÍAS GRATIS" },
    tryAndSave: "Pruébalo gratis y ahorra {n} %",
    tryFree: "Pruébalo gratis",
    planAndSave: "{plan}, ahorra {n} %",
    charged: { yearly: "{price} al año", monthly: "{price} al mes", weekly: "{price} a la semana" },
    perWeek: "{price}/sem",
    payTrial: { one: "1 día gratis. Después, {charged}.", other: "{n} días gratis. Después, {charged}." },
    pay: "Solo {charged}.",
    subscription: "Eloq Premium es una suscripción que se renueva sola.",
    cancelTrial: { one: "Cancela hoy en {store} y no pagas.", other: "Cancela en {store} 24 h antes y no pagas." },
    cancel: "Cancela cuando quieras en {store}.",
    restore: "Restaurar",
    terms: "Términos",
    privacy: "Privacidad",
  },
  trialSteps: {
    title: "Así funciona tu prueba gratis",
    today: "Hoy",
    day: "Día {n}",
    todayText: "Retos, entrevistas y exposiciones, sin pagar nada.",
    noticeText: "Te avisamos en el móvil, si permites los avisos.",
    startText: {
      one: "Empieza el plan {plan}: {price}. Si no quieres seguir, cancela hoy.",
      other: "Empieza el plan {plan}: {price}. Si no quieres seguir, cancela 24 h antes.",
    },
  },
  parents: {
    button: "Pídeselo a tus padres",
    eyebrow: "Sin tarjeta",
    title: "Pídeselo a tus padres",
    step1: "Envíales el mensaje",
    cardTitle: "Eloq · para mis padres",
    cardText: "Qué es, cuánto cuesta y cómo se paga",
    step2: "Ellos pagan, como prefieran",
    theirPhoneTitle: "Desde su móvil",
    theirPhoneText: "Pulsas comprar, les llega un aviso y lo aprueban",
    theirPhoneNote: "Con «En familia» de Apple",
    yourPhoneTitle: "En tu móvil",
    yourPhoneText: "Pulsas comprar y ponen su contraseña o tarjeta",
    yourPhoneNote: "Si no usáis «En familia»",
    step3: "Eloq se desbloquea solo",
    step3Text: "No tienes que volver a comprar",
    send: "Enviar mensaje",
    close: "Cerrar",
    message:
      "Hola, quiero usar Eloq para mejorar cómo hablo en público: exposiciones, exámenes orales y entrevistas. Aquí explican qué es, cuánto cuesta y cómo se paga:",
  },
};

const en: PaywallCopy = {
  carouselTitle: "Here's what you get:",
  carouselTitleActive: "Here's what you have:",
  slides: {
    analysis: {
      title: "Your full analysis",
      strongest: "Strongest",
      strongestValue: "Clarity",
      improve: "To improve",
      improveValue: "Fillers",
      tip: "Pause instead of saying “um”.",
    },
    challenges: { title: "Unlimited challenges" },
    progress: { title: "Your progress", caption: "Your score, week by week" },
    modes: { title: "Exams and interviews" },
  },
  subscriptionNeeded: "You need a subscription to use Eloq.",
  pricesFailed: "We couldn't load the prices. Check your connection and try again.",
  retry: "Try again",
  trial: {
    reminderTitle: "Your free trial ends tomorrow",
    reminderBody: "If you don't want to continue, cancel today in Settings › Apple ID › Subscriptions.",
  },
  android: {
    subscription: "You need a subscription to use Eloq. It renews itself.",
    reminderBody: "If you don't want to continue, cancel today in Google Play › Payments & subscriptions › Subscriptions.",
    theirPhoneNote: "With a Google family group",
    yourPhoneNote: "If you don't use a family group",
  },
  app: {
    headlineTrial: { one: "Start your FREE day\nto continue", other: "Start your {n} FREE days\nto continue" },
    headline: "Unlock Eloq and reach\nyour goals sooner",
    band: { one: "1 DAY FREE", other: "{n} DAYS FREE" },
    tryAndSave: "Try it free and save {n}%",
    tryFree: "Try it free",
    planAndSave: "{plan}, save {n}%",
    charged: { yearly: "{price} a year", monthly: "{price} a month", weekly: "{price} a week" },
    perWeek: "{price}/wk",
    payTrial: { one: "1 day free. Then {charged}.", other: "{n} days free. Then {charged}." },
    pay: "Just {charged}.",
    subscription: "Eloq Premium is a subscription that renews itself.",
    cancelTrial: { one: "Cancel today in {store} and you don't pay.", other: "Cancel in {store} 24 h before and you don't pay." },
    cancel: "Cancel whenever you want in {store}.",
    restore: "Restore",
    terms: "Terms",
    privacy: "Privacy",
  },
  trialSteps: {
    title: "How your free trial works",
    today: "Today",
    day: "Day {n}",
    todayText: "Challenges, interviews and presentations, without paying anything.",
    noticeText: "We remind you on your phone, if you allow notifications.",
    startText: {
      one: "Your {plan} plan starts: {price}. If you don't want to continue, cancel today.",
      other: "Your {plan} plan starts: {price}. If you don't want to continue, cancel 24 h before.",
    },
  },
  parents: {
    button: "Ask your parents",
    eyebrow: "No card",
    title: "Ask your parents",
    step1: "Send them the message",
    cardTitle: "Eloq · for my parents",
    cardText: "What it is, what it costs and how to pay",
    step2: "They pay, however they like",
    theirPhoneTitle: "From their phone",
    theirPhoneText: "You tap buy, they get a request and approve it",
    theirPhoneNote: "With Apple Family Sharing",
    yourPhoneTitle: "On your phone",
    yourPhoneText: "You tap buy and they enter their password or card",
    yourPhoneNote: "If you don't use Family Sharing",
    step3: "Eloq unlocks by itself",
    step3Text: "You don't have to buy it again",
    send: "Send message",
    close: "Close",
    message:
      "Hi! I'd like to use Eloq to get better at speaking in public: presentations, oral exams and interviews. This page explains what it is, what it costs and how to pay:",
  },
};

const fr: PaywallCopy = {
  carouselTitle: "Voici ce que tu obtiens :",
  carouselTitleActive: "Voici ce que tu as :",
  slides: {
    analysis: {
      title: "Ton analyse complète",
      strongest: "Point fort",
      strongestValue: "Clarté",
      improve: "À améliorer",
      improveValue: "Tics de langage",
      tip: "Fais une pause au lieu de dire « euh ».",
    },
    challenges: { title: "Défis illimités" },
    progress: { title: "Ta progression", caption: "Ta note, semaine après semaine" },
    modes: { title: "Examens et entretiens" },
  },
  subscriptionNeeded: "Il faut un abonnement pour utiliser Eloq.",
  pricesFailed: "Nous n'avons pas pu charger les prix. Vérifie ta connexion et réessaie.",
  retry: "Réessayer",
  trial: {
    reminderTitle: "Ton essai gratuit se termine demain",
    reminderBody: "Si tu ne veux pas continuer, annule aujourd'hui dans Réglages › Identifiant Apple › Abonnements.",
  },
  android: {
    subscription: "Il faut un abonnement pour utiliser Eloq. Il se renouvelle seul.",
    reminderBody: "Si tu ne veux pas continuer, annule aujourd'hui dans Google Play › Paiements et abonnements › Abonnements.",
    theirPhoneNote: "Avec le groupe familial Google",
    yourPhoneNote: "Sans groupe familial",
  },
  app: {
    headlineTrial: { one: "Commence ton jour\nGRATUIT pour continuer", other: "Commence tes {n} jours\nGRATUITS pour continuer" },
    headline: "Débloque Eloq et atteins\nplus vite tes objectifs",
    band: { one: "1 JOUR GRATUIT", other: "{n} JOURS GRATUITS" },
    tryAndSave: "Essai gratuit, −{n} %",
    tryFree: "Essai gratuit",
    planAndSave: "{plan}, économise {n} %",
    charged: { yearly: "{price} par an", monthly: "{price} par mois", weekly: "{price} par semaine" },
    perWeek: "{price}/sem",
    payTrial: { one: "1 jour gratuit. Ensuite, {charged}.", other: "{n} jours gratuits. Ensuite, {charged}." },
    pay: "Seulement {charged}.",
    subscription: "Eloq Premium est un abonnement qui se renouvelle seul.",
    cancelTrial: { one: "Annule aujourd'hui dans {store} et tu ne paies rien.", other: "Annule dans {store} 24 h avant et tu ne paies rien." },
    cancel: "Annule quand tu veux dans {store}.",
    restore: "Restaurer",
    terms: "Conditions",
    privacy: "Confidentialité",
  },
  trialSteps: {
    title: "Comment marche ton essai gratuit",
    today: "Aujourd'hui",
    day: "Jour {n}",
    todayText: "Défis, entretiens et exposés, sans rien payer.",
    noticeText: "On te prévient sur ton téléphone, si tu autorises les notifications.",
    startText: {
      one: "Le forfait {plan} commence : {price}. Si tu ne veux pas continuer, annule aujourd'hui.",
      other: "Le forfait {plan} commence : {price}. Si tu ne veux pas continuer, annule 24 h avant.",
    },
  },
  parents: {
    button: "Demande à tes parents",
    eyebrow: "Sans carte",
    title: "Demande à tes parents",
    step1: "Envoie-leur le message",
    cardTitle: "Eloq · pour mes parents",
    cardText: "Ce que c'est, combien ça coûte et comment payer",
    step2: "Ils paient, comme ils préfèrent",
    theirPhoneTitle: "Depuis leur téléphone",
    theirPhoneText: "Tu appuies sur acheter, ils reçoivent une demande et l'acceptent",
    theirPhoneNote: "Avec le Partage familial d'Apple",
    yourPhoneTitle: "Sur ton téléphone",
    yourPhoneText: "Tu appuies sur acheter et ils saisissent leur mot de passe ou leur carte",
    yourPhoneNote: "Sans Partage familial",
    step3: "Eloq se débloque tout seul",
    step3Text: "Pas besoin de racheter",
    send: "Envoyer le message",
    close: "Fermer",
    message:
      "Salut ! J'aimerais utiliser Eloq pour progresser à l'oral : exposés, oraux d'examen et entretiens. Cette page explique ce que c'est, combien ça coûte et comment payer :",
  },
};

export const PAYWALL_COPY: Record<Locale, PaywallCopy> = { es, en, fr };

/** The page the "Ask your parents" message links to. */
export const PARENTS_URL = "https://eloq-oral.com/padres";

/** The copy for the store this person pays through: on the Android app,
 *  the Apple-specific instructions become Google Play ones. */
export function storeCopy(copy: PaywallCopy): PaywallCopy {
  if (!isAndroidApp()) return copy;
  return {
    ...copy,
    trial: { ...copy.trial, reminderBody: copy.android.reminderBody },
    app: { ...copy.app, subscription: copy.android.subscription },
    parents: { ...copy.parents, theirPhoneNote: copy.android.theirPhoneNote, yourPhoneNote: copy.android.yourPhoneNote },
  };
}

