"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "framer-motion";
import { Check, ChevronUp, FingerprintPattern } from "lucide-react";
import { RadarChart } from "@/components/app/radar-chart";
import { useBeats } from "@/hooks/use-beats";
import { useDict } from "@/lib/i18n";
import { hapticSuccess, hapticTap } from "@/lib/native";
import { cleanName } from "@/lib/onboarding";
import { estimateRadar, readRadar } from "@/lib/radar";
import { cn } from "@/utils/cn";
import { Beam, Enter, Lectern, Scene, SceneTitle, Spoken, withName } from "./scene";
import type { ScreenProps } from "./steps";

/* ── The estimated radar ─────────────────────────────────────────────── */

const RADAR_TIMES = [150, 800, 1500, 1800, 2150] as const;

export function RadarScreen({ answers, next }: ScreenProps) {
  const d = useDict();
  const o = d.onboarding;
  const t = o.scenes.radar;
  const beats = useBeats("radar", RADAR_TIMES, (beat) => {
    if (beat === 2) void hapticSuccess();
  });
  const { beat, done } = beats;
  const radar = estimateRadar(answers);
  const { best, start } = readRadar(radar, answers.brakes);
  const names = d.challenges.radar.points;
  return (
    <Scene
      beats={beats}
      ready={beat >= 5}
      button={o.continue}
      onNext={() => next()}
      picture={
        <div className="pointer-events-none absolute inset-x-0 top-0 h-72">
          <Beam light={beat >= 1 ? "on" : "off"} />
        </div>
      }
    >
      <SceneTitle className="text-center text-[27px]">
        <Spoken text={withName(t.title, cleanName(answers.name ?? ""))} on={beat >= 1} done={done} />
      </SceneTitle>
      <div className="flex flex-1 flex-col items-center justify-evenly gap-3 pt-4">
        <div className="flex w-full flex-col items-center">
          <p className="rounded-full border border-dashed border-accent/60 bg-background px-3.5 py-1 text-[14px] font-medium text-accent dark:border-[#a5b4fc]/60 dark:text-[#a5b4fc]">
            {t.estimated}
          </p>
          <RadarChart estimated={radar} on={beat >= 2} strong={[best, start]} className="w-[clamp(8.5rem,27dvh,15rem)]" />
        </div>
        <div className="w-full">
          <dl>
            {[
              [t.best, best],
              [t.start, start],
            ].map(([label, key], i) => (
              <Enter key={label} on={beat >= 3 + i} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-border py-2">
                <dt className="text-[16px] text-muted">{label}</dt>
                <dd className="text-[19px] font-bold tracking-tight">{names[key as typeof best]}</dd>
              </Enter>
            ))}
          </dl>
          <p className="mt-2.5 text-balance text-center text-[13px] leading-snug text-muted">{t.real}</p>
        </div>
      </div>
    </Scene>
  );
}

/* ── What changes with practice ──────────────────────────────────────── */

const CURVE_TIMES = [150, 450, 1000, 1400, 1800, 2150] as const;

/** Drawn from left to right by a window that slides open: only positions
 *  move. */
function Drawn({ on, delay, duration, still, children }: { on: boolean; delay: number; duration: number; still: boolean; children: React.ReactNode }) {
  const transition = still || !on ? { duration: 0 } : { duration, delay, ease: "linear" as const };
  return (
    <motion.div className="absolute inset-0 overflow-hidden" initial={false} animate={{ x: on ? "0%" : "-100%" }} transition={transition}>
      <motion.div className="absolute inset-0" initial={false} animate={{ x: on ? "0%" : "100%" }} transition={transition}>
        {children}
      </motion.div>
    </motion.div>
  );
}

export function CurveScreen({ next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.scenes.curve;
  const beats = useBeats("curve", CURVE_TIMES, (beat) => {
    if (beat >= 3 && beat <= 5) void hapticTap();
  });
  const { beat, done } = beats;
  const still = done;
  return (
    <Scene beats={beats} ready={beat >= 6} button={o.continue} onNext={() => next()} note={t.note}>
      <SceneTitle className="text-center">
        <Spoken text={t.title} on={beat >= 1} done={done} />
      </SceneTitle>
      <div className="flex flex-1 flex-col justify-evenly gap-5 pt-5">
        <div>
          <div aria-hidden className="relative h-[clamp(9.5rem,29dvh,17rem)]">
            <div className="absolute inset-0 border-b-2 border-border" />
            <Drawn on={beat >= 2} delay={0} duration={1.5} still={still}>
              <svg viewBox="0 0 320 200" preserveAspectRatio="none" className="h-full w-full">
                <path
                  d="M4 168C16 160 24 138 40 140S62 172 80 170S104 134 124 138S150 170 168 166S194 128 214 134S240 164 258 158S292 132 316 140"
                  className="fill-none stroke-muted/60"
                  strokeWidth={3}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </Drawn>
            <Drawn on={beat >= 2} delay={0.35} duration={1.6} still={still}>
              <svg viewBox="0 0 320 200" preserveAspectRatio="none" className="h-full w-full">
                <path d="M4 168C70 164 110 146 160 112S250 40 316 26V200H4Z" className="fill-accent/10 dark:fill-[#818cf8]/14" />
                <path
                  d="M4 168C70 164 110 146 160 112S250 40 316 26"
                  className="fill-none stroke-accent dark:stroke-[#818cf8]"
                  strokeWidth={6}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </Drawn>
            <motion.p
              className="absolute right-[24%] top-[2%] text-[17px] font-bold text-accent dark:text-[#a5b4fc]"
              initial={false}
              animate={{ opacity: beat >= 4 ? 1 : 0 }}
            >
              {t.withEloq}
            </motion.p>
            <motion.p
              className="absolute bottom-[3%] right-1 text-[15px] font-medium text-muted"
              initial={false}
              animate={{ opacity: beat >= 3 ? 1 : 0 }}
            >
              {t.alone}
            </motion.p>
          </div>
          <p aria-hidden className="mt-1.5 flex justify-between text-[14px] text-muted">
            <span>{t.today}</span>
            <span>{t.day90}</span>
          </p>
          <p className="sr-only">{t.described}</p>
        </div>
        <ol className="space-y-[clamp(0.6rem,1.9dvh,1.25rem)]">
          {t.days.map((item, i) => (
            <li key={i}>
              <Enter on={beat >= 3 + i} className="flex items-baseline gap-4">
                <span className="w-[4.1em] shrink-0 text-[16px] font-bold text-accent dark:text-[#a5b4fc]">{item.day}</span>
                <span className="text-pretty text-[17px] font-medium leading-snug">{item.text}</span>
              </Enter>
            </li>
          ))}
        </ol>
      </div>
    </Scene>
  );
}

/* ── The letter ──────────────────────────────────────────────────────── */

const SEALED = [] as const;
/** The flap, the page, up to nine paragraphs and the button. */
const LETTER_TIMES = [60, 650, 1200, 1750, 2200, 3400, 4700, 6000, 7300, 8300, 9100, 9900] as const;
const LETTER_BUTTON = 5;

export function LetterScreen({ answers, next }: ScreenProps) {
  const t = useDict().onboarding.scenes.letter;
  const [opened, setOpened] = useState(false);
  const beats = useBeats(opened ? "letter" : "envelope", opened ? LETTER_TIMES : SEALED);
  const { beat, done } = beats;
  const name = cleanName(answers.name ?? "");

  function open() {
    if (opened) return;
    void hapticTap();
    setOpened(true);
  }

  if (beat < 2) {
    return (
      <Envelope name={name ? t.to.replace("{name}", name) : t.toYou} hint={t.hint} opening={beat >= 1} onOpen={open} />
    );
  }

  const brake = answers.brakes?.[0];
  const paragraphs = [
    t.me,
    ...(brake ? [t.lines[brake]] : []),
    ...(answers.goals ?? []).slice(0, 2).map((goal) => t.places[goal]),
    t.howItWas,
    t.thanks,
  ];
  const shown = (i: number) => beat >= 3 + i;
  return (
    <Scene
      beats={beats}
      ready={beat >= LETTER_BUTTON}
      button={t.button}
      onNext={() => next()}
      picture={
        // The page itself, up to the edges of the screen.
        <motion.div
          aria-hidden
          className="absolute -inset-x-5 -bottom-[calc(env(safe-area-inset-bottom)+1.25rem)] -top-[calc(env(safe-area-inset-top)+3.5rem)] -z-10 origin-[50%_45%] bg-surface shadow-[0_0_60px_-10px] shadow-accent/30"
          initial={done ? false : { scaleX: 0.66, scaleY: 0.3, y: -40 }}
          animate={{ scaleX: 1, scaleY: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        />
      }
      fade="from-surface"
    >
      <div className="font-[ui-serif,Georgia,'Noto_Serif',serif] text-[clamp(17px,2.3dvh,19px)] leading-[1.5]">
        <SceneTitle className="text-[26px] tracking-normal">
          <LetterLine on={shown(0)}>{withName(t.hello, name)}</LetterLine>
        </SceneTitle>
        {paragraphs.map((text, i) => (
          <p key={i} className="mt-[0.85em] text-pretty">
            <LetterLine on={shown(1 + i)}>{text}</LetterLine>
          </p>
        ))}
        <p className="mt-[1em] text-[24px] font-bold italic">
          <LetterLine on={shown(1 + paragraphs.length)}>{name || t.you}</LetterLine>
        </p>
      </div>
      <p className="mt-4 text-[13px] leading-snug text-muted">{t.imagined}</p>
    </Scene>
  );
}

function LetterLine({ on, children }: { on: boolean; children: string }) {
  return (
    <motion.span className="block" initial={false} animate={on ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }} transition={{ duration: on ? 0.6 : 0, ease: "easeOut" }}>
      {children}
    </motion.span>
  );
}

/** Opened by a tap or by sliding up, anywhere on the screen. */
function Envelope({ name, hint, opening, onOpen }: { name: string; hint: string; opening: boolean; onOpen: () => void }) {
  const still = useReducedMotion();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus({ preventScroll: true }), []);
  return (
    <motion.div
      className="relative flex min-h-0 flex-1 touch-none select-none flex-col items-center justify-center pb-10"
      onClick={onOpen}
      onPanEnd={(_, { offset }) => {
        if (offset.y < -40 && Math.abs(offset.x) < -offset.y) onOpen();
      }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[58%]">
        <Beam light="on" />
      </div>
      <button ref={button} type="button" className="flex cursor-pointer flex-col items-center outline-none!">
        <motion.span
          aria-hidden
          className="block"
          animate={opening || still ? { y: opening ? 46 : 0 } : { y: [0, -7, 0] }}
          transition={opening ? { duration: 0.5, ease: "easeInOut" } : { duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
        >
          <span className="relative block h-[172px] w-[268px] [perspective:900px]">
            {/* The inside, the page, the pocket and the flap. */}
            <span className="absolute inset-0 rounded-2xl bg-[#4338ca]" />
            <motion.span
              className="absolute inset-x-4 top-3 h-[150px] rounded-lg bg-white shadow-md dark:bg-[#e0e7ff]"
              initial={false}
              animate={{ y: opening ? -112 : 0 }}
              transition={{ duration: 0.42, delay: opening ? 0.2 : 0, ease: [0.22, 1, 0.36, 1] }}
            />
            <svg viewBox="0 0 268 172" className="absolute inset-0 h-full w-full">
              <path d="M0 14 134 104 268 14V156a16 16 0 0 1-16 16H16a16 16 0 0 1-16-16Z" fill="#7c75f0" />
              <path d="M3 168 112 88M265 168 156 88" stroke="#6059dd" strokeWidth={2} />
            </svg>
            <motion.span
              className="absolute inset-0 origin-top"
              initial={false}
              animate={{ rotateX: opening ? 180 : 0, zIndex: opening ? -1 : 1 }}
              transition={{ duration: 0.36, ease: "easeInOut", zIndex: { delay: 0.18, duration: 0 } }}
            >
              <svg viewBox="0 0 268 172" className="h-full w-full overflow-visible">
                <path d="M16 0H252a16 16 0 0 1 11 27L144 110a17 17 0 0 1-20 0L5 27A16 16 0 0 1 16 0Z" fill="#958ff5" />
              </svg>
              <motion.span
                className="absolute left-1/2 top-[76px] -ml-[25px] flex h-[50px] w-[50px] items-center justify-center rounded-full bg-white shadow-lg"
                initial={false}
                animate={{ opacity: opening ? 0 : 1 }}
                transition={{ duration: 0.12 }}
              >
                {/* On white, always in its colours of the light theme. */}
                <span className="eloq-mark-light block h-8 w-8" />
              </motion.span>
            </motion.span>
          </span>
        </motion.span>
        <motion.span className="mt-8 block" initial={false} animate={{ opacity: opening ? 0 : 1 }} transition={{ duration: 0.15 }}>
          <span className="block text-balance text-[31px] font-bold leading-[1.12] tracking-tight">{name}</span>
          <motion.span
            aria-hidden
            className="mt-6 flex justify-center text-accent dark:text-[#a5b4fc]"
            animate={still ? {} : { y: [4, -5, 4] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <ChevronUp className="h-7 w-7" strokeWidth={2.5} />
          </motion.span>
          <span className="mt-1 block text-[17px] text-muted">{hint}</span>
        </motion.span>
      </button>
    </motion.div>
  );
}

/* ── The pact ────────────────────────────────────────────────────────── */

const PACT_TIMES = [200, 800, 1200, 1600, 2050] as const;
const HOLD_SECONDS = 1.8;

export function PactScreen({ next }: ScreenProps) {
  const t = useDict().onboarding.scenes.pact;
  const still = useReducedMotion() ?? false;
  const beats = useBeats("pact", PACT_TIMES);
  const { beat, done } = beats;
  /** How much of the ring is full; the light goes with it. */
  const held = useMotionValue(0);
  const [holding, setHolding] = useState(false);
  const [almost, setAlmost] = useState(false);
  const signed = useRef(false);
  /** Screen readers press without a finger: those presses have no size and
   *  no force, or are not announced at all. */
  const finger = useRef(false);
  const filling = useRef<{ stop: () => void } | null>(null);
  const knocking = useRef<number | undefined>(undefined);

  function stop() {
    filling.current?.stop();
    window.clearTimeout(knocking.current);
  }
  useEffect(() => stop, []);

  function sign() {
    if (signed.current) return;
    signed.current = true;
    stop();
    held.set(1);
    setAlmost(false);
    void hapticSuccess();
    // A moment with the ring full.
    knocking.current = window.setTimeout(() => next(), 260);
  }

  /** Closer together the fuller the ring is. */
  function knock() {
    void hapticTap();
    knocking.current = window.setTimeout(knock, 290 - 225 * held.get());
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
    // Holding a finger down must not select, open the phone's menu or scroll.
    <div
      className="relative flex min-h-0 flex-1 select-none flex-col [-webkit-touch-callout:none]"
      onClick={beats.finish}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Lectern light={beat >= 1 ? "on" : "off"} level={held} />
      <div className="-mx-5 min-h-0 flex-1 overflow-y-auto px-5 pb-2 pt-4">
        <div className="flex min-h-full flex-col">
          <SceneTitle className="text-center text-[32px]">
            <Spoken text={t.title} on={beat >= 1} done={done} pace={1.3} />
          </SceneTitle>
          <ul className="mx-auto flex max-w-sm flex-1 flex-col justify-evenly gap-2.5 py-3">
            {t.lines.map((line, i) => (
              <li key={i}>
                <Enter on={beat >= 2 + i} className="flex items-start gap-3">
                  <Tick held={held} from={i / 3} />
                  <span className="text-pretty text-[17px] font-medium leading-snug">{line}</span>
                </Enter>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <motion.div
        className={cn("flex shrink-0 touch-none flex-col items-center", beat < 5 && "pointer-events-none")}
        initial={false}
        animate={beat >= 5 ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
        transition={{ duration: beat >= 5 ? 0.3 : 0 }}
      >
        <div className="relative">
          <motion.button
            type="button"
            aria-hidden
            tabIndex={-1}
            className="relative flex h-[clamp(5.75rem,14.5dvh,7.5rem)] w-[clamp(5.75rem,14.5dvh,7.5rem)] cursor-pointer touch-none items-center justify-center rounded-full bg-accent-soft text-accent dark:text-[#a5b4fc]"
            animate={{ scale: holding ? 0.94 : 1 }}
            transition={{ duration: 0.2 }}
            onPointerDown={press}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            onClick={(event) => {
              if (still || event.detail === 0 || !finger.current) sign();
              finger.current = false;
            }}
          >
            <svg viewBox="0 0 100 100" aria-hidden className="absolute -inset-1.5 -rotate-90">
              <circle cx={50} cy={50} r={46.5} className="fill-none stroke-accent/18 dark:stroke-white/15" strokeWidth={5} />
              <Ring held={held} />
            </svg>
            <FingerprintPattern aria-hidden className="h-[52%] w-[52%]" strokeWidth={1.6} />
          </motion.button>
          {/* The one for screen readers and keyboards: a plain press signs. */}
          <button type="button" aria-label={t.sign} onClick={sign} className="pointer-events-none absolute inset-0 rounded-full!" />
        </div>
        <p aria-live="polite" className="mt-3.5 flex min-h-[1.4em] items-center text-balance text-center text-[16px] font-medium leading-snug">
          {still ? t.tap : almost ? t.almost : t.hold}
        </p>
      </motion.div>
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
      r={46.5}
      className="fill-none stroke-accent dark:stroke-[#a5b4fc]"
      strokeWidth={5}
      strokeLinecap="round"
      style={{ pathLength: held, opacity }}
    />
  );
}

/** Each promise gets its tick as the ring fills. */
function Tick({ held, from }: { held: MotionValue<number>; from: number }) {
  const opacity = useTransform(held, [from + 0.2, from + 0.33], [0, 1]);
  const scale = useTransform(held, [from + 0.2, from + 0.33], [0.5, 1]);
  return (
    <span aria-hidden className="relative mt-[0.05em] h-5.5 w-5.5 shrink-0 rounded-full border-2 border-accent/35 dark:border-white/25">
      <motion.span style={{ opacity, scale }} className="absolute -inset-0.5 flex items-center justify-center rounded-full bg-accent text-white">
        <Check className="h-3.5 w-3.5" strokeWidth={3.2} />
      </motion.span>
    </span>
  );
}

/* ── Done ────────────────────────────────────────────────────────────── */

const DONE_TIMES = [80, 700, 2000] as const;

/** Left (%), size (px), how long and since when (s). */
const SPARKS = [
  [12, 5, 5.2, 0.1], [22, 3, 4.4, 1.3], [30, 6, 6.1, 0.6], [37, 4, 4.8, 2.2], [43, 3, 5.6, 0.3], [48, 5, 4.2, 1.7], [54, 4, 6.4, 0.9],
  [59, 6, 5, 2.6], [66, 3, 4.6, 0.2], [72, 5, 5.8, 1.5], [80, 4, 4.9, 0.7], [88, 5, 6.2, 2],
];

export function PactDoneScreen({ answers, next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.scenes.pactDone;
  const beats = useBeats("pact_done", DONE_TIMES);
  const { beat, done } = beats;
  const still = useReducedMotion();
  return (
    <Scene
      beats={beats}
      ready={beat >= 3}
      button={o.continue}
      onNext={() => next()}
      // The light goes all the way down: nothing to fade into.
      fade="from-transparent"
      picture={
        <>
          <motion.div
            aria-hidden
            className="scene-flood pointer-events-none absolute left-1/2 top-[-12dvh] -z-10 -ml-[75dvh] h-[150dvh] w-[150dvh]"
            initial={{ opacity: 0.2, scale: 0.25 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.3, ease: [0.16, 1, 0.3, 1] }}
          />
          <Lectern light="on" already />
          {!still && (
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[46dvh]">
              {SPARKS.map(([left, size, time, at]) => (
                <span
                  key={left}
                  className="scene-spark absolute bottom-0 rounded-full bg-accent dark:bg-[#e0e7ff]"
                  style={{ left: `${left}%`, width: size, height: size, "--time": `${time}s`, "--at": `${at}s` } as React.CSSProperties}
                />
              ))}
            </div>
          )}
        </>
      }
    >
      <div className="flex flex-1 flex-col justify-center pb-[6dvh] text-center">
        <SceneTitle className="text-[38px]">
          <Spoken text={withName(t.title, cleanName(answers.name ?? ""))} on={beat >= 2} done={done} pace={1.2} />
        </SceneTitle>
        <p className="mt-4 text-balance text-[20px] leading-snug text-muted">
          <Spoken text={t.text} on={beat >= 2} done={done} after={0.9} />
        </p>
      </div>
    </Scene>
  );
}
