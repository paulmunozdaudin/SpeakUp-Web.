import { formatPrice, pricePerWeek, type WebPrices } from "@/lib/plans";
import type { LegalContent } from "./types";

/** /padres — the page a student's "Ask your parents" message links to:
 *  what Eloq is, what it costs and how parents can pay. */
export function parentsContent(prices: WebPrices): LegalContent {
  // Prices as Lemon Squeezy has them; never written here. Without all three
  // the page names the plans and points to the price shown before paying.
  const { weekly, monthly, yearly } = prices;
  const known = weekly && monthly && yearly;
  const price = (p: { price: number; currency: string }, locale: "es" | "en" | "fr") => formatPrice(p.price, locale, p.currency);
  const perWeek = (locale: "es" | "en" | "fr") => (yearly ? formatPrice(pricePerWeek(yearly.price, "yearly"), locale, yearly.currency) : "");
  const list = {
    es: known
      ? `Semanal: ${price(weekly, "es")} a la semana. Mensual: ${price(monthly, "es")} al mes. Anual: ${price(yearly, "es")} al año (unos ${perWeek("es")} a la semana).`
      : "Hay plan semanal, mensual y anual. El precio de cada uno se ve en la app antes de pagar.",
    en: known
      ? `Weekly: ${price(weekly, "en")} a week. Monthly: ${price(monthly, "en")} a month. Yearly: ${price(yearly, "en")} a year (about ${perWeek("en")} a week).`
      : "There is a weekly, a monthly and a yearly plan. Each one's price is shown in the app before paying.",
    fr: known
      ? `Hebdomadaire : ${price(weekly, "fr")} par semaine. Mensuel : ${price(monthly, "fr")} par mois. Annuel : ${price(yearly, "fr")} par an (environ ${perWeek("fr")} par semaine).`
      : "Il existe une formule hebdomadaire, mensuelle et annuelle. Le prix de chacune s'affiche dans l'app avant de payer.",
  };
  return {
    es: {
      title: "Eloq, explicado para padres",
      updated: "Para familias",
      intro:
        "Tu hijo o hija te ha enviado este enlace porque quiere usar Eloq. Aquí tienes, en dos minutos, qué es, cuánto cuesta y cómo se paga.",
      sections: [
        {
          heading: "Qué es Eloq",
          paragraphs: [
            "Eloq es una app para aprender a hablar en público: exposiciones en clase, exámenes orales, presentaciones y entrevistas.",
            "Funciona con retos cortos: habla un minuto sobre un tema y recibe una nota de 0 a 100, lo que ha hecho bien, lo que más le resta y un consejo concreto para mejorar. También tiene modos para preparar exámenes orales y entrevistas.",
          ],
        },
        {
          heading: "Cuánto cuesta",
          paragraphs: [
            "Eloq Premium da acceso a todo: el análisis completo de cada práctica y retos sin límite.",
            list.es,
            "Si el plan anual tiene una prueba gratis, no se cobra nada hasta que termina, y si se cancela antes no se paga nada. La tienda (Apple o Google Play) muestra siempre el precio exacto y la fecha del primer cobro antes de confirmar.",
          ],
        },
        {
          heading: "Cómo se paga",
          paragraphs: [
            "El pago se hace a través de la tienda del móvil, como cualquier compra de apps: Apple en el iPhone y Google Play en Android. Hay dos formas:",
            "Desde vuestro móvil, con «En familia» de Apple o el grupo familiar de Google: si tenéis activada la aprobación de compras, cuando pulse comprar os llegará un aviso para aprobarlo o rechazarlo.",
            "En su móvil: pulsa comprar y vosotros ponéis la contraseña de su cuenta o vuestra tarjeta.",
            "Al pagar, Eloq se desbloquea solo. No hace falta crear ninguna cuenta.",
          ],
        },
        {
          heading: "Cancelar cuando queráis",
          paragraphs: [
            "No hay permanencia. La suscripción se renueva automáticamente hasta que se cancela, y se cancela en un minuto, al menos 24 horas antes de la renovación: en el iPhone, desde Ajustes › [su nombre] › Suscripciones; en Android, desde Google Play › Pagos y suscripciones › Suscripciones.",
          ],
        },
        {
          heading: "Privacidad y seguridad",
          paragraphs: [
            "Eloq no muestra anuncios. Las grabaciones se usan para analizar cómo habla y darle su nota y sus consejos.",
            "La cuenta y todos sus datos se pueden borrar en cualquier momento desde Ajustes. Más detalles en nuestra Política de privacidad: eloq-oral.com/privacy.",
          ],
        },
        {
          heading: "¿Dudas?",
          paragraphs: ["Escríbenos a paulmunozdaudin@gmail.com y te respondemos personalmente."],
        },
      ],
    },
    en: {
      title: "Eloq, explained for parents",
      updated: "For families",
      intro:
        "Your son or daughter sent you this link because they'd like to use Eloq. Here, in two minutes, is what it is, what it costs and how to pay.",
      sections: [
        {
          heading: "What Eloq is",
          paragraphs: [
            "Eloq is an app for learning to speak in public: class presentations, oral exams, talks and interviews.",
            "It works with short challenges: they speak for a minute on a topic and get a score from 0 to 100, what they did well, what holds them back most and a concrete tip to improve. It also has modes to prepare oral exams and interviews.",
          ],
        },
        {
          heading: "What it costs",
          paragraphs: [
            "Eloq Premium unlocks everything: the full analysis of every practice and unlimited challenges.",
            list.en,
            "If the yearly plan has a free trial, nothing is charged until it ends, and cancelling before then costs nothing. The store (Apple or Google Play) always shows the exact price and the date of the first charge before you confirm.",
          ],
        },
        {
          heading: "How to pay",
          paragraphs: [
            "Payment goes through the phone's app store, like any app purchase: Apple on iPhone and Google Play on Android. There are two ways:",
            "From your phone, with Apple Family Sharing or a Google family group: if purchase approval is on, when they tap buy you get a request to approve or decline.",
            "On their phone: they tap buy and you enter their account password or your card.",
            "Once paid, Eloq unlocks by itself. No account needs to be created.",
          ],
        },
        {
          heading: "Cancel anytime",
          paragraphs: [
            "No commitment. The subscription renews automatically until cancelled, and you cancel it in a minute, at least 24 hours before it renews: on iPhone in Settings › [their name] › Subscriptions; on Android in Google Play › Payments & subscriptions › Subscriptions.",
          ],
        },
        {
          heading: "Privacy and safety",
          paragraphs: [
            "Eloq shows no ads. Recordings are used to analyse how they speak and give them their score and tips.",
            "The account and all its data can be deleted at any time from Settings. More in our Privacy Policy: eloq-oral.com/privacy.",
          ],
        },
        {
          heading: "Questions?",
          paragraphs: ["Write to us at paulmunozdaudin@gmail.com and we'll answer personally."],
        },
      ],
    },
    fr: {
      title: "Eloq, expliqué aux parents",
      updated: "Pour les familles",
      intro:
        "Votre enfant vous a envoyé ce lien parce qu'il aimerait utiliser Eloq. Voici, en deux minutes, ce que c'est, combien ça coûte et comment payer.",
      sections: [
        {
          heading: "Ce qu'est Eloq",
          paragraphs: [
            "Eloq est une application pour apprendre à parler en public : exposés en classe, oraux d'examen, présentations et entretiens.",
            "Elle fonctionne avec des défis courts : il parle une minute sur un sujet et reçoit une note de 0 à 100, ce qu'il a bien fait, ce qui le pénalise le plus et un conseil concret pour progresser. Elle propose aussi des modes pour préparer les oraux d'examen et les entretiens.",
          ],
        },
        {
          heading: "Combien ça coûte",
          paragraphs: [
            "Eloq Premium débloque tout : l'analyse complète de chaque entraînement et des défis illimités.",
            list.fr,
            "Si l'offre annuelle comprend un essai gratuit, rien n'est facturé avant la fin de l'essai, et annuler avant ne coûte rien. La boutique (Apple ou Google Play) affiche toujours le prix exact et la date du premier paiement avant de confirmer.",
          ],
        },
        {
          heading: "Comment payer",
          paragraphs: [
            "Le paiement passe par la boutique du téléphone, comme tout achat d'app : Apple sur iPhone et Google Play sur Android. Deux possibilités :",
            "Depuis votre téléphone, avec le Partage familial d'Apple ou un groupe familial Google : si l'approbation des achats est activée, vous recevez une demande à accepter ou refuser quand il appuie sur acheter.",
            "Sur son téléphone : il appuie sur acheter et vous saisissez le mot de passe de son compte ou votre carte.",
            "Une fois payé, Eloq se débloque tout seul. Aucun compte à créer.",
          ],
        },
        {
          heading: "Annuler quand vous voulez",
          paragraphs: [
            "Sans engagement. L'abonnement se renouvelle automatiquement jusqu'à son annulation, qui se fait en une minute, au moins 24 heures avant le renouvellement : sur iPhone dans Réglages › [son nom] › Abonnements ; sur Android dans Google Play › Paiements et abonnements › Abonnements.",
          ],
        },
        {
          heading: "Confidentialité et sécurité",
          paragraphs: [
            "Eloq n'affiche aucune publicité. Les enregistrements servent à analyser sa façon de parler et à lui donner sa note et ses conseils.",
            "Le compte et toutes ses données peuvent être supprimés à tout moment depuis les Réglages. Plus de détails dans notre Politique de confidentialité : eloq-oral.com/privacy.",
          ],
        },
        {
          heading: "Des questions ?",
          paragraphs: ["Écrivez-nous à paulmunozdaudin@gmail.com, nous vous répondons personnellement."],
        },
      ],
    },
  };
}
