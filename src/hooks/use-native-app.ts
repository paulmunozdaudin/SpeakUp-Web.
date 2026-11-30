"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** True inside the native app shell. Reads the `native-app` class the
 *  head script sets before first paint, so it agrees with the CSS; false
 *  during server render, which keeps hydration consistent. */
export function useNativeApp(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("native-app"),
    () => false,
  );
}
