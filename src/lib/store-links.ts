/**
 * Short share links (eloq-oral.com/app, eloq-oral.com/ig) that send each
 * visitor to the right store. Android → Google Play, tagged with where the
 * click came from (shows up in Play Console → Acquisition). iPhone → the App
 * Store once APP_STORE_URL is filled in; until then, the website.
 */
import { NextResponse, type NextRequest } from "next/server";

export const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.eloqoral.app";

/** Paste the App Store link here once the iPhone app is live. */
export const APP_STORE_URL = "";

export function storeRedirect(request: NextRequest, defaultSource: string) {
  const ua = request.headers.get("user-agent") ?? "";
  const source =
    (request.nextUrl.searchParams.get("s") ?? defaultSource)
      .replace(/[^a-z0-9_-]/gi, "")
      .slice(0, 40) || defaultSource;

  const isIos = /iPhone|iPad|iPod/i.test(ua);
  let target: string;
  if (isIos) {
    target = APP_STORE_URL || new URL("/", request.url).toString();
  } else {
    const referrer = `utm_source=${source}&utm_medium=social&utm_campaign=enlace_corto`;
    target = `${PLAY_STORE_URL}&referrer=${encodeURIComponent(referrer)}`;
  }

  const response = NextResponse.redirect(target, 302);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
