"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { EloqMark } from "@/components/ui/eloq-mark";
import { useDict } from "@/lib/i18n";
import type { GuidePictures, Gesture } from "@/lib/guide-pictures";
import type { ScreenProps } from "./steps";
import { MainButton, Screen } from "./ui";

/** The pictures there are in public/guide, by gesture (lib/guide-pictures). */
export const GuideContext = createContext<GuidePictures>({});

/** Whoever talks to them: the character with that gesture or, until there is
 *  a picture of it, the mark of Eloq. */
export function GuideFigure({ gesture }: { gesture: Gesture }) {
  const picture = useContext(GuideContext)[gesture];
  // eslint-disable-next-line @next/next/no-img-element
  if (picture) return <img src={picture} alt="" className="h-[clamp(9rem,30dvh,16rem)] w-auto object-contain" />;
  return <EloqMark size={150} />;
}

/** Small: what Eloq answers to the choice just made, under the answers. It
 *  changes with them. */
export function GuideReply({ children }: { children?: ReactNode }) {
  const still = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const said = children ? String(children) : "";
  // On small phones a new answer can fall below what is on screen.
  const before = useRef(said);
  useEffect(() => {
    if (said === before.current) return;
    before.current = said;
    if (said) box.current?.scrollIntoView({ block: "end", behavior: still ? "auto" : "smooth" });
  }, [said, still]);
  return (
    <div aria-live="polite" ref={box} className="-mb-6 pb-6">
      {said && (
        <motion.div
          key={said}
          className="flex items-center gap-2.5 pt-4"
          initial={still ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
        >
          <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface">
            <EloqMark size={28} />
          </span>
          <p className="min-w-0 flex-1 text-pretty rounded-2xl bg-accent-soft px-3.5 py-2.5 text-[15px] font-medium leading-snug">{said}</p>
        </motion.div>
      )}
    </div>
  );
}

const LETTER_MS = 22;
const LONGEST_MS = 1500;

/** How much of a text is written, letter by letter. */
function useWriting(text: string): { written: number; finish: () => void } {
  const still = useReducedMotion();
  const [written, setWritten] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (still) return;
    const start = performance.now();
    const all = Math.min(LONGEST_MS, text.length * LETTER_MS);
    timer.current = window.setInterval(() => {
      const part = Math.min(1, (performance.now() - start) / all);
      setWritten(Math.ceil(part * text.length));
      if (part === 1) window.clearInterval(timer.current);
    }, 33);
    return () => window.clearInterval(timer.current);
  }, [text, still]);
  function finish() {
    window.clearInterval(timer.current);
    setWritten(text.length);
  }
  return { written: still ? text.length : written, finish };
}

/** Large: a screen in which the guide says something, in a speech bubble over
 *  its figure. The button waits for the last letter; a tap completes them. */
export function GuideScreen({
  title,
  text,
  gesture,
  button,
  next,
}: {
  title: string;
  text: string;
  gesture: Gesture;
  button?: string;
  next: ScreenProps["next"];
}) {
  const o = useDict().onboarding;
  const { written, finish } = useWriting(text);
  return (
    <div className="flex min-h-0 flex-1 flex-col" onClick={finish}>
      <Screen
        title={title}
        footer={
          <MainButton disabled={written < text.length} onClick={() => next()}>
            {button ?? o.continue}
          </MainButton>
        }
      >
        <div className="flex flex-1 flex-col pt-5">
          <div className="relative rounded-3xl border border-border bg-surface px-5 py-4 shadow-[0_10px_30px_-18px] shadow-accent/40">
            <p className="sr-only">{text}</p>
            {/* The rest is there too, unseen: nothing moves while it writes. */}
            <p aria-hidden className="text-pretty text-[19px] font-medium leading-snug">
              {text.slice(0, written)}
              <span className="opacity-0">{text.slice(written)}</span>
            </p>
            <span aria-hidden className="absolute -bottom-[9px] left-14 h-4 w-4 rotate-45 rounded-[3px] border-b border-r border-border bg-surface" />
          </div>
          <div className="flex flex-1 items-start pl-1 pt-6">
            <GuideFigure gesture={gesture} />
          </div>
        </div>
      </Screen>
    </div>
  );
}
