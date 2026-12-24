"use client";

import { motion, useReducedMotion, type TargetAndTransition } from "framer-motion";
import { useDict } from "@/lib/i18n";
import type { Brake } from "@/lib/onboarding";

/** Letter by letter. */
function Letters({ text, move }: { text: string; move: (i: number, all: number) => TargetAndTransition | undefined }) {
  const letters = [...text];
  return letters.map((letter, i) => (
    <motion.span key={i} className="inline-block whitespace-pre" animate={move(i, letters.length)}>
      {letter}
    </motion.span>
  ));
}

function Playing({ brake, text }: { brake: Brake; text: string }) {
  const filler = useDict().onboarding.brakes.filler;
  const [first, ...rest] = text.split(" ");

  switch (brake) {
    case "nerves":
      return (
        <Letters
          text={text}
          move={(i) => ({
            x: [0, -1.5, 1.5, -1.5, 1.5, 0],
            y: i % 2 ? [0, 1.5, -1.5, 1, -1, 0] : [0, -1.5, 1.5, -1, 1, 0],
            transition: { duration: 0.55 },
          })}
        />
      );
    case "fillers":
      // The rest of the title makes room for the filler, and closes up again.
      return (
        <>
          <span className="relative inline-block">
            {first}
            <motion.span
              className="absolute left-full top-0 ml-[0.3em] text-accent dark:text-[#a5b4fc]"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 1, 0], y: [5, 0, 0, -5] }}
              transition={{ duration: 0.66, times: [0, 0.25, 0.7, 1] }}
            >
              {filler}
            </motion.span>
          </span>{" "}
          <motion.span
            className="inline-block"
            animate={{ x: ["0em", "1.7em", "1.7em", "0em"] }}
            transition={{ duration: 0.66, times: [0, 0.22, 0.72, 1] }}
          >
            {rest.join(" ")}
          </motion.span>
        </>
      );
    case "start":
      return (
        <motion.span
          className="inline-block"
          animate={{ opacity: [0, 0, 1], x: [10, 10, 0] }}
          transition={{ duration: 0.65, times: [0, 0.6, 1] }}
        >
          {text}
        </motion.span>
      );
    case "thread":
      return (
        <Letters
          text={text}
          move={(i, all) => {
            // The end goes first and comes back last.
            const gone = ((all - i) / all) * 0.4;
            return i < all / 3
              ? undefined
              : { opacity: [1, 1, 0, 0, 1], transition: { duration: 0.65, times: [0, gone, gone + 0.05, 1 - gone, 1] } };
          }}
        />
      );
    case "words":
      // Two copies, one always blurred: only their opacity changes.
      return (
        <span className="relative inline-block">
          <motion.span className="inline-block" animate={{ opacity: [0, 0, 1] }} transition={{ duration: 0.65, times: [0, 0.35, 1] }}>
            {text}
          </motion.span>
          <motion.span
            className="absolute inset-0 blur-[4px]"
            initial={{ opacity: 1 }}
            animate={{ opacity: [1, 1, 0] }}
            transition={{ duration: 0.65, times: [0, 0.35, 1] }}
          >
            {text}
          </motion.span>
        </span>
      );
    case "ending":
      return (
        <>
          {text}
          {[0, 1, 2].map((i) => (
            <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.08, delay: 0.12 + i * 0.2 }}>
              .
            </motion.span>
          ))}
        </>
      );
    case "speech":
      return (
        <Letters
          text={text}
          move={(i, all) =>
            i === 2 || i === all - 3
              ? { opacity: [1, 0, 0, 1], y: [0, 7, 7, 0], transition: { duration: 0.65, times: [0, 0.25, 0.65, 1] } }
              : undefined
          }
        />
      );
  }
}

/** The name of a brake, which does what it says the first time it is
 *  marked. Always readable at the end. */
export function BrakeTitle({ brake, text, playing }: { brake: Brake; text: string; playing: boolean }) {
  const still = useReducedMotion();
  if (!playing || still) return text;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        <Playing brake={brake} text={text} />
      </span>
    </>
  );
}
