/**
 * Short share links, one per channel (eloq-oral.com/ig, /tiktok, /youtube,
 * /linkedin, /meta), that send each visitor to the right store: iPhone/iPad
 * → App Store, Android → Google Play, both tagged with the channel. A
 * computer gets the home page, whose two buttons keep the tag. For anything
 * else (a creator, a poster): eloq-oral.com/app?s=name.
 */
import { NextResponse, type NextRequest } from "next/server";

import { appStoreUrl, channelFrom, playStoreUrl } from "./store-links-public";

export function storeRedirect(request: NextRequest, defaultChannel: string) {
  const ua = request.headers.get("user-agent") ?? "";
  const channel = channelFrom(request.nextUrl.searchParams) ?? defaultChannel;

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
