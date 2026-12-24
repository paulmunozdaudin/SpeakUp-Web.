/**
 * Short share links, one per channel (eloq-oral.com/ig, /tiktok, /youtube,
 * /linkedin, /meta), that send each visitor to the right store: iPhone/iPad
 * → App Store, Android → Google Play, both tagged with the channel. A
 * computer gets the home page, whose two buttons keep the tag. An iPhone
 * inside Instagram or TikTok can't open the App Store from there, so it gets
 * a page that takes it to Safari (app-store-exit-page.ts). For anything
 * else (a creator, a poster): eloq-oral.com/app?s=name.
 */
import { NextResponse, type NextRequest } from "next/server";

import { appStoreExitPage } from "./app-store-exit-page";
import { stuckInApp } from "./in-app-browser";
import { appStoreUrl, channelFrom, playStoreUrl } from "./store-links-public";

export function storeRedirect(request: NextRequest, defaultChannel: string) {
  const ua = request.headers.get("user-agent") ?? "";
  const channel = channelFrom(request.nextUrl.searchParams) ?? defaultChannel;

  const app = stuckInApp(ua);
  if (app) {
    const exit = app.exit(new URL(`/app?s=${channel}`, request.url).toString());
    return new NextResponse(appStoreExitPage(exit, app.auto, request.headers.get("accept-language")), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (/iPhone|iPad|iPod/i.test(ua)) return redirect(appStoreUrl(channel));
  if (/Android/i.test(ua)) return redirect(playStoreUrl(channel));
  return homeRedirect(request, channel);
}

/** The home page for everyone, with its buttons tagged. For Google Ads,
 *  which rejects ads whose link jumps to another domain (the stores). */
export function homeRedirect(request: NextRequest, channel: string) {
  return redirect(new URL(`/?s=${channel}`, request.url).toString());
}

function redirect(target: string) {
  const response = NextResponse.redirect(target, 302);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
