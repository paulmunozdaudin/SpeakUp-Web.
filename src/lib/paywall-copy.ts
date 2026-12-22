import type { Locale } from "@/lib/i18n";
import { isAndroidApp } from "@/lib/native";

/**
 * Text for the paywall's newer pieces: the "what you get" carousel, the
 * yearly plan's free trial and "Ask your parents". Placeholders in {braces} are
 * filled with fill() from "@/lib/challenges".
 */
/** A text with the length of the trial in it: for one day, and for more. */
export interface TrialText {
  one: string;
  other: string;
}

export function trialText(text: TrialText, days: number): string {
  return days === 1 ? text.one : text.other.replace("{n}", String(days));
}

export interface PaywallCopy {
  /** Same texts for the Android app, where Google Play takes payment. */
  android: { legal: string; reminderBody: string; theirPhoneNote: string; yourPhoneNote: string };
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
  /** Shown on the yearly plan when it has a free trial. */
  trialBand: TrialText;
  ctaTrial: TrialText;
  trial: {
    legal: string;
    reminderTitle: string;
    reminderBody: string;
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
  trialBand: { one: "1 día gratis", other: "{n} días gratis" },
  ctaTrial: { one: "Empezar 1 día gratis", other: "Empezar {n} días gratis" },
  trial: {
    legal:
      "Prueba gratuita de {n} días. Después, {price} al año con renovación automática. Cancela al menos 24 h antes de que termine la prueba en Ajustes › Apple ID › Suscripciones para no pagar.",
    reminderTitle: "Tu prueba gratis acaba mañana",
    reminderBody: "Si no quieres seguir, cancélala hoy en Ajustes › Apple ID › Suscripciones.",
  },
  android: {
    legal: "Prueba gratuita de {n} días. Después, {price} al año con renovación automática. Cancela al menos 24 h antes de que termine la prueba en Google Play › Pagos y suscripciones › Suscripciones para no pagar.",
    reminderBody: "Si no quieres seguir, cancélala hoy en Google Play › Pagos y suscripciones › Suscripciones.",
    theirPhoneNote: "Con el grupo familiar de Google",
    yourPhoneNote: "Si no usáis grupo familiar",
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
  trialBand: { one: "1 day free", other: "{n} days free" },
  ctaTrial: { one: "Start 1 day free", other: "Start {n} days free" },
  trial: {
    legal:
      "{n}-day free trial. Then {price} a year, renewing automatically. Cancel at least 24 h before the trial ends in Settings › Apple ID › Subscriptions to avoid paying.",
    reminderTitle: "Your free trial ends tomorrow",
    reminderBody: "If you don't want to continue, cancel today in Settings › Apple ID › Subscriptions.",
  },
  android: {
    legal: "{n}-day free trial. Then {price} a year, renewing automatically. Cancel at least 24 h before the trial ends in Google Play › Payments & subscriptions › Subscriptions to avoid paying.",
    reminderBody: "If you don't want to continue, cancel today in Google Play › Payments & subscriptions › Subscriptions.",
    theirPhoneNote: "With a Google family group",
    yourPhoneNote: "If you don't use a family group",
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
  trialBand: { one: "1 jour gratuit", other: "{n} jours gratuits" },
  ctaTrial: { one: "Commencer 1 jour gratuit", other: "Commencer {n} jours gratuits" },
  trial: {
    legal:
      "Essai gratuit de {n} jours. Ensuite, {price} par an avec renouvellement automatique. Annule au moins 24 h avant la fin de l'essai dans Réglages › Identifiant Apple › Abonnements pour ne rien payer.",
    reminderTitle: "Ton essai gratuit se termine demain",
    reminderBody: "Si tu ne veux pas continuer, annule aujourd'hui dans Réglages › Identifiant Apple › Abonnements.",
  },
  android: {
    legal: "Essai gratuit de {n} jours. Ensuite, {price} par an avec renouvellement automatique. Annule au moins 24 h avant la fin de l'essai dans Google Play › Paiements et abonnements › Abonnements pour ne rien payer.",
    reminderBody: "Si tu ne veux pas continuer, annule aujourd'hui dans Google Play › Paiements et abonnements › Abonnements.",
    theirPhoneNote: "Avec le groupe familial Google",
    yourPhoneNote: "Sans groupe familial",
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
    trial: { ...copy.trial, legal: copy.android.legal, reminderBody: copy.android.reminderBody },
    parents: { ...copy.parents, theirPhoneNote: copy.android.theirPhoneNote, yourPhoneNote: copy.android.yourPhoneNote },
  };
}

