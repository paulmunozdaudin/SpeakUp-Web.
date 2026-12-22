import type { Locale } from "@/lib/i18n";
import { isAndroidApp } from "@/lib/native";
import type { PlanId } from "@/lib/plans";

/**
 * Text for the paywall's newer pieces: the "what you get" carousel, the
 * Premium screen of the apps and its free trial. Placeholders in {braces} are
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
  android: { subscription: string; reminderBody: string };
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
    /** Under "nothing to restore": whoever paid on another phone. */
    signIn: string;
    terms: string;
    privacy: string;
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
    signIn: "Entrar con mi cuenta",
    terms: "Términos",
    privacy: "Privacidad",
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
    signIn: "Sign in with my account",
    terms: "Terms",
    privacy: "Privacy",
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
    signIn: "Me connecter avec mon compte",
    terms: "Conditions",
    privacy: "Confidentialité",
  },
};

export const PAYWALL_COPY: Record<Locale, PaywallCopy> = { es, en, fr };

/** The copy for the store this person pays through: on the Android app,
 *  the Apple-specific instructions become Google Play ones. */
export function storeCopy(copy: PaywallCopy): PaywallCopy {
  if (!isAndroidApp()) return copy;
  return {
    ...copy,
    trial: { ...copy.trial, reminderBody: copy.android.reminderBody },
    app: { ...copy.app, subscription: copy.android.subscription },
  };
}

