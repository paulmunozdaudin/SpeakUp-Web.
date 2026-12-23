/**
 * Short share links (eloq-oral.com/app, eloq-oral.com/ig) that send each
 * visitor to the right store: iPhone/iPad → App Store, Android → Google Play
 * (tagged with where the click came from, shown in Play Console →
 * Acquisition). A computer gets the home page, which has both buttons.
 */
import { NextResponse, type NextRequest } from "next/server";

import { APP_STORE_URL, playStoreUrl } from "./store-links-public";

export function storeRedirect(request: NextRequest, defaultSource: string) {
  const ua = request.headers.get("user-agent") ?? "";
  const source =
    (request.nextUrl.searchParams.get("s") ?? defaultSource)
      .replace(/[^a-z0-9_-]/gi, "")
      .slice(0, 40) || defaultSource;

  const target = /iPhone|iPad|iPod/i.test(ua)
    ? APP_STORE_URL
    : /Android/i.test(ua)
      ? playStoreUrl(source)
      : new URL("/", request.url).toString();

  const response = NextResponse.redirect(target, 302);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
