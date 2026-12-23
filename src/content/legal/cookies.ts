import type { LegalContent } from "./types";

/**
 * Cookie policy content. This is not legal advice — have it reviewed by a
 * lawyer before relying on it in production.
 */
export const cookiesContent: LegalContent = {
  es: {
    title: "Política de Cookies",
    updated: "Última actualización: 23 de diciembre de 2026",
    intro:
      "Esta página explica qué cookies y tecnologías similares usa Eloq AI, y por qué. La resumimos aquí de forma clara porque creemos que no deberías tener que leer la política de privacidad entera solo para saber esto.",
    sections: [
      {
        heading: "1. Qué usamos",
        paragraphs: [
          "Sesión: si inicias sesión, Firebase Authentication (Google, nuestro proveedor de cuentas) guarda en el almacenamiento de tu navegador lo necesario para mantenerte conectado. Sin eso no podríamos saber que has iniciado sesión.",
          "Almacenamiento local del navegador (no es técnicamente una cookie, pero cumple una función parecida): lo usamos para recordar tu idioma, tu tema (claro/oscuro) y, si practicas sin cuenta, tu historial de sesiones en ese navegador. Esto no sale nunca de tu dispositivo.",
          "Solo si aceptas: cookies de Google Analytics («_ga» y «_ga_…», hasta 2 años), para contar visitas y pasos dentro de Eloq y saber qué anuncios de Google traen gente. Hasta que aceptas no se carga nada, y si dices que no, tampoco.",
        ],
      },
      {
        heading: "2. Qué NO usamos",
        paragraphs: [
          "No usamos cookies para mostrarte anuncios personalizados ni para crear perfiles tuyos. No vendemos datos de navegación.",
          "Usamos Vercel Analytics para ver estadísticas agregadas y anónimas de visitas (qué páginas se visitan, desde qué país, etc.). No utiliza cookies ni identifica a usuarios individuales.",
        ],
      },
      {
        heading: "3. Por qué te preguntamos",
        paragraphs: [
          "Según la normativa europea, lo estrictamente necesario para que el servicio funcione (tu sesión y tus preferencias) no requiere permiso, solo que te lo contemos. Las cookies de medición sí: por eso te preguntamos la primera vez y no usamos ninguna hasta que aceptas. Aceptar o no no cambia nada de lo que puedes hacer en Eloq.",
        ],
      },
      {
        heading: "4. Cómo controlar o borrar esto",
        paragraphs: [
          "Puedes cambiar tu respuesta sobre Google Analytics cuando quieras en Perfil → Ajustes → «Estadísticas de uso» o arriba de la página de Privacidad, en la app.",
          "Puedes borrar las cookies y el almacenamiento local en cualquier momento desde la configuración de tu navegador (normalmente en «Privacidad» o «Datos de sitios»). Si lo haces, simplemente se cerrará tu sesión y se olvidarán tus preferencias de idioma/tema.",
        ],
      },
      {
        heading: "5. Más información",
        paragraphs: [
          "Para más detalle sobre qué datos recogemos en general, consulta nuestra Política de Privacidad. Si tienes dudas, escribe a paulmunozdaudin@gmail.com.",
        ],
      },
    ],
  },
  fr: {
    title: "Politique de Cookies",
    updated: "Dernière mise à jour : 23 décembre 2026",
    intro:
      "Cette page explique quels cookies et technologies similaires Eloq AI utilise, et pourquoi. Nous le résumons ici clairement, car nous pensons que tu ne devrais pas avoir à lire toute la politique de confidentialité juste pour le savoir.",
    sections: [
      {
        heading: "1. Ce que nous utilisons",
        paragraphs: [
          "Session : si tu te connectes, Firebase Authentication (Google, notre fournisseur de comptes) garde dans le stockage de ton navigateur le nécessaire pour te maintenir connecté. Sans cela, nous ne pourrions pas savoir que tu es connecté.",
          "Le stockage local du navigateur (ce n'est pas techniquement un cookie, mais ça remplit une fonction similaire) : nous l'utilisons pour mémoriser ta langue, ton thème (clair/sombre) et, si tu t'entraînes sans compte, ton historique de sessions sur ce navigateur. Cela ne quitte jamais ton appareil.",
          "Seulement si tu acceptes : des cookies de Google Analytics (« _ga » et « _ga_… », jusqu'à 2 ans), pour compter les visites et les étapes dans Eloq et savoir quelles publicités Google amènent des personnes. Rien n'est chargé tant que tu n'as pas accepté, ni si tu refuses.",
        ],
      },
      {
        heading: "2. Ce que nous N'utilisons PAS",
        paragraphs: [
          "Nous n'utilisons pas de cookies pour te montrer des publicités personnalisées ni pour créer des profils. Nous ne vendons pas de données de navigation.",
          "Nous utilisons Vercel Analytics pour des statistiques de visite agrégées et anonymes (quelles pages sont visitées, depuis quel pays, etc.). Il n'utilise pas de cookies et n'identifie pas les utilisateurs individuels.",
        ],
      },
      {
        heading: "3. Pourquoi nous te posons la question",
        paragraphs: [
          "Selon la réglementation européenne, ce qui est strictement nécessaire au fonctionnement du service (ta session et tes préférences) ne demande pas de permission, seulement que nous t'en informions. Les cookies de mesure, si : c'est pourquoi nous te posons la question la première fois et n'en utilisons aucun avant ton accord. Accepter ou non ne change rien à ce que tu peux faire dans Eloq.",
        ],
      },
      {
        heading: "4. Comment contrôler ou supprimer cela",
        paragraphs: [
          "Tu peux changer ta réponse sur Google Analytics à tout moment dans Profil → Réglages → « Statistiques d'utilisation » ou en haut de la page Confidentialité, dans l'app.",
          "Tu peux supprimer les cookies et le stockage local à tout moment depuis les paramètres de ton navigateur (généralement sous « Confidentialité » ou « Données des sites »). Si tu le fais, ta session sera simplement fermée et tes préférences de langue/thème oubliées.",
        ],
      },
      {
        heading: "5. Plus d'informations",
        paragraphs: [
          "Pour plus de détails sur les données que nous collectons en général, consulte notre Politique de Confidentialité. Pour toute question, écris à paulmunozdaudin@gmail.com.",
        ],
      },
    ],
  },
  en: {
    title: "Cookie Policy",
    updated: "Last updated: December 23, 2026",
    intro:
      "This page explains which cookies and similar technologies Eloq AI uses, and why. We've kept it short and separate because you shouldn't have to read the whole privacy policy just to find this out.",
    sections: [
      {
        heading: "1. What we use",
        paragraphs: [
          "Session: if you log in, Firebase Authentication (Google, our account provider) keeps in your browser's storage what it needs to keep you signed in. Without it we couldn't tell you're logged in.",
          "Browser local storage (not technically a cookie, but a similar role): we use it to remember your language, your theme (light/dark), and, if you practice without an account, your session history on that browser. This never leaves your device.",
          "Only if you accept: Google Analytics cookies (\"_ga\" and \"_ga_…\", up to 2 years), to count visits and steps inside Eloq and learn which Google ads bring people. Nothing is loaded until you accept, or if you say no.",
        ],
      },
      {
        heading: "2. What we do NOT use",
        paragraphs: [
          "We don't use cookies to show you personalized ads or to build profiles of you. We don't sell browsing data.",
          "We use Vercel Analytics for aggregated, anonymous visit statistics (which pages get visited, from which country, etc.). It doesn't use cookies and doesn't identify individual users.",
        ],
      },
      {
        heading: "3. Why we ask you",
        paragraphs: [
          "Under EU rules, what is strictly necessary for the service to work (your session and your preferences) doesn't need permission, only that we tell you. Measurement cookies do: that's why we ask the first time and use none until you accept. Accepting or not changes nothing about what you can do in Eloq.",
        ],
      },
      {
        heading: "4. How to control or clear this",
        paragraphs: [
          "You can change your answer about Google Analytics at any time in Profile → Settings → \"Usage statistics\" or at the top of the Privacy page, in the app.",
          "You can delete cookies and local storage at any time from your browser's settings (usually under \"Privacy\" or \"Site data\"). Doing so will simply log you out and forget your language/theme preferences.",
        ],
      },
      {
        heading: "5. More information",
        paragraphs: [
          "For more detail on what data we collect overall, see our Privacy Policy. If you have questions, write to paulmunozdaudin@gmail.com.",
        ],
      },
    ],
  },
};
