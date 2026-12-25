"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { useDict } from "@/lib/i18n";
import { cleanName } from "@/lib/onboarding";
import { estimateRadar, RADAR_KEYS, readRadar } from "@/lib/radar";
import { StartRadar } from "./start-radar";
import type { ScreenProps } from "./steps";
import { LogoReply, MainButton, Screen, withName } from "./ui";

/* ── The estimated radar ─────────────────────────────────────────────── */

export function RadarScreen({ answers, next }: ScreenProps) {
  const d = useDict();
  const o = d.onboarding;
  const t = o.screens.radar;
  const names = d.challenges.radar.points;
  const radar = estimateRadar(answers);
  const { start } = readRadar(radar, answers.brakes);
  return (
    <Screen
      top
      title={withName(t.title, cleanName(answers.name ?? ""))}
      subtitle={t.subtitle}
      footer={<MainButton onClick={() => next()}>{o.continue}</MainButton>}
    >
      <StartRadar radar={radar} />
      <p className="text-balance text-center text-[14px] leading-snug text-muted">{t.real}</p>
      <LogoReply follows={false}>{t.reply.replace("{point}", names[start].toLowerCase())}</LogoReply>
      <details className="group mt-4 rounded-2xl border border-border bg-surface shadow-[0_2px_8px_rgba(17,17,19,0.05)]">
        <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 px-4 text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
          {t.what}
          <ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-muted group-open:rotate-180" />
        </summary>
        <ul className="divide-y divide-border px-4 pb-2">
          {RADAR_KEYS.map((key) => (
            <li key={key} className="py-2.5">
              <p className="text-[15px] font-semibold">{names[key]}</p>
              <p className="text-pretty text-[15px] leading-snug text-muted">{t.measures[key]}</p>
            </li>
          ))}
        </ul>
      </details>
    </Screen>
  );
}

/* ── What changes with practice ──────────────────────────────────────── */

/** Drawn from left to right by a window that slides open: only positions
 *  move. It is a little bigger than the drawing, not to cut the ends. */
function Drawn({ children }: { children: React.ReactNode }) {
  const still = useReducedMotion();
  const transition = { duration: 0.9, delay: 0.1, ease: "linear" as const };
  return (
    <motion.div className="absolute -inset-3 overflow-hidden" initial={still ? false : { x: "-100%" }} animate={{ x: "0%" }} transition={transition}>
      <motion.div className="absolute inset-0 p-3" initial={still ? false : { x: "100%" }} animate={{ x: "0%" }} transition={transition}>
        {children}
      </motion.div>
    </motion.div>
  );
}

const WITHOUT = "M0 160C26 164 42 142 72 144S112 163 140 160S186 132 214 135S262 156 286 150S310 142 320 139";
const WITH_ELOQ = "M0 158C62 156 104 120 150 84S252 22 320 14";

/** What comes in with a little jump, once the lines are drawn. */
function Pop({ delay, className, style, children }: { delay: number; className: string; style?: React.CSSProperties; children?: React.ReactNode }) {
  const still = useReducedMotion();
  return (
    <motion.span
      className={className}
      style={style}
      initial={still ? false : { opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 18, delay }}
    >
      {children}
    </motion.span>
  );
}

/** Where each date falls, to scale, and how high the line is there. */
const MARKS = [
  [33.3, 65.1],
  [66.7, 24.8],
  [100, 7.8],
];

export function CurveScreen({ next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.screens.curve;
  return (
    <Screen top title={t.title} subtitle={t.subtitle} footer={<MainButton onClick={() => next()}>{o.continue}</MainButton>}>
      <div className="rounded-3xl border border-border bg-surface px-4 pb-3.5 pt-3.5 shadow-[0_2px_8px_rgba(17,17,19,0.05)]">
        <p className="text-[17px] font-semibold">{t.level}</p>
        <div aria-hidden>
          <div className="relative mr-2 mt-[2.4em] h-[clamp(7rem,19.5dvh,11rem)]">
            {[0, 33.3, 66.6].map((top) => (
              <div key={top} className="absolute inset-x-0 border-t border-border" style={{ top: `${top}%` }} />
            ))}
            <div className="absolute inset-x-0 bottom-0 border-b-[1.5px] border-foreground/60" />
            <Drawn>
              <svg viewBox="0 0 320 180" preserveAspectRatio="none" className="h-full w-full overflow-visible">
                <path d={`${WITH_ELOQ}V180H0Z`} className="fill-accent/14 dark:fill-[#818cf8]/20" />
                <path d={`${WITHOUT}V180H0Z`} className="fill-danger/14" />
                <path d={WITHOUT} className="fill-none stroke-danger" strokeWidth={3} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                <path d={WITH_ELOQ} className="fill-none stroke-accent" strokeWidth={4} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
            </Drawn>
            {MARKS.map(([left, top]) => (
              <Pop
                key={left}
                delay={0.1 + left * 0.009}
                className="absolute -ml-[7px] -mt-[7px] h-3.5 w-3.5 rounded-full border-[3px] border-accent bg-surface"
                style={{ left: `${left}%`, top: `${top}%` }}
              />
            ))}
            <Pop delay={0.95} className="absolute -ml-1.5 -mt-1.5 h-3 w-3 rounded-full bg-danger" style={{ left: "100%", top: "77.2%" }} />
            <Pop delay={1.05} className="absolute -right-2 bottom-[calc(92.2%+13px)] rounded-full bg-accent px-3 py-1 text-[14px] font-semibold leading-snug text-white">
              {t.withEloq}
            </Pop>
            <Pop
              delay={1.05}
              className="absolute -right-2 bottom-[calc(22.8%+12px)] rounded-full bg-[#fee2e2] px-3 py-1 text-[14px] font-semibold leading-snug text-[#b91c1c] dark:bg-[#450a0a] dark:text-[#fca5a5]"
            >
              {t.without}
            </Pop>
          </div>
          {/* The same dates as in the list, each under its dot. */}
          <p className="mt-2 flex justify-between gap-1 whitespace-nowrap text-[13px] text-muted">
            <span className="min-w-[3.1em]">{t.today}</span>
            {t.days.map(({ day }) => (
              <span key={day}>{day}</span>
            ))}
          </p>
        </div>
        <p className="sr-only">{t.described}</p>
        <p className="mt-2.5 text-[13px] leading-snug text-muted">{t.note}</p>
      </div>
      <h2 className="mt-5 text-[18px] font-semibold">{t.ahead}</h2>
      <ul className="mt-1 divide-y divide-border">
        {t.days.map((item) => (
          <li key={item.day} className="flex items-baseline gap-3 py-2.5">
            <span className="min-w-[4.9em] shrink-0 whitespace-nowrap text-[15px] font-bold text-accent dark:text-[#a5b4fc]">{item.day}</span>
            <span className="text-pretty text-[clamp(15.5px,4.3vw,17px)] font-medium leading-snug">{item.text}</span>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
