"use client";

import { useSyncExternalStore } from "react";
import { stuckInApp } from "@/lib/in-app-browser";
import { appStoreUrl, channelFrom } from "@/lib/store-links-public";

const subscribe = () => () => {};

/** The channel this visit came from (?s=tiktok, see lib/store-links), to tag
 *  the download buttons with it; "web" for anyone who came on their own. */
export function useChannel(): string {
  return useSyncExternalStore(
    subscribe,
    () => channelFrom(new URLSearchParams(window.location.search)) ?? "web",
    () => "web",
  );
}

/** Where the App Store button goes: straight to the store or, from inside
 *  Instagram or TikTok on an iPhone, to the page that gets out of there. */
export function useAppStoreHref(): string {
  const channel = useChannel();
  const stuck = useSyncExternalStore(
    subscribe,
    () => stuckInApp(navigator.userAgent) !== undefined,
    () => false,
  );
  return stuck ? `/app?s=${channel}` : appStoreUrl(channel);
}
