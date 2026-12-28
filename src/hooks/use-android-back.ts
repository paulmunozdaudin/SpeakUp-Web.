"use client";

import { useEffect, useRef } from "react";
import { isAndroidApp } from "@/lib/native";

/** While mounted and `active`, Android's "back" button (or gesture) does this
 *  instead of going back in the history. */
export function useAndroidBack(onBack: () => void, active = true): void {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useEffect(() => {
    if (!active || !isAndroidApp()) return;
    let gone = false;
    let remove: (() => void) | undefined;
    void import("@capacitor/app")
      .then(({ App }) => App.addListener("backButton", () => latest.current()))
      .then((handle) => {
        if (gone) void handle.remove();
        else remove = () => void handle.remove();
      })
      .catch(() => {});
    return () => {
      gone = true;
      remove?.();
    };
  }, [active]);
}
