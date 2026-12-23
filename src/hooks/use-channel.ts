"use client";

import { useSyncExternalStore } from "react";
import { channelFrom } from "@/lib/store-links-public";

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
