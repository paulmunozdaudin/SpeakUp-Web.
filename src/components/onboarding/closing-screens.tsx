"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "framer-motion";
import { ChevronDown, FingerprintPattern, Pointer } from "lucide-react";
import { RadarChart } from "@/components/app/radar-chart";
import { useDict } from "@/lib/i18n";
import { hapticSuccess, hapticTap } from "@/lib/native";
import { cleanName } from "@/lib/onboarding";
import { estimateRadar, RADAR_KEYS, readRadar } from "@/lib/radar";
import { cn } from "@/utils/cn";
import { GuideFigure, GuideReply } from "./guide";
import type { ScreenProps } from "./steps";
import { MainButton, OneByOne, Screen, withName } from "./ui";

/* ── The estimated radar ─────────────────────────────────────────────── */

export function RadarScreen({ answers, next }: ScreenProps) {
  const d = useDict();
  const o = d.onboarding;
  const t = o.screens.radar;
  const names = d.challenges.radar.points;
  const radar = estimateRadar(answers);
  const { best, start } = readRadar(radar, answers.brakes);
  const allTied = radar[best] === radar[start];
  return (
    <Screen
      title={withName(t.title, cleanName(answers.name ?? ""))}
      subtitle={t.subtitle}
      footer={<MainButton onClick={() => next()}>{o.continue}</MainButton>}
    >
      <div className="mt-4 rounded-2xl border border-border bg-surface px-3 py-3">
        <RadarChart
          estimated={radar}
          highest={allTied ? undefined : best}
          lowest={allTied ? undefined : start}
          className="w-[clamp(8.5rem,24dvh,13.5rem)]"
        />
        <p className="text-balance text-center text-[15px] leading-snug text-muted">{t.real}</p>
      </div>
      <GuideReply>{t.reply.replace("{point}", names[start].toLowerCase())}</GuideReply>
      <details className="group mt-4 rounded-2xl border border-border bg-surface px-3.5">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
          {t.what}
          <ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-muted group-open:rotate-180" />
        </summary>
        <ul className="space-y-2 pb-3.5">
          {RADAR_KEYS.map((key) => (
            <li key={key} className="text-pretty text-[15px] leading-snug text-muted">
              <span className="font-semibold text-foreground">{names[key]}:</span> {t.measures[key]}
            </li>
          ))}
        </ul>
      </details>
    </Screen>
  );
}

/* ── What changes with practice ──────────────────────────────────────── */

/** Drawn from left to right by a window that slides open: only positions
 *  move. */
function Drawn({ delay, children }: { delay: number; children: React.ReactNode }) {
  const still = useReducedMotion();
  const transition = { duration: 0.75, delay, ease: "linear" as const };
  return (
    <motion.div className="absolute inset-0 overflow-hidden" initial={still ? false : { x: "-100%" }} animate={{ x: "0%" }} transition={transition}>
      <motion.div className="absolute inset-0" initial={still ? false : { x: "100%" }} animate={{ x: "0%" }} transition={transition}>
        {children}
      </motion.div>
    </motion.div>
  );
}

const WITHOUT = "M0 150C14 142 24 126 40 128S64 156 84 154S110 124 130 127S156 154 174 150S202 118 222 123S250 148 268 143S302 121 320 126";
const WITH_ELOQ = "M0 150C70 146 112 126 164 94S256 28 320 14";

function Line({ path, area, stroke }: { path: string; area: string; stroke: string }) {
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="none" className="h-full w-full overflow-visible">
      <path d={`${path}V180H0Z`} className={area} />
      <path d={path} className={cn("fill-none", stroke)} strokeWidth={4} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function CurveScreen({ next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.screens.curve;
  return (
    <Screen title={t.title} subtitle={t.subtitle} footer={<MainButton onClick={() => next()}>{o.continue}</MainButton>}>
      <div className="mt-5 rounded-2xl border border-border bg-surface px-3.5 pb-3 pt-4">
        <div aria-hidden>
          <div className="relative h-[clamp(8.5rem,24dvh,13rem)]">
            <div className="absolute inset-0 border-b-2 border-border" />
            <Drawn delay={0}>
              <Line path={WITHOUT} area="fill-danger/12" stroke="stroke-danger" />
            </Drawn>
            <Drawn delay={0.15}>
              <Line path={WITH_ELOQ} area="fill-success/12" stroke="stroke-success" />
            </Drawn>
            <p className="absolute left-0 top-0 text-[15px] font-bold">
              <span className="block text-success">{t.withEloq}</span>
              <span className="block text-danger">{t.without}</span>
            </p>
          </div>
          <p className="mt-1.5 flex justify-between gap-1 text-[13px] text-muted">
            {t.marks.map((mark) => (
              <span key={mark}>{mark}</span>
            ))}
          </p>
        </div>
        <p className="sr-only">{t.described}</p>
        <p className="mt-2 text-[12px] leading-snug text-muted">{t.note}</p>
      </div>
      <OneByOne className="mt-3">
        {t.days.map((item) => (
          <div key={item.day} className="flex items-baseline gap-3 rounded-2xl border border-border bg-surface px-3.5 py-2.5">
            <span className="min-w-[3.7em] shrink-0 whitespace-nowrap text-[15px] font-bold text-accent dark:text-[#a5b4fc]">{item.day}</span>
            <span className="text-pretty text-[17px] font-semibold leading-snug">{item.text}</span>
          </div>
        ))}
      </OneByOne>
    </Screen>
  );
}

/* ── The letter ──────────────────────────────────────────────────────── */

export function LetterScreen({ answers, next }: ScreenProps) {
  const t = useDict().onboarding.screens.letter;
  const still = useReducedMotion();
  const [opened, setOpened] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const name = cleanName(answers.name ?? "");
  const brake = answers.brakes?.[0];
  const paragraphs = [
    t.me,
    ...(brake ? [t.lines[brake]] : []),
    ...(answers.goals ?? []).slice(0, 2).map((goal) => t.places[goal]),
    t.howItWas,
    t.thanks,
  ];
  // Read out as soon as it is open.
  useEffect(() => {
    if (opened) page.current?.focus({ preventScroll: true });
  }, [opened]);

  function open() {
    if (opened) return;
    void hapticTap();
    setOpened(true);
  }

  return (
    <Screen
      title={t.title}
      footer={
        <MainButton disabled={!opened} onClick={() => next()}>
          {t.button}
        </MainButton>
      }
    >
      {opened ? (
        <div className="relative isolate mt-4 pb-7">
          <motion.div
            aria-hidden
            className="absolute inset-x-0 bottom-0 -z-10"
            initial={still ? false : { y: -60 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          >
            <Envelope opened />
          </motion.div>
          <motion.div
            ref={page}
            tabIndex={-1}
            className="mx-1 rounded-xl border border-border bg-surface px-4 pb-3 pt-3.5 text-[15px] leading-[1.38] shadow-[0_14px_34px_-14px_rgb(30_27_75/0.45)] outline-none!"
            initial={still ? { rotate: -1.2 } : { y: 150, scale: 0.8, opacity: 0, rotate: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1, rotate: -1.2 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], opacity: { duration: 0.15 } }}
          >
            <p className="text-[17px] font-bold">{withName(t.hello, name)}</p>
            {paragraphs.map((text) => (
              <p key={text} className="mt-2 text-pretty">
                {text}
              </p>
            ))}
            <p className="mt-2 text-[17px] font-bold">{name || t.you}</p>
            <p className="mt-1.5 text-[12px] leading-snug text-muted">{t.imagined}</p>
          </motion.div>
        </div>
      ) : (
        // Opened by a tap or by sliding up, anywhere under the title.
        <motion.div
          className="flex flex-1 touch-none select-none flex-col justify-center"
          onClick={open}
          onPanEnd={(_, { offset }) => {
            if (offset.y < -40 && Math.abs(offset.x) < -offset.y) open();
          }}
        >
          <button type="button" className="block w-full cursor-pointer text-left">
            <span className="relative block">
              <Envelope name={name ? t.to.replace("{name}", name) : t.toYou} />
              <motion.span
                aria-hidden
                className="absolute bottom-[-14%] right-[16%] text-foreground"
                animate={still ? {} : { y: [0, 0, -78, -78], opacity: [0, 1, 1, 0] }}
                transition={{ duration: 1.9, times: [0, 0.2, 0.75, 1], repeat: Infinity, repeatDelay: 0.3, ease: "easeInOut" }}
              >
                <Pointer className="h-12 w-12 fill-background" strokeWidth={1.6} />
              </motion.span>
            </span>
            <span className="mt-12 block text-[16px] text-muted">{t.hint}</span>
          </button>
        </motion.div>
      )}
    </Screen>
  );
}

function Envelope({ name, opened = false }: { name?: string; opened?: boolean }) {
  return (
    <span className="relative block">
      <svg viewBox="0 0 340 212" aria-hidden className={cn("block w-full", !opened && "drop-shadow-[0_16px_20px_rgb(67_56_202/0.25)]")}>
        <rect width={340} height={212} rx={18} fill={opened ? "#4338ca" : "#7c75f0"} />
        {opened && <path d="M0 18 170 128 340 18V194a18 18 0 0 1-18 18H18a18 18 0 0 1-18-18Z" fill="#7c75f0" />}
        <path d="M5 206 138 108M335 206 202 108" stroke="#6059dd" strokeWidth={2} />
        {!opened && <path d="M18 0H322a18 18 0 0 1 11 32L182 124a20 20 0 0 1-24 0L7 32A18 18 0 0 1 18 0Z" fill="#a5a0f8" />}
      </svg>
      {name && (
        <span className="absolute inset-x-5 bottom-[9%] block text-balance text-[24px] font-bold leading-tight tracking-tight text-white">{name}</span>
      )}
    </span>
  );
}

/* ── The pact ────────────────────────────────────────────────────────── */

const HOLD_SECONDS = 1.8;
/** The screen full of purple, before the next one. */
const FLOOD_MS = 420;

export function PactScreen({ next }: ScreenProps) {
  const t = useDict().onboarding.screens.pact;
  const still = useReducedMotion() ?? false;
  /** How much of the ring is full. */
  const held = useMotionValue(0);
  const [holding, setHolding] = useState(false);
  const [almost, setAlmost] = useState(false);
  const [flooding, setFlooding] = useState(false);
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
    setFlooding(true);
    knocking.current = window.setTimeout(() => next(), FLOOD_MS);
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
    // Holding a finger down must not select or open the phone's menu.
    <div
      className="flex min-h-0 flex-1 select-none flex-col [-webkit-touch-callout:none]"
      onContextMenu={(event) => event.preventDefault()}
    >
      <Screen title={t.title} subtitle={t.subtitle}>
        <OneByOne>
          <div className="rounded-2xl border border-border bg-surface px-4 py-3.5">
            <h2 className="text-[17px] font-semibold">{t.card}</h2>
            {t.lines.map((line) => (
              <p key={line} className="mt-2 text-pretty text-[17px] leading-snug">
                {line}
              </p>
            ))}
          </div>
        </OneByOne>
      </Screen>
      <div className="flex shrink-0 touch-none flex-col items-center pb-[3dvh] pt-2">
        <div className="relative">
          <motion.button
            type="button"
            aria-hidden
            tabIndex={-1}
            className="relative flex h-[clamp(6.5rem,17dvh,9rem)] w-[clamp(6.5rem,17dvh,9rem)] cursor-pointer touch-none items-center justify-center rounded-full bg-accent-soft text-accent dark:text-[#a5b4fc]"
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
      </div>
      {flooding && (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
          <motion.div
            className="absolute bottom-[-81dvh] left-1/2 -ml-[100dvh] h-[200dvh] w-[200dvh] rounded-full bg-accent"
            initial={{ scale: 0.07, opacity: 0.5 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: FLOOD_MS / 1000 - 0.06, ease: "easeIn", opacity: { duration: 0.15 } }}
          />
        </div>
      )}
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

/* ── Done ────────────────────────────────────────────────────────────── */

const CONFETTI = ["#4f46e5", "#a5b4fc", "#10b981", "#f59e0b", "#7c75f0"];
/** Spread by the golden ratio: it looks random and is always the same. */
const PIECES = Array.from({ length: 44 }, (_, i) => {
  const spread = (n: number) => ((i + 1) * n) % 1;
  return {
    left: spread(0.618) * 100,
    width: 7 + spread(0.755) * 5,
    delay: spread(0.57) * 0.7,
    time: 1.9 + spread(0.35) * 1.3,
    drift: (spread(0.43) - 0.5) * 120,
    turn: 300 + spread(0.81) * 500,
    color: CONFETTI[i % CONFETTI.length],
  };
});

export function PactDoneScreen({ answers, next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.screens.pactDone;
  const still = useReducedMotion();
  return (
    <Screen
      title={withName(t.title, cleanName(answers.name ?? ""))}
      subtitle={t.subtitle}
      footer={<MainButton onClick={() => next()}>{o.continue}</MainButton>}
    >
      <motion.div
        className="flex flex-1 items-start pl-1 pt-10"
        initial={still ? false : { scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 220, damping: 14, delay: 0.15 }}
      >
        <GuideFigure gesture="cheer" />
      </motion.div>
      <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
        {/* What is left of the purple of the pact. */}
        <motion.div className="absolute inset-0 bg-accent" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.35 }} />
        {!still &&
          PIECES.map((piece, i) => (
            <motion.span
              key={i}
              className="absolute -top-5 block rounded-[2px]"
              style={{ left: `${piece.left}%`, width: piece.width, height: piece.width * 1.5, backgroundColor: piece.color }}
              initial={{ y: 0, x: 0, rotate: 0 }}
              animate={{ y: "110dvh", x: piece.drift, rotate: piece.turn }}
              transition={{ duration: piece.time, delay: 0.1 + piece.delay, ease: [0.3, 0.3, 0.7, 0.9] }}
            />
          ))}
      </div>
    </Screen>
  );
}
