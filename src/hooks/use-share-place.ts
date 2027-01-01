"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** Next to the title, next to "Challenge · 0:48" or, when its name fits in
 *  neither, next to the title with the icon alone. */
export type SharePlace = "title" | "time" | "icon";

/** Between them, as in the stylesheet. */
const GAP = 12;

/**
 * Where "Share" fits. `ref` goes on what holds the title, the time and the
 * button, each marked with data-measure: they are measured in one line, with
 * the button's name showing, before anything is painted.
 */
export function useSharePlace() {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<SharePlace>("title");

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const measure = () => {
      root.dataset.measuring = "";
      const width = (name: string) => root.querySelector(`[data-measure="${name}"]`)?.getBoundingClientRect().width ?? 0;
      const room = root.clientWidth - width("share") - GAP;
      const next = width("title") <= room ? "title" : width("time") <= room ? "time" : "icon";
      delete root.dataset.measuring;
      setPlace(next);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    // Another width, a larger text or the font arriving late; the title and
    // the time also change with the language and the points.
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    root.querySelectorAll('[data-measure="title"], [data-measure="time"]').forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return { ref, place };
}
