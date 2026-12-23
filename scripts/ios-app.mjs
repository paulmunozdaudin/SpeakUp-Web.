/**
 * Gets the iPhone app ready for Xcode, on a Mac:
 *
 *   npm run ios:prueba   the test app ("Eloq PRUEBA", 1.0.9): loads a Vercel
 *                        preview. TestFlight internal testers only.
 *   npm run ios:tienda   the app for Apple ("Eloq", 1.1): loads eloq-oral.com.
 *
 * The preview needs a Vercel shareable link. It is asked for here and goes
 * only into ios/App/App/capacitor.config.json, which git ignores: the
 * repository is public. Revoking the link in Vercel closes it.
 */
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const mode = process.argv[2];

function stop(message) {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

function run(command, args, env = process.env) {
  const { status } = spawnSync(command, args, { cwd: root, env, stdio: "inherit" });
  if (status !== 0) stop(`Ha fallado: ${command} ${args.join(" ")}`);
}

async function askForLink() {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await terminal.question("Pega el enlace compartido de Vercel y pulsa Intro:\n> ");
  terminal.close();
  return answer.trim();
}

function readLink(text) {
  let url;
  try {
    url = new URL(text);
  } catch {
    stop("Eso no es un enlace.");
  }
  if (url.protocol !== "https:" || !url.hostname.endsWith(".vercel.app")) stop("El enlace tiene que empezar por https:// y ser de vercel.app.");
  if (!url.hostname.includes("-git-")) stop("Es el enlace de un solo despliegue. Hace falta el de la rama (lleva «-git-» en la dirección), que siempre enseña lo último.");
  if (!url.searchParams.get("_vercel_share")) stop("Al enlace le falta «_vercel_share=…»: sin eso, el iPhone verá la pantalla de acceso de Vercel.");
  // Only what opens the door: the app always starts on its first screen.
  return `https://${url.hostname}/?_vercel_share=${encodeURIComponent(url.searchParams.get("_vercel_share"))}`;
}

/** Opens the link as the iPhone will: Vercel answers with a cookie and sends
 *  on to the site. Without a valid link it sends to its own sign-in page. */
async function checkLink(link) {
  const { origin } = new URL(link);
  const cookies = new Map();
  let status = 0;
  try {
    let next = link;
    for (let hop = 0; hop < 6 && next; hop++) {
      const page = await fetch(next, { redirect: "manual", headers: { cookie: cookieHeader(cookies) } });
      for (const value of page.headers.getSetCookie()) {
        const pair = value.split(";")[0];
        cookies.set(pair.slice(0, pair.indexOf("=")), pair);
      }
      const location = page.headers.get("location");
      next = location ? new URL(location, next).href : null;
      if (next && new URL(next).origin !== origin) stop(EXPIRED);
    }
    // Only the 1.1 server has this address: also proves it is the right branch.
    const answer = await fetch(`${origin}/api/purchases/verify`, {
      method: "POST",
      redirect: "manual",
      headers: { cookie: cookieHeader(cookies), "Content-Type": "application/json" },
      body: "{}",
    });
    status = answer.status;
  } catch {
    stop("No se puede abrir el enlace. ¿Hay internet?");
  }
  if (status === 404) stop("El enlace abre una web que no tiene la 1.1. Pide a Paul el de la rama de la PR 8.");
  if (status !== 200) stop(`${EXPIRED} (respuesta ${status})`);
}

const EXPIRED = "El enlace no deja entrar en la web de prueba. Puede que lo hayan revocado: pide otro a Paul.";
const cookieHeader = (cookies) => [...cookies.values()].join("; ");

if (mode !== "prueba" && mode !== "tienda") stop("Usa npm run ios:prueba o npm run ios:tienda.");

const env = { ...process.env };
delete env.ELOQ_TEST_URL;
if (mode === "prueba") {
  const link = readLink(await askForLink());
  await checkLink(link);
  env.ELOQ_TEST_URL = link;
  console.log(`\n✓ El enlace funciona: ${new URL(link).hostname}\n`);
}
run("npx", ["cap", "sync", "ios"], env);

console.log(
  mode === "prueba"
    ? "\n✓ Lista la app de PRUEBA. En Xcode, arriba, elige el esquema «Eloq PRUEBA».\n"
    : "\n✓ Lista la app para APPLE (carga eloq-oral.com). En Xcode, arriba, elige el esquema «App».\n",
);
if (process.platform === "darwin") run("npx", ["cap", "open", "ios"]);
