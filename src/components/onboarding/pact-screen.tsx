"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { animate, motion, useIsPresent, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "framer-motion";
import { FingerprintPattern } from "lucide-react";
import { useDict, useLocale } from "@/lib/i18n";
import { hapticSuccess, hapticTap } from "@/lib/native";
import { cleanName, type FormAnswers } from "@/lib/onboarding";
import { soundChord } from "@/lib/sounds";
import { cn } from "@/utils/cn";
import type { ScreenProps } from "./steps";
import { MainButton, OneByOne, PURPLE, Screen, Title, withName } from "./ui";

/** What it takes to fill the ring. */
const HOLD_SECONDS = 1.35;
/** Signed: the circle turns purple, with its tick, before it grows. */
const SEALED_MS = 480;
/** What the purple takes to cover the pact. */
const COVER_MS = 700;
/** And what comes in once it does. */
const THEN = 0.42;

/** The purple of the screen, in the circle. */
const PURPLE_CIRCLE = "rounded-full bg-[radial-gradient(circle_at_50%_38%,#6d66f3,#4f46e5_52%,#4338ca)]";

/** The centre of a circle on the screen, and how wide it is. */
interface Spot {
  x: number;
  y: number;
  size: number;
}

function spotOf(element: Element): Spot {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2, size: box.width };
}

/** What they commit to and, once signed, the party: one screen that changes.
 *  The circle under their finger is the one that grows until everything is
 *  purple, and its tick is the one that goes up. */
export function PactScreen({ step, answers, next }: ScreenProps) {
  const done = step === "pact_done";
  /** The circle they have signed in, until the purple covers the pact. */
  const [spot, setSpot] = useState<Spot | null>(null);
  const covering = done && spot !== null;
  useEffect(() => {
    if (!covering) return;
    const timer = window.setTimeout(() => setSpot(null), COVER_MS);
    return () => window.clearTimeout(timer);
  }, [covering]);

  // Gone back to the pact, it is to be signed again.
  const [turn, setTurn] = useState(0);
  const [wasDone, setWasDone] = useState(done);
  if (wasDone !== done) {
    setWasDone(done);
    if (!done) {
      setTurn(turn + 1);
      setSpot(null);
    }
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* The purple that stays (./welcome-flow) isn't seen until this goes. */}
      {covering && <div aria-hidden className="fixed inset-0 bg-background" />}
      {(!done || covering) && (
        <div key={turn} inert={done} className={cn("flex min-h-0 flex-col", done ? "absolute inset-0 z-[1]" : "flex-1")}>
          <Pact
            answers={answers}
            onSigned={(circle) => {
              setSpot(circle);
              next();
            }}
          />
        </div>
      )}
      {covering && <Flood from={spot} />}
      {done && <Signed from={spot} name={cleanName(answers.name ?? "")} onNext={() => next()} />}
    </div>
  );
}

/** The days and the time they have just chosen, as part of what they sign.
 *  Without reminders there is no time. */
function whenOf({ rhythm, hour }: FormAnswers, t: Record<NonNullable<FormAnswers["rhythm"]> | "at", string>, locale: string): string {
  if (!rhythm) return "";
  if (!hour) return `${t[rhythm]}.`;
  const time = new Date(`2000-01-01T${hour}`).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  const text = t.at.replace("{days}", t[rhythm]).replace("{hour}", time);
  return /^1\D/.test(time) ? text.replace(", a las ", ", a la ") : text;
}

/* ── To be signed ────────────────────────────────────────────────────── */

/** The finger is held down on the circle to sign. `onSigned` tells where the
 *  circle is, unless nothing is to move. */
function Pact({ answers, onSigned }: { answers: FormAnswers; onSigned: (circle: Spot | null) => void }) {
  const t = useDict().onboarding.screens.pact;
  const { locale } = useLocale();
  const when = whenOf(answers, t.when, locale);
  const still = useReducedMotion() ?? false;
  /** How much of the ring is full. */
  const held = useMotionValue(0);
  const [holding, setHolding] = useState(false);
  const [almost, setAlmost] = useState(false);
  const [sealed, setSealed] = useState(false);
  const signed = useRef(false);
  const circle = useRef<HTMLDivElement>(null);
  /** Screen readers press without a finger: those presses have no size and
   *  no force, or are not announced at all. */
  const finger = useRef(false);
  const filling = useRef<{ stop: () => void } | null>(null);
  const knocking = useRef<number | undefined>(undefined);
  const sealing = useRef<number | undefined>(undefined);

  function stop() {
    filling.current?.stop();
    window.clearTimeout(knocking.current);
    window.clearTimeout(sealing.current);
  }
  useEffect(() => stop, []);

  function sign() {
    if (signed.current) return;
    signed.current = true;
    stop();
    held.set(1);
    setAlmost(false);
    setSealed(true);
    // The seal: one strong knock, and the "done" of the phone.
    void hapticTap("Heavy");
    // With the tick.
    soundChord();
    sealing.current = window.setTimeout(() => void hapticSuccess(), 140);
    knocking.current = window.setTimeout(() => onSigned(still || !circle.current ? null : spotOf(circle.current)), SEALED_MS);
  }

  /** It charges, exponentially: far apart and light at first, and faster and
   *  stronger all the time. Quiet for an instant right before the end, so that
   *  the last one lands. */
  function knock() {
    const full = held.get();
    if (full > 0.95) return;
    void hapticTap(full < 0.5 ? "Light" : full < 0.8 ? "Medium" : "Heavy");
    knocking.current = window.setTimeout(knock, 340 * (50 / 340) ** full);
  }

  function press(event: React.PointerEvent<HTMLButtonElement>) {
    finger.current = event.pressure > 0 || event.width > 1 || event.height > 1;
    if (still || !finger.current || signed.current || !event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    stop();
    setHolding(true);
    setAlmost(false);
    filling.current = animate(held, 1, { duration: HOLD_SECONDS * (1 - held.get()), ease: "linear", onComplete: sign });
    knock();
  }

  function release() {
    setHolding(false);
    if (still || signed.current || !holding) return;
    stop();
    setAlmost(true);
    filling.current = animate(held, 0, { duration: 0.45, ease: "easeOut" });
  }

  return (
    // Holding a finger down must not select or open the phone's menu.
    <div
      className="flex min-h-0 flex-1 select-none flex-col [-webkit-touch-callout:none]"
      onContextMenu={(event) => event.preventDefault()}
    >
      <Screen top own title={t.title} subtitle={t.subtitle}>
        <OneByOne>
          <div className="rounded-2xl border border-border bg-surface px-5 py-4 shadow-[0_2px_8px_rgba(17,17,19,0.05)]">
            <h2 className="text-[17px] font-bold">{t.card}</h2>
            {t.lines.map((line, i) => (
              <p key={line} className="mt-2.5 text-pretty text-[17px] leading-snug">
                {line}
                {i === 0 && when && <span className="mt-0.5 block font-semibold text-accent dark:text-[#a5b4fc]">{when}</span>}
              </p>
            ))}
          </div>
        </OneByOne>
      </Screen>
      <div className="flex shrink-0 touch-none flex-col items-center pt-2">
        <div ref={circle} className="relative">
          <motion.button
            type="button"
            aria-hidden
            tabIndex={-1}
            className="relative block h-[min(31.7vw,8.9rem)] w-[min(31.7vw,8.9rem)] cursor-pointer touch-none rounded-full text-accent after:absolute after:-inset-5 after:rounded-full dark:text-[#a5b4fc]"
            onPointerDown={press}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            onClick={(event) => {
              if (still || event.detail === 0 || !finger.current) sign();
              finger.current = false;
            }}
          >
            <span className="absolute inset-0 flex items-center justify-center rounded-full border-[2.5px] border-border bg-surface shadow-[0_2px_8px_rgba(17,17,19,0.06)] dark:border-white/20">
              <FingerprintPattern aria-hidden className={cn("h-[54%] w-[54%]", !holding && "text-muted")} strokeWidth={1.4} />
            </span>
            <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 h-full w-full -rotate-90">
              <Ring held={held} />
            </svg>
          </motion.button>
          {/* The one for screen readers and keyboards: a plain press signs. */}
          <button type="button" aria-label={t.sign} onClick={sign} className="pointer-events-none absolute inset-0 rounded-full!" />
          {sealed && (
            <span aria-hidden className="pointer-events-none absolute inset-0">
              <motion.span className={cn("absolute inset-0", PURPLE_CIRCLE)} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.22, ease: "easeOut" }} />
              <Tick className="stroke-white" drawn />
            </span>
          )}
        </div>
        <p
          aria-live="polite"
          className={cn(
            "mt-2.5 flex min-h-[1.4em] items-center text-balance text-center text-[16px] font-medium leading-[1.4] transition-opacity",
            sealed && "opacity-0",
          )}
        >
          {still ? t.tap : almost ? t.almost : t.hold}
        </p>
      </div>
      {/* It leaves the centre of the circle two thirds of the way down the phone,
          under the thumb. On short phones, or with big letters, this gives way
          before the card does. */}
      <div aria-hidden className="min-h-3 shrink-[9999] basis-[calc(32.4dvh-min(15.85vw,4.45rem)-3.3rem-env(safe-area-inset-bottom))]" />
    </div>
  );
}

function Ring({ held }: { held: MotionValue<number> }) {
  // Nothing at all at zero: the round ends would leave a dot.
  const opacity = useTransform(held, [0, 0.01], [0, 1]);
  return (
    <motion.circle
      cx={50}
      cy={50}
      r={49}
      className="fill-none stroke-accent dark:stroke-[#a5b4fc]"
      strokeWidth={2}
      strokeLinecap="round"
      style={{ pathLength: held, opacity }}
    />
  );
}

/** The tick of the circle. `drawn`: it is seen being drawn. */
function Tick({ className, drawn = false }: { className: string; drawn?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className="absolute inset-[19%] h-[62%] w-[62%]">
      <motion.path
        d="M17 33.5 28 44.5 48 21"
        className={cn("fill-none", className)}
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={drawn ? { pathLength: 0, opacity: 0 } : false}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.28, delay: 0.12, ease: "easeOut", opacity: { duration: 0.01, delay: 0.12 } }}
      />
    </svg>
  );
}

/* ── The purple ──────────────────────────────────────────────────────── */

/** It comes out of the circle, over the pact and under the header, and ends
 *  up as the one that stays (./welcome-flow). */
function Flood({ from }: { from: Spot }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[5] overflow-hidden">
      <motion.span
        className={cn("absolute", PURPLE_CIRCLE)}
        style={{ left: from.x - from.size / 2, top: from.y - from.size / 2, width: from.size, height: from.size }}
        initial={{ scale: 1 }}
        animate={{ scale: 17 }}
        transition={{ duration: 0.55, ease: [0.6, 0, 0.3, 1] }}
      />
      <motion.div className={cn("absolute inset-0", PURPLE)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35, delay: 0.3 }} />
    </div>
  );
}

/* ── Signed ──────────────────────────────────────────────────────────── */

const WAVES = [0, 0.35];

/** What they have just done, on purple. `from`: the circle, when it comes
 *  straight from signing in it; come back to, everything is in its place. */
function Signed({ from, name, onNext }: { from: Spot | null; name: string; onNext: () => void }) {
  const o = useDict().onboarding;
  const t = o.screens.pactDone;
  const [start] = useState(from);
  const place = useRef<HTMLDivElement>(null);
  const party = useRef<HTMLDivElement>(null);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  useLayoutEffect(() => {
    if (!start || !place.current) return;
    const end = spotOf(place.current);
    if (party.current) party.current.style.top = `${end.y}px`;
    y.set(start.y - end.y);
    scale.set(start.size / end.size);
    const spring = { type: "spring", stiffness: 120, damping: 15, delay: 0.06 } as const;
    const moves = [animate(y, 0, spring), animate(scale, 1, spring)];
    return () => moves.forEach((move) => move.stop());
  }, [start, y, scale]);

  const comesIn = (delay: number) => ({ initial: start ? { opacity: 0, y: 18 } : false, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1], delay } }) as const;

  return (
    <>
      <Screen
        fades={false}
        footer={
          <motion.div className="relative z-[8]" {...comesIn(THEN + 0.4)}>
            <MainButton onClick={onNext} className="bg-white text-[#4338ca] shadow-none hover:bg-white hover:shadow-none focus-visible:ring-white/70 focus-visible:ring-offset-[#4f46e5]">
              {o.continue}
            </MainButton>
          </motion.div>
        }
      >
        <div ref={place} aria-hidden className="relative z-[6] mx-auto h-[min(45vw,12.6rem)] w-[min(45vw,12.6rem)] shrink-0">
          <motion.div className="absolute inset-0" style={{ y, scale }}>
            {start &&
              WAVES.map((delay) => (
                <motion.span
                  key={delay}
                  className="absolute inset-0 rounded-full border-[2.8px] border-white"
                  initial={{ scale: 1, opacity: 0 }}
                  animate={{ scale: 2.1, opacity: [0, 0.55, 0] }}
                  transition={{ duration: 1.3, delay: THEN + delay, ease: "easeOut", opacity: { duration: 1.3, delay: THEN + delay, times: [0, 0.01, 1] } }}
                />
              ))}
            <motion.span
              className="absolute inset-0 rounded-full bg-white/16"
              initial={start ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25, delay: 0.12 }}
            />
            {/* White on purple, until the white opens over it. */}
            <Tick className="stroke-white" />
            <motion.span
              className="absolute inset-0"
              initial={start ? { clipPath: "circle(0%)" } : false}
              animate={{ clipPath: "circle(50%)" }}
              transition={{ duration: 0.32, delay: 0.08, ease: "easeOut" }}
            >
              <span className="absolute inset-[13%] rounded-full bg-white" />
              <Tick className="stroke-[#4f46e5]" />
            </motion.span>
          </motion.div>
        </div>
        <motion.div
          className="relative z-[8] mt-9 text-center text-white [&_h1]:text-[34px] [&_h1]:leading-[1.14] [&_p]:mt-2.5 [&_p]:text-[17px] [&_p]:text-white/85"
          {...comesIn(THEN + 0.05)}
        >
          <Title title={withName(t.title, name)} subtitle={t.subtitle} />
        </motion.div>
      </Screen>
      {start && <Party centre={party} />}
    </>
  );
}

/* ── The confetti ────────────────────────────────────────────────────── */

const COLOURS = ["#ffffff", "#fbbf24", "#fb7185", "#6ee7b7", "#c7d2fe"];
/** Spread by the golden ratio: it looks random and is always the same. */
const PIECES = Array.from({ length: 54 }, (_, i) => {
  const spread = (n: number) => ((i + 1) * n) % 1;
  const angle = spread(0.618) * Math.PI * 2;
  const reach = 110 + spread(0.755) * 270;
  return {
    x: Math.cos(angle) * reach * 0.82,
    y: Math.sin(angle) * reach - 70,
    fall: 190 + spread(0.43) * 240,
    turn: (spread(0.81) - 0.5) * 900,
    time: 1.9 + spread(0.35) * 1.1,
    size: 6 + spread(0.57) * 6,
    colour: COLOURS[i % COLOURS.length],
  };
});

/** It comes out of the tick, over it and behind the words. Outside of the
 *  screen, which would carry it along when it leaves. */
function Party({ centre }: { centre: RefObject<HTMLDivElement | null> }) {
  const here = useIsPresent();
  return createPortal(
    <motion.div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[7] overflow-hidden"
      initial={false}
      animate={{ opacity: here ? 1 : 0 }}
      transition={{ duration: 0.2 }}
    >
      <div ref={centre} className="absolute left-1/2">
        {PIECES.map(({ x, y, fall, turn, time, size, colour }, i) => (
          <motion.span
            key={i}
            className="absolute block"
            initial={{ x: 0, y: 0, rotate: 0, scale: 0.3, opacity: 0 }}
            animate={{ x: [0, x, x * 1.12], y: [0, y, y + fall], rotate: [0, turn * 0.5, turn], scale: [0.3, 1, 1], opacity: [0, 1, 1, 0] }}
            transition={{ duration: time, delay: THEN, times: [0, 0.32, 1], ease: ["easeOut", "easeIn"], opacity: { duration: time, delay: THEN, times: [0, 0.01, 0.72, 1] } }}
          >
            {i % 4 === 0 ? (
              <svg width={size * 2.6} height={size * 1.5} viewBox="0 0 26 14" fill="none" stroke={colour} strokeWidth={4} strokeLinecap="round">
                <path d="M2 9c4-9 7-9 9-3s5 6 8-1 4-3 5-2" />
              </svg>
            ) : i % 4 === 1 ? (
              <span className="block rounded-full" style={{ width: size * 0.9, height: size * 0.9, background: colour }} />
            ) : (
              <span className="block rounded-[2px]" style={{ width: size, height: size * 1.5, background: colour }} />
            )}
          </motion.span>
        ))}
      </div>
    </motion.div>,
    document.body,
  );
}
