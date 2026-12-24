"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { motion, useTransform, type MotionValue, type TargetAndTransition } from "framer-motion";
import { EloqMark } from "@/components/ui/eloq-mark";
import type { Beats } from "@/hooks/use-beats";
import { cn } from "@/utils/cn";
import { MainButton } from "./ui";
import "./scenes.css";

/** "{name}, we heard you." or, without a name, "We heard you."; and "Hi,
 *  {name}:" or "Hi:". */
export function withName(text: string, name: string | undefined): string {
  if (name) return text.replace("{name}", name);
  const rest = text.replace("{name}, ", "").replace(/,? \{name\}/, "");
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/* ── Texts that are spoken ───────────────────────────────────────────── */

/** When each word is said, in seconds: long words take longer, and there is
 *  a pause at each comma and full stop. */
function speech(text: string, pace: number) {
  let at = 0;
  const words = text.split(" ").map((word) => {
    const said = { word, at };
    at += (0.075 + 0.021 * word.length) * pace;
    if (/[.!?…]["”»]?$/.test(word)) at += 0.42;
    else if (/[,:;]$/.test(word)) at += 0.2;
    return said;
  });
  return { words, length: at };
}

export function speechLength(text: string, pace = 1): number {
  return speech(text, pace).length;
}

/** Said word by word from when `on` is true. Screen readers get the whole
 *  sentence, always. */
export function Spoken({
  text,
  on,
  done,
  after = 0,
  pace = 1,
}: {
  text: string;
  on: boolean;
  done: boolean;
  /** Seconds to wait once `on`. */
  after?: number;
  pace?: number;
}) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="scene-spoken" data-state={done ? "said" : on ? "speaking" : "waiting"}>
        {speech(text, pace).words.map(({ word, at }, i) => (
          <span key={i}>
            {i > 0 && " "}
            <span className="scene-word" style={{ "--at": `${(after + at).toFixed(2)}s` } as React.CSSProperties}>
              {word}
            </span>
          </span>
        ))}
      </span>
    </>
  );
}

export function SceneTitle({ className, children }: { className?: string; children: ReactNode }) {
  // Like the questions: a new screen is read out from its title.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <h1
      ref={heading}
      tabIndex={-1}
      className={cn("text-balance text-[29px] font-bold tracking-tight outline-none!", className, "leading-[1.12]")}
    >
      {children}
    </h1>
  );
}

/** Crossed out in red: what gets lost. */
export function Struck({ children, struck }: { children: string; struck: boolean }) {
  return (
    <s className="scene-strike no-underline" data-struck={struck}>
      {children.split(" ").map((word, i, words) => (
        <span key={i} style={{ "--at": `${i * 0.07}s` } as React.CSSProperties}>
          {word}
          {i < words.length - 1 && "\u00a0"}
        </span>
      ))}
    </s>
  );
}

/** Comes in when its moment arrives. */
export function Enter({ on, className, children }: { on: boolean; className?: string; children: ReactNode }) {
  return (
    <motion.div
      className={className}
      initial={false}
      animate={on ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 14, scale: 0.97 }}
      transition={on ? { type: "spring", stiffness: 260, damping: 22 } : { duration: 0 }}
    >
      {children}
    </motion.div>
  );
}

/* ── The lectern and its light ───────────────────────────────────────── */

const DUST = [
  [38, 62, 0],
  [57, 48, 1.4],
  [46, 30, 2.9],
  [62, 70, 4.1],
  [41, 44, 5.3],
  [53, 78, 6.2],
];

export type Light = "off" | "flicker" | "out" | "on";

const BEAM: Record<Light, TargetAndTransition> = {
  off: { opacity: 0, transition: { duration: 0.2 } },
  // Two blinks, and gone. Never more than three flashes in a second.
  flicker: { opacity: [1, 0.15, 0.9, 0.1, 0.65, 0], transition: { duration: 0.7, times: [0, 0.14, 0.38, 0.55, 0.8, 1] } },
  out: { opacity: 0, transition: { duration: 0.1 } },
  on: { opacity: 1, transition: { duration: 0.55, ease: "easeOut" } },
};

/** Whatever the light falls on, while it blinks. */
export const BLINK: TargetAndTransition = {
  opacity: [1, 0.35, 0.95, 0.3, 0.7, 0],
  transition: { duration: 0.7, times: [0, 0.14, 0.38, 0.55, 0.8, 1] },
};

const LECTERN: Record<Light, TargetAndTransition> = {
  off: { opacity: 0.22, transition: { duration: 0.2 } },
  flicker: { opacity: [1, 0.3, 0.95, 0.25, 0.7, 0.1], transition: { duration: 0.7, times: [0, 0.14, 0.38, 0.55, 0.8, 1] } },
  out: { opacity: 0.1, transition: { duration: 0.1 } },
  on: { opacity: 1, transition: { duration: 0.55, ease: "easeOut" } },
};

/** The light alone, from the top of the screen down to the bottom of the
 *  box it is in. */
export function Beam({ light, slow, sweep, already, className }: { light: Light; slow?: boolean; sweep?: boolean; already?: boolean; className?: string }) {
  const { transition, ...target } = BEAM[light];
  return (
    <motion.div
      aria-hidden
      className={cn("pointer-events-none absolute inset-x-[-30%] bottom-0 -z-10 h-[calc(100%+env(safe-area-inset-top)+4rem)] origin-top", className)}
      initial={already ? false : { opacity: 0 }}
      animate={{ ...target, rotate: sweep ? [0, 11, -9, 0] : 0 }}
      transition={{ ...transition, ...(slow && { duration: 1.7 }), rotate: { duration: 1.5, ease: "easeInOut" } }}
    >
      <div className="scene-beam absolute inset-0" />
    </motion.div>
  );
}

/** The lectern of the logo under a spotlight: the picture every one of
 *  these screens is about. */
export function Lectern({
  light,
  slow,
  sweep,
  micRed = false,
  listening = false,
  already = false,
  level,
  className,
}: {
  light: Light;
  /** The light comes back little by little. */
  slow?: boolean;
  /** The light looks around before it settles. */
  sweep?: boolean;
  micRed?: boolean;
  /** What was said reaches the microphone. */
  listening?: boolean;
  /** It was lit on the screen before: it doesn't come on again. */
  already?: boolean;
  /** Half light at 0 and all of it at 1, on top of `light`. */
  level?: MotionValue<number>;
  className?: string;
}) {
  const { transition, ...target } = LECTERN[light];
  const lit = light === "on";
  return (
    <Dimmed level={level} from={0.4} className={cn("pointer-events-none relative flex h-[clamp(7rem,42dvh-8.3rem,15rem)] shrink-0 justify-center", className)}>
      <Beam light={light} slow={slow} sweep={sweep} already={already} />
      <motion.div
        className="scene-pool absolute inset-x-[4%] bottom-[-9%] -z-10 h-[30%]"
        initial={false}
        animate={lit ? { opacity: 1, scaleX: 1 } : { opacity: 0, scaleX: 0.7 }}
        transition={{ duration: slow ? 1.7 : lit ? 0.55 : 0.1 }}
      />
      {/* Only seen in the dark theme: on white it looks like dirt. */}
      {lit &&
        DUST.map(([left, top, at]) => (
          <span
            key={at}
            className="scene-dust absolute h-[3px] w-[3px] rounded-full bg-[#c7d2fe] not-dark:hidden"
            style={{ left: `${left}%`, top: `${top}%`, "--at": `${at}s` } as React.CSSProperties}
          />
        ))}
      <div className="relative aspect-square h-full">
        <motion.div
          className="h-full w-full"
          initial={already ? false : { opacity: 0.22 }}
          animate={target}
          transition={{ ...transition, ...(slow && { duration: 1.7 }) }}
        >
          <EloqMark size={0} className="h-full! w-full!" />
        </motion.div>
        {/* The head of the microphone is at 67 % and 6.5 % of the picture. */}
        <motion.div
          className="absolute left-[67%] top-[6.5%] h-0 w-0"
          initial={false}
          animate={{ opacity: micRed ? 1 : 0 }}
          transition={{ duration: micRed ? 0.06 : 0.35 }}
        >
          <span className="absolute -left-14 -top-14 h-28 w-28 rounded-full bg-[radial-gradient(closest-side,rgb(239_68_68/0.55),transparent)]" />
        </motion.div>
        <motion.svg
          viewBox="0 0 372 372"
          className="absolute inset-0 h-full w-full"
          initial={false}
          animate={{ opacity: micRed ? 1 : 0 }}
          transition={{ duration: micRed ? 0.06 : 0.35 }}
        >
          <rect x="217" y="3" width="60" height="43" rx="21" fill="#ef4444" transform="rotate(-24 247 24)" />
        </motion.svg>
        {listening &&
          [0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="absolute left-[67%] top-[6.5%] -ml-16 -mt-16 h-32 w-32 rounded-full border-2 border-accent dark:border-[#a5b4fc]"
              initial={{ opacity: 0, scale: 1.7 }}
              animate={{ opacity: [0, 0.6, 0], scale: 0.25 }}
              transition={{ duration: 1.3, delay: i * 0.38, ease: "easeIn" }}
            />
          ))}
      </div>
    </Dimmed>
  );
}

function Dimmed({ level, from, className, children }: { level?: MotionValue<number>; from: number; className: string; children: ReactNode }) {
  const opacity = useTransform(() => (level ? from + (1 - from) * level.get() : 1));
  return (
    <motion.div aria-hidden className={className} style={level && { opacity }}>
      {level && <Glow level={level} />}
      {children}
    </motion.div>
  );
}

/** What spills around the lectern as the light grows. */
function Glow({ level }: { level: MotionValue<number> }) {
  const scale = useTransform(level, [0, 1], [0.5, 1.5]);
  return <motion.div className="scene-halo absolute inset-x-0 -inset-y-[20%] -z-10" style={{ opacity: level, scale }} />;
}

/* ── The screen ──────────────────────────────────────────────────────── */

/** A tap anywhere shows it all at once; the button is always in the same
 *  place as in the questions, and comes in when `ready`. */
export function Scene({
  beats,
  ready,
  button,
  onNext,
  note,
  fade = "from-background",
  picture,
  children,
}: {
  beats: Beats;
  ready: boolean;
  button: string;
  onNext: () => void;
  /** Always in sight, over the button. */
  note?: string;
  /** The colour the texts fade into, when it isn't the page's. */
  fade?: string;
  /** Over the texts, and never scrolls. */
  picture?: ReactNode;
  children: ReactNode;
}) {
  return (
    // The tap is only a shortcut: everything comes in by itself.
    <div className="relative flex min-h-0 flex-1 flex-col" onClick={beats.finish}>
      {picture}
      <div className="-mx-5 min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-4">
        <div className="flex min-h-full flex-col">{children}</div>
      </div>
      {/* Texts that don't fit fade out: there is more below. */}
      <div aria-hidden className={cn("pointer-events-none relative -mt-6 h-6 shrink-0 bg-linear-to-t to-transparent", fade)} />
      {note && <p className="relative shrink-0 pt-2 text-balance text-center text-[13px] leading-snug text-muted">{note}</p>}
      <motion.div
        className={cn("relative shrink-0 pt-2", !ready && "pointer-events-none")}
        initial={false}
        animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
        transition={{ duration: ready ? 0.3 : 0 }}
      >
        <MainButton onClick={onNext}>{button}</MainButton>
      </motion.div>
    </div>
  );
}
