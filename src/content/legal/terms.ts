import type { LegalContent } from "./types";
import { formatPrice, type PlanId, type WebPrices } from "@/lib/plans";

/**
 * Terms of use content. This is not legal advice — have it reviewed by a
 * lawyer before relying on it in production.
 */
export function termsContent(prices: WebPrices): LegalContent {
  /** " (price)" as Lemon Squeezy has it, or nothing when it isn't known:
   *  prices are never written here. */
  const eur = (locale: "es" | "en" | "fr") => {
    const one = (plan: PlanId) => {
      const p = prices[plan];
      return p ? ` (${formatPrice(p.price, locale, p.currency)})` : "";
    };
    return { weekly: one("weekly"), monthly: one("monthly"), yearly: one("yearly") };
  };
  return {
    es: {
      title: "Términos de Uso",
      updated: "Última actualización: 19 de diciembre de 2026",
      intro:
        "Al usar Eloq AI aceptas estos términos. Léelos con calma — hemos intentado que sean claros y reflejen lo que el producto realmente hace hoy.",
      sections: [
        {
          heading: "1. Quiénes somos",
          paragraphs: [
            "Eloq AI es un servicio operado por Paul Daudin Muñoz, con contacto en paulmunozdaudin@gmail.com.",
          ],
        },
        {
          heading: "2. Qué es el servicio",
          paragraphs: [
            "Eloq AI te permite grabar presentaciones habladas, transcribirlas automáticamente y recibir un análisis generado por inteligencia artificial (puntuaciones, resumen, recomendaciones, preguntas de práctica y una versión reescrita de tu discurso).",
            "El feedback que recibes es generado automáticamente y puede contener errores, imprecisiones u omisiones. No es asesoramiento profesional, médico, psicológico ni legal, y no debe usarse como único preparativo para decisiones de alto riesgo (por ejemplo, una entrevista de trabajo real o una defensa académica) sin criterio propio adicional.",
          ],
        },
        {
          heading: "3. Quién puede usarlo",
          paragraphs: [
            "Debes tener al menos 16 años, o la edad mínima de consentimiento digital de tu país, para crear una cuenta. Si eres menor de esa edad, necesitas el consentimiento de tu tutor legal.",
            "Puedes usar el modo invitado (sin cuenta) para practicar; en ese caso tu historial se guarda solo en tu propio navegador y es tu responsabilidad.",
          ],
        },
        {
          heading: "4. Tu contenido",
          paragraphs: [
            "El texto transcrito de tus prácticas y los informes generados siguen siendo tuyos. Nos concedes una licencia limitada para procesarlos únicamente con el fin de prestarte el servicio (transcribir, analizar y mostrarte tu historial).",
            "No subas ni generes contenido ilegal, difamatorio, de acoso, o que infrinja derechos de terceros al usar el servicio.",
          ],
        },
        {
          heading: "5. Uso aceptable",
          paragraphs: [
            "No debes intentar sobrecargar, hackear, aplicar ingeniería inversa, ni acceder sin autorización a partes del servicio o de sus sistemas. No debes usar el servicio para entrenar modelos de IA competidores extrayendo su contenido de forma masiva y automatizada.",
            "Nos reservamos el derecho de suspender o eliminar cuentas que incumplan estos términos.",
          ],
        },
        {
          heading: "6. Planes y pagos",
          paragraphs: [
            `Eloq AI ofrece una práctica de prueba y un plan de pago, Eloq Premium, con tres periodos de facturación: semanal${eur("es").weekly}, mensual${eur("es").monthly} y anual${eur("es").yearly}. Sin suscripción puedes hacer tu primera práctica gratis y ver su nota; el análisis completo y el resto de prácticas requieren Eloq Premium, que incluye prácticas ilimitadas. El plan anual puede incluir unos días de prueba gratis: si no cancelas antes de que termine la prueba, se cobra el plan anual. El precio que se aplica es el que se muestra en el momento de la contratación (en las apps, el que indica la tienda de tu país).`,
            "La suscripción se renueva automáticamente al final de cada periodo (semana, mes o año) por el mismo importe hasta que la canceles. Si cancelas, conservas el acceso Premium hasta el final del periodo ya pagado.",
            "En la web, los pagos se procesan a través de Lemon Squeezy; nosotros no almacenamos los datos completos de tu tarjeta, y puedes cancelar en cualquier momento desde tu perfil (portal de facturación).",
            "En la app de iOS, la compra se hace con tu cuenta de Apple: el cobro se carga a tu Apple ID al confirmar la compra y la suscripción se renueva salvo que la canceles al menos 24 horas antes del final del periodo. Se gestiona y se cancela desde los ajustes de tu cuenta de Apple (Ajustes → tu nombre → Suscripciones). Una suscripción comprada en la app queda asociada a tu Apple ID y se puede recuperar con «Restaurar compras».",
            "En la app de Android, la compra se hace con tu cuenta de Google Play: el cobro se carga a tu forma de pago de Google Play al confirmar la compra y la suscripción se renueva automáticamente hasta que la canceles. Se gestiona y se cancela desde Google Play (Perfil → Pagos y suscripciones → Suscripciones). Una suscripción comprada en la app queda asociada a tu cuenta de Google y se puede recuperar con «Restaurar compras».",
            "Podemos cambiar los precios en el futuro; si te afecta como suscriptor activo, te avisaremos con antelación razonable antes de que se aplique en tu siguiente renovación.",
          ],
        },
        {
          heading: "7. Reembolsos y derecho de desistimiento",
          paragraphs: [
            "Como norma general, no ofrecemos reembolsos por la parte ya transcurrida de un periodo de suscripción ya pagado — puedes cancelar en cualquier momento, pero seguirás teniendo acceso Premium hasta el final de ese periodo.",
            "Si resides en la Unión Europea, la ley te reconoce un derecho de desistimiento de 14 días en contrataciones a distancia. Para servicios digitales como este, ese derecho se pierde si accedes al contenido Premium inmediatamente tras contratarlo con tu consentimiento expreso — algo que ocurre automáticamente al suscribirte, ya que el acceso se activa al instante. Dicho esto, si nos escribes dentro de los 14 días siguientes a tu primera suscripción y apenas has usado el plan Premium, valoraremos el reembolso de buena fe caso por caso.",
            "Para solicitar un reembolso o resolver cualquier duda sobre un cargo, escribe a paulmunozdaudin@gmail.com.",
            "Las compras hechas en la app de iOS las cobra Apple, y su reembolso se solicita a Apple (reportaproblem.apple.com); nosotros no podemos devolver esos importes.",
            "Las compras hechas en la app de Android las cobra Google, y su reembolso se solicita a Google Play según sus políticas de reembolso.",
          ],
        },
        {
          heading: "8. Propiedad intelectual",
          paragraphs: [
            "El diseño, la marca, el código y los contenidos propios de Eloq AI son propiedad de Paul Daudin Muñoz. Las bibliotecas de código abierto utilizadas mantienen sus propias licencias.",
          ],
        },
        {
          heading: "9. Cancelación",
          paragraphs: [
            "Puedes dejar de usar el servicio cuando quieras. Si tienes cuenta y quieres eliminarla, hazlo desde Ajustes → «Eliminar cuenta» o escríbenos a paulmunozdaudin@gmail.com. Eliminar la cuenta no cancela una suscripción hecha con Apple o Google: cancélala también desde tu tienda. Podemos suspender o cerrar cuentas que incumplan estos términos, avisando cuando sea razonablemente posible.",
          ],
        },
        {
          heading: "10. El servicio se ofrece 'tal cual'",
          paragraphs: [
            "Eloq AI se ofrece sin garantías de disponibilidad ininterrumpida, ausencia de errores, o idoneidad para un fin concreto. Hacemos lo posible por mantenerlo funcionando correctamente, pero no podemos garantizarlo al 100%.",
          ],
        },
        {
          heading: "11. Limitación de responsabilidad",
          paragraphs: [
            "En la máxima medida permitida por la ley, no seremos responsables de daños indirectos, incidentales o consecuentes derivados del uso del servicio, incluyendo decisiones tomadas basándote en el feedback generado por la IA.",
          ],
        },
        {
          heading: "12. Ley aplicable",
          paragraphs: [
            "Estos términos se rigen por la legislación española, y cualquier disputa se someterá a los juzgados y tribunales de España.",
          ],
        },
        {
          heading: "13. Cambios en estos términos",
          paragraphs: [
            "Podemos actualizar estos términos ocasionalmente. Si el cambio es relevante, actualizaremos la fecha indicada arriba y, cuando corresponda, te avisaremos por otros medios.",
          ],
        },
      ],
    },
    fr: {
      title: "Conditions d'Utilisation",
      updated: "Dernière mise à jour : 19 décembre 2026",
      intro:
        "En utilisant Eloq AI, tu acceptes ces conditions. Prends un moment pour les lire — nous avons essayé de les garder claires et fidèles à ce que le produit fait réellement aujourd'hui.",
      sections: [
        {
          heading: "1. Qui nous sommes",
          paragraphs: [
            "Eloq AI est un service exploité par Paul Daudin Muñoz, joignable à paulmunozdaudin@gmail.com.",
          ],
        },
        {
          heading: "2. Ce qu'est le service",
          paragraphs: [
            "Eloq AI te permet d'enregistrer des présentations orales, de les transcrire automatiquement, et de recevoir une analyse générée par intelligence artificielle (notes, résumé, recommandations, questions d'entraînement et une version réécrite de ton discours).",
            "Le retour que tu reçois est généré automatiquement et peut contenir des erreurs, des imprécisions ou des omissions. Ce n'est pas un conseil professionnel, médical, psychologique ou juridique, et il ne doit pas être ta seule préparation pour des décisions à fort enjeu (par exemple un véritable entretien d'embauche ou une soutenance académique) sans ton propre jugement en complément.",
          ],
        },
        {
          heading: "3. Qui peut l'utiliser",
          paragraphs: [
            "Tu dois avoir au moins 16 ans, ou l'âge minimum de consentement numérique de ton pays, pour créer un compte. Si tu es plus jeune, tu as besoin du consentement de ton représentant légal.",
            "Tu peux utiliser le mode invité (sans compte) pour t'entraîner ; dans ce cas, ton historique est stocké uniquement dans ton propre navigateur et reste sous ta responsabilité.",
          ],
        },
        {
          heading: "4. Ton contenu",
          paragraphs: [
            "Le texte transcrit de tes entraînements et les rapports générés restent les tiens. Tu nous accordes une licence limitée pour les traiter uniquement dans le but de te fournir le service (transcrire, analyser et t'afficher ton historique).",
            "Ne mets pas en ligne et ne génère pas de contenu illégal, diffamatoire, harcelant, ou portant atteinte aux droits de tiers en utilisant le service.",
          ],
        },
        {
          heading: "5. Utilisation acceptable",
          paragraphs: [
            "Tu ne dois pas tenter de surcharger, pirater, désassembler, ni accéder sans autorisation à des parties du service ou de ses systèmes. Tu ne dois pas utiliser le service pour entraîner des modèles d'IA concurrents en extrayant son contenu de façon massive et automatisée.",
            "Nous nous réservons le droit de suspendre ou de supprimer les comptes qui enfreignent ces conditions.",
          ],
        },
        {
          heading: "6. Formules et paiement",
          paragraphs: [
            `Eloq AI propose un entraînement d'essai et une formule payante, Eloq Premium, avec trois périodes de facturation : hebdomadaire${eur("fr").weekly}, mensuelle${eur("fr").monthly} et annuelle${eur("fr").yearly}. Sans abonnement, tu peux faire ton premier entraînement gratuitement et voir sa note ; l'analyse complète et les entraînements suivants nécessitent Eloq Premium, qui inclut des entraînements illimités. La formule annuelle peut inclure quelques jours d'essai gratuit : si tu n'annules pas avant la fin de l'essai, la formule annuelle est facturée. Le prix appliqué est celui affiché au moment de la souscription (dans les applications, celui indiqué par la boutique de ton pays).`,
            "L'abonnement se renouvelle automatiquement à la fin de chaque période (semaine, mois ou année) pour le même montant jusqu'à ce que tu l'annules. Si tu annules, tu conserves l'accès Premium jusqu'à la fin de la période déjà payée.",
            "Sur le site, les paiements sont traités via Lemon Squeezy ; nous ne stockons jamais les données complètes de ta carte, et tu peux annuler à tout moment depuis ton profil (portail de facturation).",
            "Dans l'app iOS, l'achat se fait avec ton compte Apple : le paiement est débité de ton identifiant Apple à la confirmation de l'achat et l'abonnement se renouvelle sauf annulation au moins 24 heures avant la fin de la période. Il se gère et s'annule dans les réglages de ton compte Apple (Réglages → ton nom → Abonnements). Un abonnement acheté dans l'app est lié à ton identifiant Apple et peut être récupéré avec « Restaurer les achats ».",
            "Dans l'app Android, l'achat se fait avec ton compte Google Play : le paiement est débité de ton moyen de paiement Google Play à la confirmation de l'achat et l'abonnement se renouvelle automatiquement jusqu'à ce que tu l'annules. Il se gère et s'annule dans Google Play (Profil → Paiements et abonnements → Abonnements). Un abonnement acheté dans l'app est lié à ton compte Google et peut être récupéré avec « Restaurer les achats ».",
            "Nous pouvons modifier les prix à l'avenir ; si tu es abonné actif, nous te préviendrons avec un délai raisonnable avant que cela s'applique à ton prochain renouvellement.",
          ],
        },
        {
          heading: "7. Remboursements et droit de rétractation",
          paragraphs: [
            "En règle générale, nous ne remboursons pas la partie déjà écoulée d'une période d'abonnement déjà payée — tu peux annuler à tout moment, mais tu conserveras l'accès Premium jusqu'à la fin de cette période.",
            "Si tu résides dans l'Union européenne, la loi te reconnaît un droit de rétractation de 14 jours pour les contrats conclus à distance. Pour les services numériques comme celui-ci, ce droit est perdu dès lors que tu accèdes au contenu Premium immédiatement après la souscription avec ton consentement exprès — ce qui se produit automatiquement lors de l'abonnement, puisque l'accès est activé instantanément. Cela dit, si tu nous écris dans les 14 jours suivant ta première souscription et que tu as à peine utilisé le plan Premium, nous étudierons un remboursement de bonne foi, au cas par cas.",
            "Pour demander un remboursement ou pour toute question sur un prélèvement, écris à paulmunozdaudin@gmail.com.",
            "Les achats effectués dans l'app iOS sont facturés par Apple, et leur remboursement se demande à Apple (reportaproblem.apple.com) ; nous ne pouvons pas rembourser ces montants nous-mêmes.",
            "Les achats effectués dans l'app Android sont facturés par Google, et leur remboursement se demande à Google Play selon ses règles de remboursement.",
          ],
        },
        {
          heading: "8. Propriété intellectuelle",
          paragraphs: [
            "Le design, la marque, le code et les contenus propres à Eloq AI appartiennent à Paul Daudin Muñoz. Les bibliothèques open source utilisées conservent leurs propres licences.",
          ],
        },
        {
          heading: "9. Résiliation",
          paragraphs: [
            "Tu peux arrêter d'utiliser le service à tout moment. Si tu as un compte et souhaites le supprimer, fais-le depuis Réglages → « Supprimer le compte » ou écris-nous à paulmunozdaudin@gmail.com. Supprimer ton compte n'annule pas un abonnement souscrit via Apple ou Google : annule-le aussi depuis ta boutique. Nous pouvons suspendre ou fermer les comptes qui enfreignent ces conditions, en te prévenant lorsque cela est raisonnablement possible.",
          ],
        },
        {
          heading: "10. Le service est fourni « tel quel »",
          paragraphs: [
            "Eloq AI est fourni sans garantie de disponibilité ininterrompue, d'absence d'erreurs, ou d'adéquation à un usage particulier. Nous faisons de notre mieux pour le maintenir en bon fonctionnement, mais nous ne pouvons pas le garantir à 100 %.",
          ],
        },
        {
          heading: "11. Limitation de responsabilité",
          paragraphs: [
            "Dans la mesure maximale permise par la loi, nous ne serons pas responsables des dommages indirects, accessoires ou consécutifs découlant de l'utilisation du service, y compris des décisions prises sur la base du retour généré par l'IA.",
          ],
        },
        {
          heading: "12. Loi applicable",
          paragraphs: [
            "Ces conditions sont régies par le droit espagnol, et tout litige sera soumis aux tribunaux d'Espagne.",
          ],
        },
        {
          heading: "13. Modifications de ces conditions",
          paragraphs: [
            "Nous pouvons mettre à jour ces conditions occasionnellement. Si le changement est significatif, nous mettrons à jour la date indiquée ci-dessus et, le cas échéant, nous te préviendrons par d'autres moyens.",
          ],
        },
      ],
    },
    en: {
      title: "Terms of Use",
      updated: "Last updated: December 19, 2026",
      intro:
        "By using Eloq AI you agree to these terms. Take a moment to read them — we've tried to keep them clear and accurate to what the product actually does today.",
      sections: [
        {
          heading: "1. Who we are",
          paragraphs: [
            "Eloq AI is a service operated by Paul Daudin Muñoz, contactable at paulmunozdaudin@gmail.com.",
          ],
        },
        {
          heading: "2. What the service is",
          paragraphs: [
            "Eloq AI lets you record spoken presentations, automatically transcribe them, and receive an AI-generated analysis (scores, summary, recommendations, practice questions, and a rewritten version of your speech).",
            "The feedback you receive is generated automatically and may contain errors, inaccuracies or omissions. It is not professional, medical, psychological or legal advice, and shouldn't be used as your only preparation for high-stakes decisions (for example, a real job interview or an academic defense) without your own additional judgment.",
          ],
        },
        {
          heading: "3. Who can use it",
          paragraphs: [
            "You must be at least 16, or the minimum digital-consent age in your country, to create an account. If you are younger, you need your legal guardian's consent.",
            "You can use guest mode (no account) to practice; in that case your history is stored only in your own browser and is your responsibility.",
          ],
        },
        {
          heading: "4. Your content",
          paragraphs: [
            "The transcribed text from your practices and the generated reports remain yours. You grant us a limited license to process them solely to provide the service (transcribing, analyzing, and showing you your history).",
            "Don't upload or generate illegal, defamatory, harassing content, or content that infringes third-party rights while using the service.",
          ],
        },
        {
          heading: "5. Acceptable use",
          paragraphs: [
            "You must not attempt to overload, hack, reverse-engineer, or gain unauthorized access to parts of the service or its systems. You must not use the service to train competing AI models by mass, automated scraping of its content.",
            "We reserve the right to suspend or remove accounts that violate these terms.",
          ],
        },
        {
          heading: "6. Plans and payment",
          paragraphs: [
            `Eloq AI offers a trial practice and a paid plan, Eloq Premium, with three billing periods: weekly${eur("en").weekly}, monthly${eur("en").monthly} and yearly${eur("en").yearly}. Without a subscription you can do your first practice for free and see its score; the full analysis and further practices require Eloq Premium, which includes unlimited practices. The yearly plan may include a few free trial days: if you don't cancel before the trial ends, the yearly plan is charged. The price that applies is the one shown when you subscribe (in the apps, the one shown by your country's store).`,
            "The subscription renews automatically at the end of each period (week, month or year) for the same amount until you cancel. If you cancel, you keep Premium access until the end of the period already paid for.",
            "On the website, payments are processed through Lemon Squeezy; we never store your full card details, and you can cancel at any time from your profile (billing portal).",
            "In the iOS app, the purchase is made with your Apple account: payment is charged to your Apple ID when you confirm the purchase, and the subscription renews unless it is cancelled at least 24 hours before the end of the period. You manage and cancel it in your Apple account settings (Settings → your name → Subscriptions). A subscription bought in the app is tied to your Apple ID and can be recovered with “Restore purchases”.",
            "In the Android app, the purchase is made with your Google Play account: payment is charged to your Google Play payment method when you confirm the purchase, and the subscription renews automatically until you cancel it. You manage and cancel it in Google Play (Profile → Payments & subscriptions → Subscriptions). A subscription bought in the app is tied to your Google account and can be recovered with “Restore purchases”.",
            "We may change prices in the future; if you're an active subscriber, we'll give you reasonable advance notice before it applies to your next renewal.",
          ],
        },
        {
          heading: "7. Refunds and right of withdrawal",
          paragraphs: [
            "As a general rule, we don't refund the elapsed portion of an already-paid subscription period — you can cancel anytime, but you'll keep Premium access until the end of that period.",
            "If you're in the European Union, the law gives you a 14-day right of withdrawal for distance contracts. For digital services like this one, that right is lost once you access the Premium content immediately after subscribing with your express consent — which happens automatically when you subscribe, since access is activated instantly. That said, if you email us within 14 days of your first subscription and have barely used the Premium plan, we'll consider a good-faith refund on a case-by-case basis.",
            "To request a refund or ask about a charge, write to paulmunozdaudin@gmail.com.",
            "Purchases made in the iOS app are billed by Apple, and refunds for them are requested from Apple (reportaproblem.apple.com); we cannot refund those ourselves.",
            "Purchases made in the Android app are billed by Google, and refunds for them are requested from Google Play under its refund policies.",
          ],
        },
        {
          heading: "8. Intellectual property",
          paragraphs: [
            "The design, branding, code and original content of Eloq AI belong to Paul Daudin Muñoz. Open-source libraries used retain their own licenses.",
          ],
        },
        {
          heading: "9. Cancellation",
          paragraphs: [
            "You can stop using the service at any time. If you have an account and want it deleted, do it from Settings → “Delete account” or email us at paulmunozdaudin@gmail.com. Deleting your account does not cancel a subscription made through Apple or Google: cancel it in your store too. We may suspend or close accounts that violate these terms, notifying you when reasonably possible.",
          ],
        },
        {
          heading: "10. Service provided 'as is'",
          paragraphs: [
            "Eloq AI is provided without guarantees of uninterrupted availability, error-free operation, or fitness for a particular purpose. We do our best to keep it running well, but we can't guarantee it 100%.",
          ],
        },
        {
          heading: "11. Limitation of liability",
          paragraphs: [
            "To the maximum extent permitted by law, we won't be liable for indirect, incidental or consequential damages arising from use of the service, including decisions made based on AI-generated feedback.",
          ],
        },
        {
          heading: "12. Governing law",
          paragraphs: [
            "These terms are governed by the laws of Spain, and any dispute will be submitted to the courts of Spain.",
          ],
        },
        {
          heading: "13. Changes to these terms",
          paragraphs: [
            "We may update these terms occasionally. If a change is material, we'll update the date above and, where appropriate, notify you through other means.",
          ],
        },
      ],
    },
  };
}
