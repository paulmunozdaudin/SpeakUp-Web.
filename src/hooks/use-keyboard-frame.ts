"use client";

import { useEffect, useState } from "react";

/** The part of the screen the keyboard leaves free, while it is open. On the
 *  iPhone the page keeps its height and the keyboard just covers it; where
 *  the page itself shrinks (Android) there is nothing to correct. */
export function useKeyboardFrame(): { top: number; height: number } | null {
  const [frame, setFrame] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const measure = () => {
      const covered = document.documentElement.clientHeight - viewport.height > 80;
      setFrame(covered ? { top: viewport.offsetTop, height: viewport.height } : null);
    };
    measure();
    viewport.addEventListener("resize", measure);
    viewport.addEventListener("scroll", measure);
    return () => {
      viewport.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", measure);
    };
  }, []);

  return frame;
}
