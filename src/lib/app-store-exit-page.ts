/**
 * The page an iPhone sees when the link was opened inside Instagram, TikTok…
 * (see in-app-browser.ts): it tries to jump to Safari on its own, and has a
 * button and the manual way in case it doesn't. The jump is a <meta refresh>
 * because Instagram ignores it when a script does it. No scripts at all.
 */
const TEXTS = {
  es: {
    title: "Descarga Eloq",
    hint: "Si te pregunta si quieres salir, acepta.",
    button: "Abrir en la App Store",
    manual: "¿No se abre? Toca los tres puntos (⋯) y elige «Abrir en navegador externo».",
  },
  en: {
    title: "Download Eloq",
    hint: "If it asks whether you want to leave, accept.",
    button: "Open in the App Store",
    manual: "Not opening? Tap the three dots (⋯) and choose “Open in external browser”.",
  },
  fr: {
    title: "Télécharge Eloq",
    hint: "Si on te demande si tu veux quitter, accepte.",
    button: "Ouvrir dans l’App Store",
    manual: "Ça ne s’ouvre pas ? Touche les trois points (⋯) et choisis « Ouvrir dans un navigateur externe ».",
  },
};

export function appStoreExitPage(exit: string, auto: boolean, acceptLanguage: string | null) {
  const asked = (acceptLanguage ?? "").slice(0, 2).toLowerCase();
  const lang = asked === "en" || asked === "fr" ? asked : "es";
  const t = TEXTS[lang];
  const href = exit.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${t.title}</title>
${auto ? `<meta http-equiv="refresh" content="0;url=${href}">` : ""}
<style>
body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:32px;box-sizing:border-box;background:#fff;color:#18181b;font:17px/1.45 -apple-system,system-ui,sans-serif;text-align:center}
img{width:88px;height:88px;border-radius:20px}
h1{margin:0;font-size:28px}
p{margin:0;max-width:320px;color:#52525b}
a{display:block;width:100%;max-width:320px;box-sizing:border-box;padding:17px 20px;border-radius:16px;background:#4f46e5;color:#fff;font-weight:600;text-decoration:none}
</style>
</head>
<body>
<img src="/icons/icon-192.png" alt="">
<h1>${t.title}</h1>
<a href="${href}">${t.button}</a>
<p>${t.hint}</p>
<p>${t.manual}</p>
</body>
</html>`;
}
