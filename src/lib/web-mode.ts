import { isNativeApp } from "@/lib/native";

/**
 * The public website (eloq-oral.com in a normal browser) is informative
 * only: no practising, no account, no payments. Eloq is used in the iPhone
 * and Android apps, which load this same site — inside them everything
 * works. Vercel preview links and localhost keep the full app, so changes
 * can still be tested in a browser.
 */
const INFORMATIVE_HOSTS = ["eloq-oral.com", "www.eloq-oral.com"];

export function isInformativeWeb(): boolean {
  if (typeof window === "undefined" || isNativeApp()) return false;
  return INFORMATIVE_HOSTS.includes(window.location.hostname);
}
