import type { LegalContent } from "./types";

/**
 * Privacy policy content. This is not legal advice — have it reviewed by a
 * lawyer before relying on it in production, especially given the
 * voice-data processing involved.
 */
export const privacyContent: LegalContent = {
  es: {
    title: "Política de Privacidad",
    updated: "Última actualización: 1 de enero de 2027",
    intro:
      "Esta política explica qué datos recoge Eloq AI, para qué los usa, con quién los comparte y qué derechos tienes sobre ellos. La hemos escrito intentando reflejar exactamente cómo funciona el producto hoy — sin florituras legales innecesarias.",
    sections: [
      {
        heading: "1. Quién es el responsable de tus datos",
        paragraphs: [
          "Paul Daudin Muñoz es el responsable del tratamiento de tus datos en Eloq AI.",
          "Para cualquier duda sobre esta política o tus datos, puedes escribir a paulmunozdaudin@gmail.com.",
        ],
      },
      {
        heading: "2. Qué datos recogemos",
        paragraphs: [
          "Datos de cuenta (solo si te registras): nombre, email y contraseña. La contraseña nunca la vemos en texto plano — la gestiona Firebase Authentication (Google), nuestro proveedor de cuentas, de forma cifrada.",
          "Respuestas del formulario inicial: tu nombre (si quieres decirlo), dónde nos has conocido, qué te frena al hablar, dónde quieres que se note, cómo hablas hoy (y el resumen que sacamos de ello), qué ritmo quieres llevar y a qué hora prefieres el aviso (en versiones anteriores, también cómo te sientes al hablar). Se guardan en tu dispositivo y, si creas una cuenta, también en tu perfil. Las usamos para llamarte por tu nombre, recomendarte prácticas y programar los avisos. También te preguntamos la edad y cómo te identificas, y puedes no decirlo: esas dos respuestas no se guardan en tu perfil y se borran de tu dispositivo al acabar el formulario. Si lo dejas a medias, todas las respuestas se quedan en tu dispositivo para que sigas donde estabas; pasados 7 días, se borran la próxima vez que abras la app.",
          "Contenido de tus prácticas: el título y tema que escribes, el modo elegido, la duración, la transcripción de texto de lo que dices, y el informe que genera la IA (puntuaciones, resumen, recomendaciones). No almacenamos el audio de tu voz en nuestros servidores: se procesa para convertirlo en texto y se descarta. En las apps de iPhone y Android, el audio de algunos retos se queda además en tu dispositivo para que puedas escucharte: el de los 20 últimos y el primero de cada tipo. La copia de seguridad de tu móvil puede incluirlo. Se borra de ese dispositivo si eliminas la práctica, tu cuenta o la app desde él, y el sistema puede borrarlo si falta espacio.",
          "Cámara (solo si eliges el modo «Voz + cámara»): nunca se activa por defecto y nunca se sube ni se guarda el vídeo. Se extraen unos pocos fotogramas fijos en tu propio navegador y se envían a OpenAI para analizar tu mirada, postura, gestos y presencia. Nosotros no guardamos esos fotogramas ni forman parte de tu historial. OpenAI puede conservarlos hasta 30 días para detectar abusos, o más si la ley le obliga, y no los usa para entrenar sus modelos.",
          "Cámara en el reto «Mírame»: se usa solo dentro de tu dispositivo para saber hacia dónde miras. La imagen se procesa en el propio móvil o navegador y nunca se graba, se sube ni se envía a nadie, tampoco a nosotros; solo se guarda el porcentaje de tiempo que has mirado al personaje, como parte del resultado del reto.",
          "Si practicas sin haber iniciado sesión, tu historial se guarda únicamente en el almacenamiento local de tu propio navegador. No llega a nuestros servidores de forma permanente.",
          "Opiniones (solo si las das): tu voto y lo que escribas, con la fecha, el idioma y el tipo de práctica, sin tu nombre ni tu email. No escribas datos personales.",
          "Datos de compra (solo si contratas Eloq Premium): el plan que tienes, si la suscripción está activa, su fecha de fin y el número de la compra. Si aceptas Google Analytics, Google también recibe qué plan se compró y su precio. El pago se hace en las apps de iPhone y Android y lo gestionan Apple (App Store) o Google (Google Play). Nosotros nunca vemos ni almacenamos tus datos de pago (número de tarjeta, etc.).",
          "Datos técnicos básicos: dirección IP y registros de acceso estándar generados por nuestro proveedor de alojamiento (Vercel) al servir la web, con fines de seguridad y disponibilidad.",
          "Avisos de error: si algo falla, recibimos qué ha fallado, en qué pantalla y el tipo de móvil o navegador. No incluyen lo que dices.",
          "Zona aproximada: Google Analytics (solo si lo aceptas) y Vercel deducen tu zona aproximada, como el país, a partir de tu conexión. No usamos el GPS.",
          "Estadísticas de uso: usamos Vercel Web Analytics para contar de forma agregada qué pantallas se visitan. No usa cookies, no te identifica y no sigue tu actividad en otras apps o webs.",
          "Medición con Google Analytics en las apps (solo si lo aceptas cuando te lo preguntamos al abrir la app): contamos qué pantallas ves y cuánto tiempo, los pasos del formulario inicial, si das permiso al micrófono, a la cámara y a los avisos, los pasos de la pantalla de planes y de compra, el inicio de sesión, las prácticas que empiezas, terminas o dejas (tipo, duración y nota por tramos), tu nivel, tu racha, si compartes, si abres la app desde un recordatorio y los pulgares o estrellas que das, nunca lo que escribes. También cuánto tardas en cada paso del formulario inicial y lo que respondes en él, menos tu nombre, que nunca se envía: dónde nos has conocido, qué te frena, dónde quieres que se note, cómo hablas hoy (y el resumen que sacamos de ello), tu ritmo y la hora del aviso, tu franja de edad y cómo te identificas (nunca si marcas «Menos de 18» o «Prefiero no decirlo»), tu plan y si entras con Apple, Google o correo. En Android, además, desde qué enlace o campaña llegaste a Google Play.",
          "Google recibe esos datos con un identificador aleatorio de tu navegador o de la instalación de la app y datos técnicos del dispositivo; nunca tu nombre, tu email, tu número de cuenta, tu voz ni lo que dices. En las apps no los usamos para anuncios. En la web, solo si aceptas el aviso, contamos las visitas y qué anuncios de Google traen gente, sin mostrarte anuncios personalizados. La base legal es tu consentimiento y puedes retirarlo cuando quieras en Perfil → Ajustes → «Estadísticas de uso» o arriba de la página de Privacidad, en la app.",
        ],
      },
      {
        heading: "3. Cómo se transcribe tu voz",
        paragraphs: [
          "Mientras hablas, el navegador puede mostrarte una transcripción en vivo (la API de reconocimiento de voz de Chrome/Edge). Dependiendo del navegador, esto puede implicar que el audio se envíe al servicio de reconocimiento de voz del fabricante del navegador (por ejemplo, Google en el caso de Chrome) para convertirlo en texto. Ese procesamiento se rige por la política de privacidad de dicho fabricante, no por la nuestra.",
          "Además, al terminar de grabar, el audio se envía a nuestros servidores y de ahí a OpenAI para transcribirlo con precisión. En las apps de iPhone y Android y en los navegadores sin reconocimiento de voz propio es la única vía. No almacenamos el audio en nuestros servidores: se descarta en cuanto se obtiene el texto.",
        ],
      },
      {
        heading: "4. Con quién compartimos datos",
        paragraphs: [
          "Google Firebase (base de datos y cuentas): si tienes cuenta, almacena tu perfil, el historial de tus prácticas y el estado de tu suscripción. La base de datos está en la Unión Europea. Los datos de acceso a tu cuenta (email, nombre y contraseña cifrada) los trata Google en Estados Unidos.",
          "Las opiniones que nos das se guardan en Google Firebase, en la Unión Europea, tengas cuenta o no.",
          "Apple y Google: si contratas Eloq Premium desde la app, el pago se hace con tu cuenta de Apple o de Google Play y se rige por sus condiciones. Para saber si tu suscripción sigue activa, nuestro servidor consulta a Apple o a Google los datos de la compra (plan, fechas y estado) y los guarda en tu cuenta; no recibe tus datos de pago.",
          "OpenAI: para transcribir y analizar tus prácticas enviamos a la API de OpenAI el audio de tu grabación, el texto de la transcripción y, solo en el modo «Voz + cámara», unos pocos fotogramas fijos. OpenAI puede conservar el texto de la transcripción y los fotogramas hasta 30 días para detectar abusos, o más si la ley le obliga. Según la política de OpenAI para su API, estos datos no se usan para entrenar sus modelos. En las apps de iPhone y Android te pedimos permiso antes de la primera grabación y puedes retirarlo desde los ajustes. Si el servicio de IA no está disponible, el análisis lo realiza un motor propio sin salir de nuestra infraestructura.",
          "RevenueCat (Estados Unidos): si contratas Eloq Premium, nuestro servidor le envía el comprobante de la compra que dan Apple o Google (plan, fechas, precio y número de compra) para llevar la cuenta de las suscripciones. No le enviamos tu nombre, tu email ni tus prácticas.",
          "Vercel: nuestro proveedor de alojamiento, que procesa las peticiones técnicas necesarias para servir la web y las estadísticas de uso agregadas.",
          "No vendemos tus datos a terceros. No compartimos tu contenido con fines publicitarios.",
        ],
      },
      {
        heading: "5. Por qué tratamos tus datos",
        paragraphs: [
          "Para prestarte el servicio que has solicitado (base legal: ejecución de un contrato/relación de uso).",
          "Para mejorar el producto y corregir errores (base legal: interés legítimo).",
          "Para cumplir obligaciones legales cuando corresponda.",
        ],
      },
      {
        heading: "6. Cuánto tiempo conservamos tus datos",
        paragraphs: [
          "Los datos de tu cuenta y tus sesiones guardadas se conservan mientras la cuenta esté activa. Puedes borrar cualquier práctica individual en cualquier momento desde el historial.",
          "Puedes eliminar tu cuenta por completo, con todo tu historial, desde Perfil → Ajustes → «Eliminar cuenta» o arriba de la página de Privacidad, en la app. Si lo prefieres, escríbenos a paulmunozdaudin@gmail.com y lo hacemos por ti. Eliminar la cuenta no cancela la suscripción: cancélala también en la App Store o en Google Play.",
          "Las opiniones que nos das se guardan en Google Firebase, en la Unión Europea, mientras sirvan para mejorar la app.",
        ],
      },
      {
        heading: "7. Tus derechos",
        paragraphs: [
          "Si resides en el Espacio Económico Europeo, tienes derecho a acceder, rectificar, eliminar, limitar el tratamiento, oponerte y solicitar la portabilidad de tus datos. También puedes presentar una reclamación ante tu autoridad de protección de datos (en España, la AEPD).",
          "Para ejercer cualquiera de estos derechos, escribe a paulmunozdaudin@gmail.com.",
        ],
      },
      {
        heading: "8. Menores de edad",
        paragraphs: [
          "Eloq no está dirigida a menores de 13 años. Si tienes menos de 16 años, necesitas el consentimiento de tu madre, padre o tutor legal para crear una cuenta o contratar Eloq Premium.",
        ],
      },
      {
        heading: "9. Cookies y almacenamiento local",
        paragraphs: [
          "Usamos almacenamiento local del navegador para recordar tu idioma, tu tema (claro/oscuro) y, si practicas sin cuenta, tu historial de sesiones. Si inicias sesión, Firebase guarda ahí también lo necesario para mantener tu sesión iniciada. En la web, solo si aceptas, Google Analytics usa cookies de medición. Más detalle en la Política de Cookies.",
        ],
      },
      {
        heading: "10. Seguridad",
        paragraphs: [
          "Aplicamos medidas técnicas razonables para proteger tus datos, pero ningún sistema es 100% seguro. Si detectamos una brecha que te afecte, te lo notificaremos conforme a la normativa aplicable.",
        ],
      },
      {
        heading: "11. Cambios en esta política",
        paragraphs: [
          "Si actualizamos esta política de forma relevante, cambiaremos la fecha indicada arriba y, cuando corresponda, te avisaremos por otros medios.",
        ],
      },
    ],
  },
  fr: {
    title: "Politique de Confidentialité",
    updated: "Dernière mise à jour : 1er janvier 2027",
    intro:
      "Cette politique explique quelles données Eloq AI collecte, à quoi elles servent, avec qui elles sont partagées et quels droits tu as sur elles. Nous avons essayé de décrire exactement comment le produit fonctionne aujourd'hui, sans fioritures juridiques inutiles.",
    sections: [
      {
        heading: "1. Qui est responsable de tes données",
        paragraphs: [
          "Paul Daudin Muñoz est le responsable du traitement de tes données sur Eloq AI.",
          "Pour toute question sur cette politique ou sur tes données, tu peux écrire à paulmunozdaudin@gmail.com.",
        ],
      },
      {
        heading: "2. Quelles données nous collectons",
        paragraphs: [
          "Données de compte (seulement si tu t'inscris) : nom, email et mot de passe. Nous ne voyons jamais ton mot de passe en clair — il est géré de façon chiffrée par Firebase Authentication (Google), notre fournisseur de comptes.",
          "Réponses au questionnaire de départ : ton prénom (si tu veux le donner), où tu nous as découverts, ce qui te freine quand tu parles, où tu veux que ça se remarque, comment tu parles aujourd'hui (et le résumé que nous en tirons), le rythme que tu veux tenir et l'heure à laquelle tu préfères le rappel (dans les versions précédentes, aussi comment tu te sens quand tu parles). Elles sont conservées sur ton appareil et, si tu crées un compte, aussi dans ton profil. Nous les utilisons pour t'appeler par ton prénom, te recommander des entraînements et programmer les rappels. Nous te demandons aussi ton âge et comment tu t'identifies, et tu peux ne pas le dire : ces deux réponses ne sont pas enregistrées dans ton profil et sont effacées de ton appareil à la fin du questionnaire. Si tu t'arrêtes en route, toutes les réponses restent sur ton appareil pour que tu reprennes où tu en étais ; après 7 jours, elles sont effacées à la prochaine ouverture de l'app.",
          "Contenu de tes entraînements : le titre et le sujet que tu saisis, le mode choisi, la durée, la transcription textuelle de ce que tu dis, et le rapport généré par l'IA (notes, résumé, recommandations). Nous ne stockons pas l'audio de ta voix sur nos serveurs : il est converti en texte puis supprimé. Dans les applications iPhone et Android, l'audio de certains défis reste aussi sur ton appareil pour que tu puisses t'écouter : celui des 20 derniers et le premier de chaque type. La sauvegarde de ton téléphone peut l'inclure. Il est effacé de cet appareil si tu y supprimes l'entraînement, ton compte ou l'application, et le système peut l'effacer s'il manque de place.",
          "Caméra (seulement si tu choisis le mode « Voix + caméra ») : elle n'est jamais activée par défaut et la vidéo n'est jamais envoyée ni conservée. Quelques images fixes sont extraites directement dans ton navigateur et envoyées à OpenAI pour analyser ton regard, ta posture, tes gestes et ta présence. Nous ne conservons pas ces images et elles ne font pas partie de ton historique. OpenAI peut les conserver jusqu'à 30 jours pour détecter les abus, ou plus longtemps si la loi l'y oblige, et ne les utilise pas pour entraîner ses modèles.",
          "Caméra dans le défi « Regarde-moi » : elle sert uniquement, sur ton appareil, à savoir où tu regardes. L'image est traitée sur le téléphone ou dans le navigateur et n'est jamais enregistrée, envoyée ni transmise à qui que ce soit, y compris à nous ; seul le pourcentage de temps passé à regarder le personnage est conservé, dans le résultat du défi.",
          "Si tu t'entraînes sans être connecté, ton historique est stocké uniquement dans le stockage local de ton propre navigateur. Il n'atteint jamais nos serveurs de façon permanente.",
          "Avis (seulement si tu les donnes) : ton vote et ce que tu écris, avec la date, la langue et le type d'entraînement, sans ton nom ni ton e-mail. N'écris pas de données personnelles.",
          "Données d'achat (seulement si tu souscris à Eloq Premium) : ton offre, si ton abonnement est actif, sa date de fin et le numéro de l'achat. Si tu acceptes Google Analytics, Google reçoit aussi l'offre achetée et son prix. Le paiement se fait dans les applications iPhone et Android et il est géré par Apple (App Store) ou Google (Google Play). Nous ne voyons ni ne stockons jamais tes données de paiement (numéro de carte, etc.).",
          "Données techniques de base : adresse IP et journaux d'accès standard générés par notre hébergeur (Vercel) lors de la mise à disposition du site, à des fins de sécurité et de disponibilité.",
          "Rapports d'erreur : si quelque chose échoue, nous recevons ce qui a échoué, sur quel écran et le type de téléphone ou de navigateur. Ils ne contiennent pas ce que tu dis.",
          "Zone approximative : Google Analytics (seulement si tu l'acceptes) et Vercel déduisent ta zone approximative, comme le pays, à partir de ta connexion. Nous n'utilisons pas le GPS.",
          "Statistiques d'utilisation : nous utilisons Vercel Web Analytics pour compter, de façon agrégée, les écrans visités. Il n'utilise pas de cookies, ne t'identifie pas et ne suit pas ton activité dans d'autres applications ou sites.",
          "Mesure avec Google Analytics dans les apps (seulement si tu l'acceptes quand nous te le demandons à l'ouverture de l'app) : nous comptons les écrans que tu vois et combien de temps, les étapes du questionnaire de départ, si tu autorises le micro, la caméra et les notifications, les étapes de l'écran des offres et de l'achat, la connexion, les entraînements que tu commences, termines ou abandonnes (type, durée et note par tranches), ton niveau, ta série, si tu partages, si tu ouvres l'app depuis un rappel et les pouces ou les étoiles que tu donnes, jamais ce que tu écris. Également le temps que tu passes sur chaque étape du questionnaire de départ et ce que tu y réponds, sauf ton prénom, qui n'est jamais envoyé : où tu nous as découverts, ce qui te freine, où tu veux que ça se voie, comment tu parles aujourd'hui (et le résumé que nous en tirons), ton rythme et l'heure du rappel, ta tranche d'âge et comment tu t'identifies (jamais si tu choisis « Moins de 18 ans » ou « Je préfère ne pas le dire »), ton offre et si tu te connectes avec Apple, Google ou ton e-mail. Sur Android, aussi le lien ou la campagne qui t'a amené sur Google Play.",
          "Google reçoit ces données avec un identifiant aléatoire de ton navigateur ou de l'installation de l'app et des données techniques de l'appareil ; jamais ton nom, ton e-mail, ton numéro de compte, ta voix ni ce que tu dis. Dans les apps, nous ne les utilisons pas pour la publicité. Sur le site web, seulement si tu acceptes l'avis, nous comptons les visites et quelles publicités Google amènent des personnes, sans te montrer de publicités personnalisées. La base légale est ton consentement, que tu peux retirer quand tu veux dans Profil → Réglages → « Statistiques d'utilisation » ou en haut de la page Confidentialité, dans l'app.",
        ],
      },
      {
        heading: "3. Comment ta voix est transcrite",
        paragraphs: [
          "Pendant que tu parles, ton navigateur peut afficher une transcription en direct (l'API de reconnaissance vocale de Chrome/Edge). Selon le navigateur, cela peut signifier que ton audio est envoyé au service de reconnaissance vocale de l'éditeur du navigateur (par exemple Google pour Chrome) pour le convertir en texte. Ce traitement est régi par la politique de confidentialité de cet éditeur, pas par la nôtre.",
          "De plus, à la fin de l'enregistrement, l'audio est envoyé à nos serveurs, puis à OpenAI, pour être transcrit avec précision. Dans les applications iPhone et Android et dans les navigateurs sans reconnaissance vocale intégrée, c'est la seule voie. Nous ne conservons pas l'audio sur nos serveurs : il est supprimé dès que le texte est obtenu.",
        ],
      },
      {
        heading: "4. Avec qui nous partageons des données",
        paragraphs: [
          "Google Firebase (base de données et comptes) : si tu as un compte, il stocke ton profil, l'historique de tes entraînements et l'état de ton abonnement. La base de données se trouve dans l'Union européenne. Les données d'accès à ton compte (e-mail, nom et mot de passe chiffré) sont traitées par Google aux États-Unis.",
          "Les avis que tu nous donnes sont conservés dans Google Firebase, dans l'Union européenne, avec ou sans compte.",
          "Apple et Google : si tu souscris à Eloq Premium depuis l'application, le paiement se fait avec ton compte Apple ou Google Play et suit leurs conditions. Pour savoir si ton abonnement est actif, notre serveur demande à Apple ou à Google les données de l'achat (offre, dates et statut) et les enregistre dans ton compte ; il ne reçoit pas tes données de paiement.",
          "OpenAI : pour transcrire et analyser tes entraînements, nous envoyons à l'API d'OpenAI l'audio de ton enregistrement, le texte de la transcription et, uniquement en mode « Voix + caméra », quelques images fixes. OpenAI peut conserver le texte de la transcription et les images jusqu'à 30 jours pour détecter les abus, ou plus longtemps si la loi l'y oblige. Selon la politique d'OpenAI pour son API, ces données ne sont pas utilisées pour entraîner ses modèles. Dans les applications iPhone et Android, nous te demandons ton accord avant le premier enregistrement et tu peux le retirer dans les réglages. Si le service d'IA est indisponible, l'analyse est réalisée par un moteur propre, sans quitter notre infrastructure.",
          "RevenueCat (États-Unis) : si tu souscris à Eloq Premium, notre serveur lui envoie le justificatif d'achat fourni par Apple ou Google (offre, dates, prix et numéro d'achat) pour suivre les abonnements. Nous ne lui envoyons ni ton nom, ni ton e-mail, ni tes entraînements.",
          "Vercel : notre hébergeur, qui traite les requêtes techniques nécessaires pour servir le site et les statistiques d'utilisation agrégées.",
          "Nous ne vendons pas tes données à des tiers. Nous ne partageons pas ton contenu à des fins publicitaires.",
        ],
      },
      {
        heading: "5. Pourquoi nous traitons tes données",
        paragraphs: [
          "Pour te fournir le service que tu as demandé (base légale : exécution d'un contrat/relation d'usage).",
          "Pour améliorer le produit et corriger des bugs (base légale : intérêt légitime).",
          "Pour respecter des obligations légales le cas échéant.",
        ],
      },
      {
        heading: "6. Combien de temps nous conservons tes données",
        paragraphs: [
          "Les données de ton compte et tes sessions enregistrées sont conservées tant que ton compte est actif. Tu peux supprimer n'importe quel entraînement individuel à tout moment depuis ton historique.",
          "Tu peux supprimer ton compte entièrement, avec tout ton historique, depuis Profil → Réglages → « Supprimer le compte » ou en haut de la page Confidentialité, dans l'app. Si tu préfères, écris-nous à paulmunozdaudin@gmail.com et nous le ferons pour toi. Supprimer ton compte n'annule pas ton abonnement : annule-le aussi dans l'App Store ou sur Google Play.",
          "Les avis que tu nous donnes sont conservés dans Google Firebase, dans l'Union européenne, tant qu'ils servent à améliorer l'app.",
        ],
      },
      {
        heading: "7. Tes droits",
        paragraphs: [
          "Si tu résides dans l'Espace économique européen, tu as le droit d'accéder à tes données, de les rectifier, de les supprimer, d'en limiter le traitement, de t'y opposer et d'en demander la portabilité. Tu peux aussi déposer une réclamation auprès de ton autorité de protection des données (par exemple la CNIL en France, ou l'AEPD en Espagne, où est basé le responsable du traitement).",
          "Pour exercer l'un de ces droits, écris à paulmunozdaudin@gmail.com.",
        ],
      },
      {
        heading: "8. Mineurs",
        paragraphs: [
          "Eloq ne s'adresse pas aux enfants de moins de 13 ans. Si tu as moins de 16 ans, tu as besoin du consentement de ton parent ou représentant légal pour créer un compte ou souscrire à Eloq Premium.",
        ],
      },
      {
        heading: "9. Cookies et stockage local",
        paragraphs: [
          "Nous utilisons le stockage local du navigateur pour mémoriser ta langue, ton thème (clair/sombre) et, si tu t'entraînes sans compte, ton historique de sessions. Si tu te connectes, Firebase y garde aussi le nécessaire pour maintenir ta session. Sur le site web, seulement si tu acceptes, Google Analytics utilise des cookies de mesure. Plus de détails dans la Politique de Cookies.",
        ],
      },
      {
        heading: "10. Sécurité",
        paragraphs: [
          "Nous appliquons des mesures techniques raisonnables pour protéger tes données, mais aucun système n'est sécurisé à 100 %. Si nous détectons une violation qui te concerne, nous te la notifierons conformément à la réglementation applicable.",
        ],
      },
      {
        heading: "11. Modifications de cette politique",
        paragraphs: [
          "Si nous mettons à jour cette politique de façon significative, nous changerons la date indiquée ci-dessus et, le cas échéant, nous te préviendrons par d'autres moyens.",
        ],
      },
    ],
  },
  en: {
    title: "Privacy Policy",
    updated: "Last updated: January 1, 2027",
    intro:
      "This policy explains what data Eloq AI collects, what we use it for, who we share it with, and what rights you have over it. We've tried to describe exactly how the product works today, without unnecessary legal padding.",
    sections: [
      {
        heading: "1. Who is responsible for your data",
        paragraphs: [
          "Paul Daudin Muñoz is the data controller for Eloq AI.",
          "For any question about this policy or your data, write to paulmunozdaudin@gmail.com.",
        ],
      },
      {
        heading: "2. What data we collect",
        paragraphs: [
          "Account data (only if you sign up): name, email and password. We never see your password in plain text — it's handled encrypted by Firebase Authentication (Google), our account provider.",
          "Your answers to the first questions: your name (if you want to say it), where you heard about us, what holds you back when you speak, where you want it to show, how you speak today (and the summary we work out from it), the pace you want to keep and the time you prefer for the reminder (in earlier versions, also how you feel when you speak). They are kept on your device and, if you create an account, also in your profile. We use them to call you by your name, recommend practices to you and schedule the reminders. We also ask your age and how you identify, and you can choose not to say: those two answers are not saved in your profile and are deleted from your device when you finish the questions. If you stop halfway, all your answers stay on your device so you can carry on where you were; after 7 days, they are deleted the next time you open the app.",
          "Practice content: the title and topic you enter, the mode you choose, duration, the text transcript of what you said, and the AI-generated report (scores, summary, recommendations). We do not store your voice audio on our servers: it's processed into text and discarded. In the iPhone and Android apps, the audio of some challenges also stays on your device so you can listen to yourself: the last 20 and the first of each type. Your phone's backup may include it. It is deleted from that device if you delete the practice, your account or the app on it, and the system may clear it when space runs low.",
          "Camera (only if you choose \"Voice + camera\"): it's never turned on by default, and the video itself is never uploaded or kept. A handful of still frames are extracted right in your browser and sent to OpenAI to analyze your eye contact, posture, gestures and presence. We don't keep those frames and they're never part of your history. OpenAI may keep them for up to 30 days to detect abuse, or longer if the law requires it, and doesn't use them to train its models.",
          "Camera in the \"Look at me\" challenge: it is used only on your device, to tell where you are looking. The image is processed on the phone or in the browser and is never recorded, uploaded or sent to anyone, us included; only the share of time you looked at the character is kept, as part of the challenge result.",
          "If you practice without logging in, your history is stored only in your own browser's local storage. It never reaches our servers permanently.",
          "Feedback (only if you give it): your vote and what you write, with the date, the language and the type of practice, without your name or email. Don't write personal data.",
          "Purchase data (only if you subscribe to Eloq Premium): your plan, whether the subscription is active, its end date and the purchase number. If you accept Google Analytics, Google also receives which plan was bought and its price. Payment is made in the iPhone and Android apps and handled by Apple (App Store) or Google (Google Play). We never see or store your payment details (card number, etc.).",
          "Basic technical data: IP address and standard access logs generated by our hosting provider (Vercel) while serving the site, for security and availability purposes.",
          "Error reports: if something fails, we receive what failed, on which screen and the type of phone or browser. They don't include what you say.",
          "Approximate area: Google Analytics (only if you accept it) and Vercel work out your approximate area, such as the country, from your connection. We don't use GPS.",
          "Usage statistics: we use Vercel Web Analytics to count, in aggregate, which screens are visited. It uses no cookies, does not identify you and does not track your activity in other apps or websites.",
          "Measurement with Google Analytics in the apps (only if you accept when we ask you as you open the app): we count which screens you see and for how long, the steps of the first questions, whether you allow the microphone, the camera and notifications, the steps of the plans and purchase screen, signing in, the practices you start, finish or leave (type, and length and score in ranges), your level, your streak, whether you share, whether you open the app from a reminder and the thumbs or stars you give, never what you write. Also how long you spend on each step of the first questions and what you answer in them, except your name, which is never sent: where you heard about us, what holds you back, where you want it to show, how you speak today (and the summary we draw from it), your rhythm and reminder time, your age range and how you identify (never if you choose \"Under 18\" or \"I'd rather not say\"), your plan and whether you sign in with Apple, Google or e-mail. On Android, also which link or campaign brought you to Google Play.",
          "Google receives this with a random identifier of your browser or app install and technical device data; never your name, your email, your account number, your voice or what you say. In the apps we don't use it for ads. On the website, only if you accept the notice, we count visits and which Google ads bring people, without showing you personalized ads. The legal basis is your consent, which you can withdraw at any time in Profile → Settings → \"Usage statistics\" or at the top of the Privacy page, in the app.",
        ],
      },
      {
        heading: "3. How your voice gets transcribed",
        paragraphs: [
          "While you speak, your browser may show a live transcript (Chrome/Edge's speech recognition API). Depending on the browser, this may mean your audio is sent to that browser vendor's own speech-recognition service (for example, Google in Chrome's case) to convert it to text. That processing is governed by that vendor's own privacy policy, not ours.",
          "In addition, when you finish recording, the audio is sent to our servers and from there to OpenAI to be transcribed accurately. In the iPhone and Android apps and in browsers without their own speech recognition, this is the only path. We don't store the audio on our servers: it is discarded as soon as the text is obtained.",
        ],
      },
      {
        heading: "4. Who we share data with",
        paragraphs: [
          "Google Firebase (database and accounts): if you have an account, it stores your profile, your practice history and the state of your subscription. The database is in the European Union. Your sign-in details (email, name and encrypted password) are processed by Google in the United States.",
          "The feedback you give us is stored in Google Firebase, in the European Union, with or without an account.",
          "Apple and Google: if you subscribe to Eloq Premium in the app, you pay with your Apple or Google Play account under their terms. To know whether your subscription is active, our server asks Apple or Google for the purchase details (plan, dates and status) and saves them in your account; it does not receive your payment details.",
          "OpenAI: to transcribe and analyze your practice sessions we send the OpenAI API the audio of your recording, the transcript text and, only in \"Voice + camera\" mode, a few still frames. OpenAI may keep the transcript text and the frames for up to 30 days to detect abuse, or longer if the law requires it. Under OpenAI's API data policy, this data is not used to train their models. In the iPhone and Android apps we ask for your permission before the first recording and you can withdraw it in Settings. If the AI service is unavailable, analysis runs on our own engine without leaving our infrastructure.",
          "RevenueCat (United States): if you subscribe to Eloq Premium, our server sends it the proof of purchase given by Apple or Google (plan, dates, price and purchase number) to keep track of subscriptions. We don't send it your name, your email or your practices.",
          "Vercel: our hosting provider, which processes the technical requests needed to serve the site and the aggregate usage statistics.",
          "We do not sell your data to third parties. We do not share your content for advertising purposes.",
        ],
      },
      {
        heading: "5. Why we process your data",
        paragraphs: [
          "To provide the service you requested (legal basis: performance of a contract/usage relationship).",
          "To improve the product and fix bugs (legal basis: legitimate interest).",
          "To comply with legal obligations where applicable.",
        ],
      },
      {
        heading: "6. How long we keep your data",
        paragraphs: [
          "Your account data and saved sessions are kept while your account is active. You can delete any individual practice at any time from your history.",
          "You can delete your account entirely, with all your history, from Profile → Settings → \"Delete account\" or at the top of the Privacy page, in the app. If you prefer, email us at paulmunozdaudin@gmail.com and we'll do it for you. Deleting your account doesn't cancel the subscription: cancel it in the App Store or Google Play too.",
          "The feedback you give us is stored in Google Firebase, in the European Union, for as long as it helps improve the app.",
        ],
      },
      {
        heading: "7. Your rights",
        paragraphs: [
          "If you're in the European Economic Area, you have the right to access, rectify, erase, restrict processing of, object to, and request portability of your data. You may also lodge a complaint with your local data protection authority.",
          "To exercise any of these rights, write to paulmunozdaudin@gmail.com.",
        ],
      },
      {
        heading: "8. Minors",
        paragraphs: [
          "Eloq is not directed at children under 13. If you are under 16, you need your parent's or legal guardian's consent to create an account or subscribe to Eloq Premium.",
        ],
      },
      {
        heading: "9. Cookies and local storage",
        paragraphs: [
          "We use browser local storage to remember your language, your theme (light/dark) and, if you practice without an account, your session history. If you log in, Firebase also keeps there what it needs to keep you signed in. On the website, only if you accept, Google Analytics uses measurement cookies. More detail in the Cookie Policy.",
        ],
      },
      {
        heading: "10. Security",
        paragraphs: [
          "We apply reasonable technical measures to protect your data, but no system is 100% secure. If we detect a breach affecting you, we'll notify you as required by applicable law.",
        ],
      },
      {
        heading: "11. Changes to this policy",
        paragraphs: [
          "If we make material updates to this policy, we'll change the date above and, where appropriate, notify you through other means.",
        ],
      },
    ],
  },
};
