import type { LegalContent } from "./types";

/** Help page (/support) — also the Support URL given to the App Store. */
export const supportContent: LegalContent = {
  es: {
    title: "Ayuda y soporte",
    updated: "Última actualización: 19 de diciembre de 2026",
    intro:
      "¿Algo no funciona o tienes una duda? Escríbenos y te respondemos personalmente, normalmente en menos de 48 horas.",
    sections: [
      {
        heading: "Contacto",
        paragraphs: [
          "Email: paulmunozdaudin@gmail.com",
          "Cuéntanos qué intentabas hacer, qué ocurrió y en qué dispositivo (iPhone, Android, ordenador, navegador). Si puedes, añade una captura de pantalla.",
        ],
      },
      {
        heading: "El micrófono no funciona",
        paragraphs: [
          "En el iPhone: abre Ajustes → Eloq y activa «Micrófono». Para el reto «Mírame» y el modo «Voz + cámara», activa también «Cámara».",
          "En Android: abre Ajustes → Aplicaciones → Eloq → Permisos y permite «Micrófono» (y «Cámara» para «Mírame» y «Voz + cámara»).",
          "En el ordenador: pulsa el icono del candado junto a la dirección de la web y permite el micrófono. Después recarga la página.",
        ],
      },
      {
        heading: "Mi grabación no se analiza",
        paragraphs: [
          "Comprueba que tienes conexión a internet y que has hablado al menos unos segundos. Si el problema continúa, escríbenos indicando la hora aproximada de la grabación.",
        ],
      },
      {
        heading: "Eliminar tu cuenta",
        paragraphs: [
          "En la app o en la web, con tu sesión iniciada, ve a Perfil → Ajustes → «Eliminar cuenta». Se borran para siempre tu cuenta, tu historial y tu progreso. Si no puedes acceder, escríbenos desde el email de tu cuenta y la eliminamos nosotros.",
        ],
      },
      {
        heading: "Privacidad",
        paragraphs: [
          "En nuestra Política de privacidad (eloq-oral.com/privacy) explicamos qué datos tratamos y con quién los compartimos. En la app puedes retirar el permiso de análisis con IA en Perfil → Ajustes.",
        ],
      },
    ],
  },
  fr: {
    title: "Aide et support",
    updated: "Dernière mise à jour : 19 décembre 2026",
    intro:
      "Quelque chose ne fonctionne pas ou tu as une question ? Écris-nous : nous te répondons personnellement, en général en moins de 48 heures.",
    sections: [
      {
        heading: "Contact",
        paragraphs: [
          "E-mail : paulmunozdaudin@gmail.com",
          "Dis-nous ce que tu essayais de faire, ce qui s'est passé et sur quel appareil (iPhone, Android, ordinateur, navigateur). Si possible, ajoute une capture d'écran.",
        ],
      },
      {
        heading: "Le micro ne fonctionne pas",
        paragraphs: [
          "Sur iPhone : ouvre Réglages → Eloq et active « Micro ». Pour le défi « Regarde-moi » et le mode « Voix + caméra », active aussi « Appareil photo ».",
          "Sur Android : ouvre Paramètres → Applications → Eloq → Autorisations et autorise « Micro » (et « Appareil photo » pour « Regarde-moi » et « Voix + caméra »).",
          "Sur ordinateur : clique sur le cadenas à côté de l'adresse du site et autorise le micro. Recharge ensuite la page.",
        ],
      },
      {
        heading: "Mon enregistrement n'est pas analysé",
        paragraphs: [
          "Vérifie que tu es connecté(e) à Internet et que tu as parlé au moins quelques secondes. Si le problème persiste, écris-nous en indiquant l'heure approximative de l'enregistrement.",
        ],
      },
      {
        heading: "Supprimer ton compte",
        paragraphs: [
          "Dans l'application ou sur le site, connecté à ton compte, va dans Profil → Réglages → « Supprimer le compte ». Ton compte, ton historique et ta progression sont supprimés définitivement. Si tu n'arrives pas à te connecter, écris-nous depuis l'e-mail de ton compte et nous le supprimerons.",
        ],
      },
      {
        heading: "Confidentialité",
        paragraphs: [
          "Notre Politique de confidentialité (eloq-oral.com/privacy) explique quelles données nous traitons et avec qui nous les partageons. Dans l'application, tu peux retirer l'autorisation d'analyse par IA dans Profil → Réglages.",
        ],
      },
    ],
  },
  en: {
    title: "Help and support",
    updated: "Last updated: December 19, 2026",
    intro:
      "Something not working, or have a question? Write to us and we'll reply personally, usually within 48 hours.",
    sections: [
      {
        heading: "Contact",
        paragraphs: [
          "Email: paulmunozdaudin@gmail.com",
          "Tell us what you were trying to do, what happened, and on which device (iPhone, Android, computer, browser). A screenshot helps if you have one.",
        ],
      },
      {
        heading: "The microphone doesn't work",
        paragraphs: [
          "On iPhone: open Settings → Eloq and turn on Microphone. For the \"Look at me\" challenge and \"Voice + camera\" mode, turn on Camera too.",
          "On Android: open Settings → Apps → Eloq → Permissions and allow Microphone (and Camera for \"Look at me\" and \"Voice + camera\").",
          "On a computer: click the padlock next to the site address and allow the microphone, then reload the page.",
        ],
      },
      {
        heading: "My recording isn't analyzed",
        paragraphs: [
          "Check that you're connected to the internet and that you spoke for at least a few seconds. If it keeps happening, write to us with the approximate time of the recording.",
        ],
      },
      {
        heading: "Delete your account",
        paragraphs: [
          "In the app or on the website, signed in, go to Profile → Settings → \"Delete account\". Your account, history and progress are deleted for good. If you can't sign in, write to us from your account's email address and we'll delete it for you.",
        ],
      },
      {
        heading: "Privacy",
        paragraphs: [
          "Our Privacy Policy (eloq-oral.com/privacy) explains what data we process and who we share it with. In the app you can withdraw the AI analysis permission in Profile → Settings.",
        ],
      },
    ],
  },
};
