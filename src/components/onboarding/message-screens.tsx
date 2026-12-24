"use client";

import { useEffect, useRef } from "react";
import { animate, motion, useReducedMotion } from "framer-motion";
import { CHALLENGE_COLORS, CHALLENGE_ICONS } from "@/components/challenges/challenge-icons";
import { useBeats } from "@/hooks/use-beats";
import { useDict, useLocale } from "@/lib/i18n";
import { hapticSuccess, hapticTap } from "@/lib/native";
import { cleanName, diagnose, type Brake } from "@/lib/onboarding";
import type { ChallengeType } from "@/types";
import { cn } from "@/utils/cn";
import { LEARN_PICTURES } from "./learn-pictures";
import { Beam, Enter, Lectern, Scene, SceneTitle, speechLength, Spoken, Struck, withName } from "./scene";
import type { ScreenProps } from "./steps";

const tap = () => void hapticTap();

/* ── What Eloq trains ────────────────────────────────────────────────── */

const LEARN_TIMES = [150, 650, 1050, 1450, 1850, 2300] as const;

export function LearnScreen({ next }: ScreenProps) {
  const t = useDict().onboarding.scenes.learn;
  const beats = useBeats("learn", LEARN_TIMES, (beat) => beat >= 2 && beat <= 5 && tap());
  const { beat, done } = beats;
  return (
    <Scene beats={beats} ready={beat >= 6} button={t.button} onNext={() => next()} picture={<TopLight on={beat >= 1} />}>
      <SceneTitle className="text-center">
        <Spoken text={t.title} on={beat >= 1} done={done} />
      </SceneTitle>
      <ul className="mt-6 flex flex-1 flex-col justify-evenly gap-5">
        {t.rows.map((row, i) => {
          const Picture = LEARN_PICTURES[i];
          const on = beat >= 2 + i;
          return (
            <li key={i}>
              <Enter on={on} className="flex items-start gap-4">
                <svg viewBox="0 0 52 52" aria-hidden className="mt-0.5 h-[clamp(3rem,7dvh,4rem)] w-[clamp(3rem,7dvh,4rem)] shrink-0 overflow-visible text-accent dark:text-[#a5b4fc]">
                  <Picture on={on} />
                </svg>
                <div className="min-w-0 flex-1">
                  <p className="text-[18px] font-bold leading-snug">{row.title}</p>
                  <p className="mt-0.5 text-pretty text-[clamp(15px,1.85dvh,16px)] leading-snug text-muted">{row.text}</p>
                </div>
              </Enter>
            </li>
          );
        })}
      </ul>
    </Scene>
  );
}

/** The spotlight, on the title, where the lectern doesn't fit. */
function TopLight({ on }: { on: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 h-48">
      <Beam light={on ? "on" : "off"} />
    </div>
  );
}

/* ── We heard you ────────────────────────────────────────────────────── */

const HEARD_TIMES = [250, 1150, 2400] as const;

export function HeardYouScreen({ answers, next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.scenes.heardYou;
  const beats = useBeats("heard_you", HEARD_TIMES, (beat) => beat === 2 && void hapticSuccess());
  const { beat, done } = beats;
  const brakes = answers.brakes ?? [];
  const title = withName(t.title, cleanName(answers.name ?? ""));
  const line = brakes[0] ? t.lines[brakes[0]] : "";
  const afterTitle = speechLength(title, 1.2);
  return (
    <Scene
      beats={beats}
      ready={beat >= 3}
      button={o.continue}
      onNext={() => next()}
      picture={<Lectern light={beat >= 1 ? "on" : "off"} listening={beat >= 1 && !done} className="h-[clamp(8rem,56dvh-10.5rem,20rem)]" />}
    >
      <div className="flex flex-1 flex-col justify-center pb-[4dvh] text-center">
        <SceneTitle className="text-[33px]">
          <Spoken text={title} on={beat >= 2} done={done} pace={1.2} />
        </SceneTitle>
        <p className="mt-5 text-balance text-[21px] font-medium leading-snug">
          <Spoken text={line} on={beat >= 2} done={done} after={afterTitle} pace={1.1} />
        </p>
        {brakes.length > 1 && (
          <p className="mt-4 text-balance text-[16px] leading-snug text-muted">
            <Spoken text={t.more} on={beat >= 2} done={done} after={afterTitle + speechLength(line, 1.1)} pace={0.8} />
          </p>
        )}
      </div>
    </Scene>
  );
}

/* ── What we'll work on ──────────────────────────────────────────────── */

const BRAKE_CHALLENGE: Record<Brake, ChallengeType> = {
  nerves: "improvise",
  fillers: "noFillers",
  start: "story",
  thread: "improvise",
  words: "explain",
  ending: "story",
  speech: "reading",
};

/** The title, up to seven brakes and, whatever their number, the button. */
const WORK_ON_TIMES = [150, 700, 1000, 1300, 1600, 1900, 2100, 2300, 2450] as const;

export function WorkOnScreen({ answers, next }: ScreenProps) {
  const d = useDict();
  const o = d.onboarding;
  const t = o.scenes.workOn;
  const brakes = answers.brakes ?? [];
  const beats = useBeats("work_on", WORK_ON_TIMES, (beat) => beat >= 2 && beat < 2 + brakes.length && tap());
  const { beat, done } = beats;
  return (
    <Scene
      beats={beats}
      ready={beat >= Math.min(brakes.length + 3, WORK_ON_TIMES.length)}
      button={o.continue}
      onNext={() => next()}
      picture={<TopLight on={beat >= 1} />}
    >
      <SceneTitle className="text-center">
        <Spoken text={t.title} on={beat >= 1} done={done} />
      </SceneTitle>
      <ul className="mt-6 flex flex-1 flex-col justify-evenly gap-6">
        {brakes.map((brake, i) => {
          const challenge = BRAKE_CHALLENGE[brake];
          const Icon = CHALLENGE_ICONS[challenge];
          const on = beat >= 2 + i;
          return (
            <li key={brake}>
              <p className={cn("text-[16px] font-medium transition-opacity duration-300", on ? "opacity-60" : "opacity-100")}>
                <Struck struck={on}>{o.brakes.options[brake].title}</Struck>
              </p>
              <motion.div
                initial={false}
                animate={on ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
                transition={on ? { type: "spring", stiffness: 240, damping: 20, delay: done ? 0 : 0.28 } : { duration: 0 }}
              >
                <p className="mt-0.5 text-balance text-[22px] font-bold leading-[1.2] tracking-tight">{t.goals[brake]}</p>
                <p className="mt-1.5 flex items-center gap-2 text-[15px] font-medium text-muted">
                  <Icon className="h-4.5 w-4.5 shrink-0" style={{ color: CHALLENGE_COLORS[challenge] }} />
                  {d.challenges.types[challenge].name}
                </p>
              </motion.div>
            </li>
          );
        })}
      </ul>
    </Scene>
  );
}

/* ── Did you know? ───────────────────────────────────────────────────── */

const KNOW_TIMES = [150, 550, 1150, 1750, 2400] as const;

export function DidYouKnowScreen({ next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.scenes.didYouKnow;
  const beats = useBeats("did_you_know", KNOW_TIMES, (beat) => beat >= 2 && beat <= 4 && tap());
  const { beat, done } = beats;
  return (
    <Scene beats={beats} ready={beat >= 5} button={o.continue} onNext={() => next()} picture={<TopLight on={beat >= 1} />}>
      <SceneTitle className="text-center text-[19px] font-semibold">{t.title}</SceneTitle>
      <div className="mt-3 flex flex-1 flex-col justify-evenly gap-4 text-center">
        {t.facts.map((fact, i) => {
          const on = beat >= 2 + i;
          return (
            <Enter key={i} on={on}>
              {fact.percent ? (
                <p className="text-[clamp(56px,11dvh,104px)] font-extrabold leading-[0.95] tracking-[-0.045em] tabular-nums">
                  <CountUp to={fact.percent} on={on} done={done} />
                </p>
              ) : (
                <p className="text-balance text-[clamp(28px,4.6dvh,42px)] font-extrabold leading-[1.05] tracking-tight">{fact.big}</p>
              )}
              <p className="mt-1 text-balance text-[clamp(15px,2dvh,17px)] font-medium leading-snug">{fact.text}</p>
              <p className="mt-1 text-balance text-[12.5px] leading-snug text-muted">{fact.source}</p>
            </Enter>
          );
        })}
      </div>
    </Scene>
  );
}

function CountUp({ to, on, done }: { to: number; on: boolean; done: boolean }) {
  const { locale } = useLocale();
  const still = useReducedMotion();
  const number = useRef<HTMLSpanElement>(null);
  const sign = locale === "en" ? "%" : "\u00a0%";
  useEffect(() => {
    const node = number.current;
    if (!node) return;
    if (done || still) {
      node.textContent = String(to);
      return;
    }
    if (!on) return;
    const count = animate(0, to, {
      duration: 1.2,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (value) => (node.textContent = String(Math.round(value))),
    });
    return () => count.stop();
  }, [to, on, done, still]);
  return (
    <>
      <span className="sr-only">{to + sign}</span>
      <span aria-hidden>
        <span ref={number}>0</span>
        <span className="text-[0.6em] tracking-normal">{sign}</span>
      </span>
    </>
  );
}

/* ── Fear is not just theirs ─────────────────────────────────────────── */

const FEAR_TIMES = [500, 800, 1100, 1350, 2450] as const;
/** The three of ten with a light on them, in the order it comes on. */
const LIT = [6, 1, 3];

export function FearReplyScreen({ next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.scenes.fearReply;
  const beats = useBeats("fear_reply", FEAR_TIMES, (beat) => beat <= 3 && tap());
  const { beat, done } = beats;
  return (
    <Scene
      beats={beats}
      ready={beat >= 5}
      button={o.continue}
      onNext={() => next()}
      picture={
        <div aria-hidden className="pointer-events-none mx-auto grid w-full max-w-[21rem] shrink-0 grid-cols-5 gap-x-3 gap-y-5 px-1 pt-[clamp(1.5rem,8dvh,5.5rem)]">
          {Array.from({ length: 10 }, (_, i) => (
            <Person key={i} lit={LIT.includes(i) && beat >= 1 + LIT.indexOf(i)} />
          ))}
        </div>
      }
    >
      <div className="flex flex-1 flex-col justify-center pb-[4dvh] text-center">
        <SceneTitle className="text-[36px]">
          <Spoken text={t.title} on={beat >= 4} done={done} pace={1.3} />
        </SceneTitle>
        <p className="mt-4 text-balance text-[18px] leading-normal">
          <Spoken text={t.text} on={beat >= 4} done={done} after={speechLength(t.title, 1.3)} pace={0.8} />
        </p>
        <p className="mt-4 text-balance text-[13px] leading-snug text-muted">{t.source}</p>
      </div>
    </Scene>
  );
}

function Person({ lit }: { lit: boolean }) {
  const shape = (
    <>
      <circle cx={24} cy={16} r={10} />
      <path d="M4 58c0-15 8.5-25 20-25s20 10 20 25z" />
    </>
  );
  return (
    <div className="relative">
      <motion.span
        className="scene-halo absolute -inset-x-[45%] -inset-y-[30%] -z-10"
        initial={false}
        animate={lit ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
        transition={{ duration: 0.45 }}
      />
      <svg viewBox="0 0 48 58" className="block w-full overflow-visible">
        <g className="fill-border dark:fill-white/14">{shape}</g>
        <motion.g
          className="fill-accent dark:fill-[#a5b4fc]"
          initial={false}
          animate={{ opacity: lit ? 1 : 0 }}
          transition={{ duration: 0.3 }}
        >
          {shape}
        </motion.g>
      </svg>
    </div>
  );
}

/* ── How you speak today, in a sentence ──────────────────────────────── */

const DIAGNOSIS_TIMES = [100, 1500, 2450] as const;

export function DiagnosisScreen({ answers, next }: ScreenProps) {
  const o = useDict().onboarding;
  const beats = useBeats("diagnosis", DIAGNOSIS_TIMES, (beat) => beat === 2 && void hapticSuccess());
  const { beat, done } = beats;
  const t = o.scenes.diagnosis[diagnose(answers)];
  const title = withName(t.title, cleanName(answers.name ?? ""));
  return (
    <Scene
      beats={beats}
      ready={beat >= 3}
      button={o.continue}
      onNext={() => next()}
      picture={
        <Lectern light={beat >= 1 ? "on" : "off"} sweep={beat >= 1 && !done} className="h-[clamp(8rem,56dvh-10.5rem,20rem)]" />
      }
    >
      <div className="flex flex-1 flex-col justify-center pb-[4dvh] text-center">
        <SceneTitle className="text-[32px]">
          <Spoken text={title} on={beat >= 2} done={done} pace={1.15} />
        </SceneTitle>
        <p className="mt-5 text-balance text-[18px] leading-normal text-muted">
          <Spoken text={t.text} on={beat >= 2} done={done} after={speechLength(title, 1.15)} pace={0.9} />
        </p>
      </div>
    </Scene>
  );
}

/* ── The method ──────────────────────────────────────────────────────── */

const METHOD_TIMES = [150, 550, 1000, 1450, 1900, 2350] as const;

export function MethodScreen({ next }: ScreenProps) {
  const t = useDict().onboarding.scenes.method;
  const beats = useBeats("method", METHOD_TIMES, (beat) => beat >= 2 && beat <= 5 && tap());
  const { beat, done } = beats;
  return (
    <Scene beats={beats} ready={beat >= 6} button={t.button} onNext={() => next()} picture={<TopLight on={beat >= 1} />}>
      <SceneTitle className="text-center text-[33px]">
        <Spoken text={t.title} on={beat >= 1} done={done} />
      </SceneTitle>
      <ol className="mt-7 flex flex-1 flex-col">
        {t.steps.map((item, i) => {
          const on = beat >= 2 + i;
          const last = i === t.steps.length - 1;
          return (
            <li key={i} className={cn("relative flex max-h-36 gap-4", !last && "flex-1")}>
              {!last && (
                <span aria-hidden className="absolute bottom-0 left-[1.125rem] top-9 -ml-[1.5px] w-[3px] bg-border">
                  <motion.span
                    className="absolute inset-0 origin-top bg-accent"
                    initial={false}
                    animate={{ scaleY: beat >= 3 + i ? 1 : 0 }}
                    transition={{ duration: beat >= 3 + i ? 0.3 : 0, ease: "easeOut" }}
                  />
                </span>
              )}
              <span aria-hidden className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-border text-[16px] font-bold text-muted">
                {i + 1}
                <motion.span
                  className="absolute inset-0 flex items-center justify-center rounded-full bg-accent text-white"
                  initial={false}
                  animate={on ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.4 }}
                  transition={on ? { type: "spring", stiffness: 380, damping: 17, delay: i && !done ? 0.12 : 0 } : { duration: 0 }}
                >
                  {i + 1}
                </motion.span>
              </span>
              <Enter on={on} className={cn("min-w-0 flex-1 pt-1", !last && "pb-[clamp(1.1rem,3.4dvh,2.2rem)]")}>
                <p className="text-[19px] font-bold leading-snug">{item.title}</p>
                <p className="mt-0.5 text-pretty text-[16px] leading-snug text-muted">{item.text}</p>
              </Enter>
            </li>
          );
        })}
      </ol>
    </Scene>
  );
}
