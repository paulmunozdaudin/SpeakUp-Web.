"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type PanInfo } from "framer-motion";
import { Pointer } from "lucide-react";
import { EloqMark } from "@/components/ui/eloq-mark";
import { useDict, useLocale } from "@/lib/i18n";
import { hapticTap } from "@/lib/native";
import { cleanName } from "@/lib/onboarding";
import { soundPaper } from "@/lib/sounds";
import { cn } from "@/utils/cn";
import type { ScreenProps } from "./steps";
import { MainButton, Screen, Title } from "./ui";

/** The grain of the paper, very soft. */
const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.55' numOctaves='3' seed='4' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .35  0 0 0 0 .33  0 0 0 0 .45  0 0 0 .55 -.2'/></filter><rect width='220' height='220' filter='url(%23n)' opacity='.42'/></svg>\")";

/** How far the finger slides up to take the whole letter out. */
const SLIDE = 230;
/** What is seen of the envelope under the letter, once out: less, down to
 *  the last line with who it is for, where there is no room. */
const UNDER = 77;
const UNDER_MIN = 60;
/** Over the letter and under the envelope, with what they turn. */
const TOP = 12;
const BOTTOM = 14;
/** The letter gets smaller to be seen whole, but not less than this: from
 *  there on (huge letters), it scrolls inside. */
const SMALLEST = 0.8;

const between = (value: number, from: number, to: number) => Math.min(1, Math.max(0, (value - from) / (to - from)));

/** A letter from whoever is reading, a year from today: the three things of
 *  the first screens, already won. It comes out of its envelope as the finger
 *  slides up, and goes back in if it is let go too soon; a tap takes it out
 *  too. Out, it goes up to the top, over the title, to be read whole. */
export function LetterScreen({ answers, next }: ScreenProps) {
  const t = useDict().onboarding.screens.letter;
  const { locale } = useLocale();
  const still = useReducedMotion();
  const [opened, setOpened] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const envelope = useRef<HTMLDivElement>(null);
  const name = cleanName(answers.name ?? "");
  const to = name ? t.to.replace("{name}", name) : t.toSelf;
  // Whoever would rather not say it writes to themselves: "Hola, Yo:".
  const who = name || t.self;
  const [inAYear] = useState(() => {
    const date = new Date();
    date.setFullYear(date.getFullYear() + 1);
    return date;
  });

  /** How much of the letter is out, from 0 to 1, and, once it is, how much of
   *  it has been laid over the envelope. */
  const out = useMotionValue(0);
  const laid = useMotionValue(0);
  /** Where the letter and the envelope go, closed and open, from the top of
   *  the box. */
  const places = useMotionValue({ height: 0, tall: 0, scale: 1, closed: { letter: 0, envelope: 0 }, open: { letter: 0, envelope: 0 } });
  useLayoutEffect(() => {
    const [all, letter, below] = [box.current, page.current, envelope.current];
    const area = all?.closest(".overflow-hidden");
    if (!all || !area || !letter || !below) return;
    const measure = () => {
      const room = area.clientHeight - TOP - BOTTOM;
      letter.style.maxHeight = `${(room - UNDER_MIN) / SMALLEST}px`;
      const height = letter.offsetHeight;
      const tall = below.offsetHeight;
      const under = Math.min(UNDER, Math.max(UNDER_MIN, room - height));
      const scale = Math.min(1, (room - under) / height);
      const start = area.getBoundingClientRect().top - all.getBoundingClientRect().top + TOP;
      const middle = Math.max(0, (all.offsetHeight - tall) / 2 - 36);
      places.set({
        height,
        tall,
        scale,
        closed: { letter: middle + tall * 0.1, envelope: middle },
        open: { letter: start, envelope: start + height * scale + under - tall },
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(all);
    observer.observe(letter);
    return () => observer.disconnect();
  }, [places]);

  /** From closed to open: the envelope is opened first. */
  const way = () => between(out.get(), 0.15, 1);
  const mix = (from: number, to: number) => from + (to - from) * way();
  const envelopeY = useTransform(() => mix(places.get().closed.envelope, places.get().open.envelope));
  const envelopeTurn = useTransform(() => 4 * laid.get());
  const letterY = useTransform(() => mix(places.get().closed.letter, places.get().open.letter));
  const letterScale = useTransform(() => mix(Math.min(0.9, places.get().scale), places.get().scale));
  const letterTurn = useTransform(() => -1.6 * laid.get());
  // What is still inside doesn't show under the envelope.
  const letterCut = useTransform(() => {
    const { height, tall } = places.get();
    const scale = letterScale.get();
    const inside = (letterY.get() + height * scale - (envelopeY.get() + tall - 14)) / scale;
    return `inset(-60px -60px ${inside > 0 ? inside : -60}px -60px)`;
  });
  const heading = useTransform(() => 1 - between(out.get(), 0.3, 0.8));
  const front = useTransform(() => 1 - laid.get());
  // The flap turns up and stays behind the letter.
  const flap = useTransform(() => 1 - 2 * between(out.get(), 0, 0.3));
  const flapLayer = useTransform(() => (out.get() < 0.15 ? 4 : 1));
  const seal = useTransform(() => 1 - between(out.get(), 0.02, 0.12));
  const hint = useTransform(() => 1 - between(out.get(), 0, 0.12));

  // The flap gives way.
  useMotionValueEvent(out, "change", (now) => {
    const before = out.getPrevious() ?? 0;
    if (before < 0.15 && now >= 0.15 && now < 1) {
      void hapticTap();
      soundPaper();
    }
  });

  const moving = useRef<{ stop: () => void } | null>(null);
  const slid = useRef(false);
  useEffect(() => () => moving.current?.stop(), []);

  /** All of it is out: it is laid over the envelope, to be read. */
  function finish() {
    if (opened) return;
    out.set(1);
    void hapticTap("Medium");
    setOpened(true);
    moving.current = animate(laid, 1, { duration: still ? 0 : 0.45, ease: "easeOut" });
  }

  function takeOut() {
    if (opened) return;
    moving.current?.stop();
    if (still) return finish();
    moving.current = animate(out, 1, { duration: 0.35 + 0.75 * (1 - out.get()), ease: [0.35, 0, 0.2, 1], onComplete: finish });
  }

  function slide(_: unknown, { offset }: PanInfo) {
    if (opened || still) return;
    moving.current?.stop();
    slid.current = true;
    const next = Math.min(1, Math.max(0, -offset.y / SLIDE));
    if (next === 1) finish();
    else out.set(next);
  }

  function letGo(_: unknown, { velocity, offset }: PanInfo) {
    if (opened) return;
    if (still ? offset.y < -40 : out.get() > 0.4 || (out.get() > 0.08 && velocity.y < -350)) takeOut();
    else moving.current = animate(out, 0, { duration: 0.35, ease: "easeOut" });
  }

  // Read out as soon as it is open.
  useEffect(() => {
    if (opened) page.current?.focus({ preventScroll: true });
  }, [opened]);

  return (
    <Screen
      fixed
      fades={false}
      header={
        <motion.div style={{ opacity: heading }}>
          <Title title={t.title} />
        </motion.div>
      }
      footer={
        <MainButton disabled={!opened} onClick={() => next()}>
          {t.button}
        </MainButton>
      }
    >
      <div ref={box} className="absolute inset-0 isolate">
        <motion.div ref={envelope} aria-hidden className="absolute inset-x-0 top-0" style={{ y: envelopeY, rotate: envelopeTurn }}>
          <Envelope name={to} part="back" />
        </motion.div>
        <motion.div aria-hidden className="absolute inset-x-0 top-0" style={{ y: envelopeY, rotate: envelopeTurn, zIndex: flapLayer }}>
          <motion.div className="origin-top" style={{ scaleY: flap, opacity: front }}>
            <Envelope name={to} part="flap" />
          </motion.div>
          <motion.span
            className="absolute left-1/2 top-[53%] -ml-8 -mt-8 flex h-16 w-16 items-center justify-center rounded-full border-[5px] border-[#e0e3ff] bg-white shadow-[0_4px_10px_rgba(49,46,129,0.35)]"
            style={{ opacity: seal, scale: seal }}
          >
            <EloqMark size={38} />
          </motion.span>
        </motion.div>
        <motion.div
          ref={page}
          tabIndex={-1}
          aria-hidden={!opened}
          // Paper is white also when everything else is dark.
          className="absolute inset-x-1.5 top-0 z-[2] origin-top overflow-y-auto rounded-[3px] bg-[#fdfdfb] px-5 pb-4 pt-4 text-[16px] leading-[1.45] text-[#18181b] shadow-[0_1px_2px_rgba(30,27,75,0.18),0_22px_44px_-18px_rgba(30,27,75,0.5)] outline-none!"
          style={{ backgroundImage: GRAIN, y: letterY, scale: letterScale, rotate: letterTurn, clipPath: letterCut }}
        >
          <p className="text-right text-[13px] text-[#71717a]">{inAYear.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })}</p>
          <p className="mt-1.5 text-[18px] font-bold">{t.hello.replace("{name}", who)}</p>
          {[t.me, t.story, t.thanks].map((text) => (
            <p key={text} className="mt-3.5 text-pretty">
              {text}
            </p>
          ))}
          <p className="mt-4 text-balance text-right text-[17px] font-bold">{t.signed.replace("{name}", who)}</p>
        </motion.div>
        <motion.div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-[3]" style={{ y: envelopeY, rotate: envelopeTurn, opacity: front }}>
          <Envelope name={to} part="front" />
        </motion.div>
        {!opened && (
          <>
            <motion.div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-[5]" style={{ y: envelopeY, opacity: hint }}>
              <div className="relative aspect-[340/226]">
                <motion.span
                  className="absolute bottom-[-16%] right-[14%] text-foreground"
                  animate={still ? {} : { y: [0, 0, -78, -78], opacity: [0, 1, 1, 0] }}
                  transition={{ duration: 1.9, times: [0, 0.2, 0.75, 1], repeat: Infinity, repeatDelay: 0.3, ease: "easeInOut" }}
                >
                  <Pointer className="h-12 w-12 fill-background" strokeWidth={1.6} />
                </motion.span>
                <span className="absolute inset-x-0 top-full mt-12 block text-center text-[16px] text-muted">{t.hint}</span>
              </div>
            </motion.div>
            {/* The finger goes anywhere under the title. */}
            <motion.button
              type="button"
              aria-label={`${to}. ${t.hint}`}
              className="absolute -inset-x-5 -top-5 bottom-0 z-[6] cursor-pointer touch-none select-none"
              onPanStart={() => (slid.current = true)}
              onPan={slide}
              onPanEnd={letGo}
              onPointerDown={() => (slid.current = false)}
              onClick={() => {
                if (!slid.current) takeOut();
                slid.current = false;
              }}
            />
          </>
        )}
      </div>
    </Screen>
  );
}

/** Drawn in three: the letter goes between the back and the front, and the
 *  flap turns. */
function Envelope({ name, part }: { name: string; part: "back" | "front" | "flap" }) {
  const id = useId();
  return (
    <span className="relative block">
      <svg viewBox="0 0 340 226" aria-hidden className={cn("block w-full overflow-visible", part === "back" && "drop-shadow-[0_14px_20px_rgba(67,56,202,0.28)]")}>
        <defs>
          <linearGradient id={`${id}-side`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8d87f4" />
            <stop offset="1" stopColor="#7a73ec" />
          </linearGradient>
          <linearGradient id={`${id}-low`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#b3aefc" />
            <stop offset="1" stopColor="#9a94f8" />
          </linearGradient>
          <linearGradient id={`${id}-top`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a29cf9" />
            <stop offset="1" stopColor="#b7b2fd" />
          </linearGradient>
          <filter id={`${id}-shade`} x="-20%" y="-20%" width="140%" height="150%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#312e81" floodOpacity=".38" />
          </filter>
          <clipPath id={`${id}-shape`}>
            <rect width="340" height="226" rx="10" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id}-shape)`}>
          {part === "back" && <rect width="340" height="226" fill="#4f48c9" />}
          {part !== "flap" && (
            <>
              <path d="M-4-4 172 118-4 232Z" fill={`url(#${id}-side)`} />
              <path d="M344-4 168 118 344 232Z" fill={`url(#${id}-side)`} />
              <path d="M-6 236 156 112a22 22 0 0 1 28 0L346 236Z" fill={`url(#${id}-low)`} filter={`url(#${id}-shade)`} />
            </>
          )}
          {part === "flap" && <path d="M-6-10H346L186 124a24 24 0 0 1-32 0Z" fill={`url(#${id}-top)`} filter={`url(#${id}-shade)`} />}
        </g>
      </svg>
      {part !== "flap" && (
        <span className="absolute inset-x-6 bottom-[3%] top-[69%] flex items-center justify-center text-balance text-center text-[17px] font-semibold leading-[1.15] text-[#1e1b4b]">
          {name}
        </span>
      )}
    </span>
  );
}
