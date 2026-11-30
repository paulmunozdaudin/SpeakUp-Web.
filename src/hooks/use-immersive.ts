"use client";

import { useEffect } from "react";

/**
 * Hides the app's tab bar while a focused screen is up (recording, a
 * result), so nothing competes with it. Counted, so two screens asking at
 * once don't undo each other. Does nothing on the website (the class only
 * has a rule under html.native-app).
 */
export function useImmersive(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    root.dataset.immersive = String(Number(root.dataset.immersive ?? 0) + 1);
    root.classList.add("app-immersive");
    return () => {
      const left = Number(root.dataset.immersive ?? 1) - 1;
      root.dataset.immersive = String(left);
      if (left <= 0) root.classList.remove("app-immersive");
    };
  }, [active]);
}
