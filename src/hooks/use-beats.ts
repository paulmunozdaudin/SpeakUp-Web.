"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

export interface Beats {
  /** How many of the times have come: 0 at first. */
  beat: number;
  /** Everything is to be shown in its place at once: they tapped, or their
   *  phone asks for less motion. */
  done: boolean;
  finish: () => void;
}

/**
 * What happens on a screen that plays by itself, at which time (in ms,
 * keep the list outside the component). It starts again when `scene`
 * changes. `onBeat` is told each one that comes by itself.
 */
export function useBeats(scene: string, times: readonly number[], onBeat?: (beat: number) => void): Beats {
  const still = useReducedMotion() ?? false;
  const [state, setState] = useState({ scene, beat: 0, done: false });
  const timers = useRef<number[]>([]);
  const tell = useEffectEvent((beat: number) => onBeat?.(beat));

  useEffect(() => {
    if (still) return;
    timers.current = times.map((time, i) =>
      window.setTimeout(() => {
        setState({ scene, beat: i + 1, done: false });
        tell(i + 1);
      }, time),
    );
    return () => timers.current.forEach((timer) => window.clearTimeout(timer));
  }, [scene, times, still]);

  const finish = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    setState({ scene, beat: times.length, done: true });
  }, [scene, times]);

  if (still) return { beat: times.length, done: true, finish };
  const current = state.scene === scene;
  return { beat: current ? state.beat : 0, done: current && state.done, finish };
}
