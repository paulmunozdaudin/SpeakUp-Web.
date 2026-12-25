"use client";

import {
  AudioLines,
  Brain,
  Flag,
  Handshake,
  HeartPulse,
  Lightbulb,
  Megaphone,
  Play,
  Route,
  TextQuote,
  Timer,
  Volume2,
  type LucideIcon,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useDict } from "@/lib/i18n";
import { cleanName, diagnose, type Brake } from "@/lib/onboarding";
import type { ScreenProps } from "./steps";
import { Dial, MendedPictures, TogetherPicture, TopicsPicture } from "./pictures";
import { Card, MainButton, OneByOne, Screen, Title, withName } from "./ui";

/* ── What Eloq says ──────────────────────────────────────────────────── */

/** What has just been broken comes back, whole and in colour. */
export function ReliefScreen({ next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.screens.relief;
  return (
    <Screen footer={<MainButton onClick={() => next()}>{o.continue}</MainButton>}>
      <MendedPictures />
      <div className="mt-10 text-center">
        <Title title={t.title} subtitle={t.text} />
      </div>
    </Screen>
  );
}

/** They and Eloq, side by side, and what they were waiting to hear about the
 *  first brake they marked. */
export function ForYouScreen({ answers, next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.screens.forYou;
  const name = cleanName(answers.name ?? "");
  const [first = "nerves", ...others] = answers.brakes ?? [];
  return (
    <Screen footer={<MainButton onClick={() => next()}>{o.continue}</MainButton>}>
      <TogetherPicture name={name} />
      <div className="mt-10 text-center">
        <Title title={withName(t.title, name)} subtitle={others.length > 0 ? `${t.lines[first]} ${t.more}` : t.lines[first]} />
      </div>
    </Screen>
  );
}

/** What they have just told, turned into what they get, and what is in Eloq
 *  for it. */
export function DiagnosisScreen({ answers, next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.screens.diagnosis[diagnose(answers)];
  return (
    <Screen footer={<MainButton onClick={() => next()}>{o.continue}</MainButton>}>
      <TopicsPicture labels={o.habits.topics} />
      <div className="mt-11 text-center">
        <Title title={withName(t.title, cleanName(answers.name ?? ""))} subtitle={t.text} />
      </div>
    </Screen>
  );
}

/* ── Cards that tell something ───────────────────────────────────────── */

const LEARN_ICONS = [Lightbulb, AudioLines, TextQuote, Handshake];

export function LearnScreen({ next }: ScreenProps) {
  const t = useDict().onboarding.screens.learn;
  return (
    <Screen title={t.title} footer={<MainButton onClick={() => next()}>{t.button}</MainButton>}>
      <OneByOne>
        {t.rows.map((row, i) => (
          <Card key={row.title} icon={LEARN_ICONS[i]} label={row.title} line={row.text} />
        ))}
      </OneByOne>
    </Screen>
  );
}

export const BRAKE_ICONS: Record<Brake, LucideIcon> = {
  nerves: HeartPulse,
  fillers: Timer,
  start: Play,
  thread: Route,
  words: Brain,
  ending: Flag,
  speech: Volume2,
};

/** One card for each brake they marked, with what they will get, and one that
 *  is always there: with a single brake it looked like little. */
export function WorkOnScreen({ answers, next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.screens.workOn;
  return (
    <Screen top title={t.title} footer={<MainButton onClick={() => next()}>{o.continue}</MainButton>}>
      <OneByOne className="space-y-3">
        {[...(answers.brakes ?? []), "always" as const].map((brake) => {
          const Icon = brake === "always" ? Megaphone : BRAKE_ICONS[brake];
          return (
            <div key={brake} className="flex items-start gap-3 rounded-2xl border border-border bg-surface px-4 py-3.5 shadow-[0_2px_8px_rgba(17,17,19,0.05)]">
              <span aria-hidden className="mt-[-1px] flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent dark:text-[#a5b4fc]">
                <Icon className="h-4 w-4" strokeWidth={2.4} />
              </span>
              <p className="min-w-0 flex-1 text-pretty text-[17px] font-semibold leading-snug">{brake === "always" ? t.always : t.goals[brake]}</p>
            </div>
          );
        })}
      </OneByOne>
    </Screen>
  );
}

/** The steps, numbered, with a line that joins them. */
export function MethodScreen({ next }: ScreenProps) {
  const t = useDict().onboarding.screens.method;
  const still = useReducedMotion();
  return (
    <Screen top title={t.title} footer={<MainButton onClick={() => next()}>{t.button}</MainButton>}>
      <ol className="pt-1">
        {t.steps.map((step, i) => (
          <motion.li
            key={step.title}
            className="relative flex gap-4 pb-[clamp(1rem,2.8dvh,1.5rem)] last:pb-0"
            initial={still ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: i * 0.18, ease: "easeOut" }}
          >
            {i < t.steps.length - 1 && <span aria-hidden className="absolute bottom-1 left-[15px] top-10 w-[2.5px] rounded-full bg-border dark:bg-white/15" />}
            <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-[16px] font-bold text-white">
              {i + 1}
            </span>
            <span className="min-w-0 flex-1 pt-0.5">
              <span className="block text-[19px] font-semibold leading-snug">{step.title}</span>
              <span className="mt-1 block text-pretty text-[16px] leading-snug text-muted">{step.text}</span>
            </span>
          </motion.li>
        ))}
      </ol>
    </Screen>
  );
}

/** Every figure has a study behind it: don't change them. The last one, in
 *  orange, is what is missing. */
export function DidYouKnowScreen({ next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.screens.didYouKnow;
  return (
    <Screen top title={t.title} subtitle={t.subtitle} footer={<MainButton onClick={() => next()}>{o.continue}</MainButton>}>
      <OneByOne className="space-y-3">
        {t.facts.map((fact, i) => (
          <div
            key={fact.percent}
            className="flex items-center gap-4 rounded-2xl border border-border bg-surface px-4 py-[clamp(0.625rem,1.64dvh,0.875rem)] shadow-[0_2px_8px_rgba(17,17,19,0.05)]"
          >
            <Dial percent={fact.percent} scarce={i === t.facts.length - 1} delay={0.25 + i * 0.35} />
            <div className="min-w-0 flex-1">
              <p className="text-pretty text-[clamp(16px,2dvh,17px)] font-semibold leading-snug">{fact.text}</p>
              <p className="mt-1 text-[13px] leading-snug text-muted">{fact.source}</p>
            </div>
          </div>
        ))}
      </OneByOne>
    </Screen>
  );
}
