"use client";

import {
  AudioLines,
  Brain,
  ChartNoAxesColumn,
  Clock,
  Flag,
  Handshake,
  HeartPulse,
  Lightbulb,
  Mic,
  Play,
  Route,
  Star,
  TextQuote,
  Timer,
  Volume2,
  type LucideIcon,
} from "lucide-react";
import { useDict } from "@/lib/i18n";
import { cleanName, diagnose, type Brake } from "@/lib/onboarding";
import { GuideScreen } from "./guide";
import type { ScreenProps } from "./steps";
import { Card, MainButton, OneByOne, Screen, withName } from "./ui";

/* ── What the guide says ─────────────────────────────────────────────── */

export function ReliefScreen({ next }: ScreenProps) {
  const t = useDict().onboarding.screens.relief;
  return <GuideScreen title={t.title} text={t.text} gesture="hello" next={next} />;
}

/** What they were waiting to hear about the first brake they marked. */
export function ForYouScreen({ answers, next }: ScreenProps) {
  const t = useDict().onboarding.screens.forYou;
  const [first = "nerves", ...others] = answers.brakes ?? [];
  return (
    <GuideScreen
      title={withName(t.title, cleanName(answers.name ?? ""))}
      text={others.length > 0 ? `${t.lines[first]} ${t.more}` : t.lines[first]}
      gesture="point"
      next={next}
    />
  );
}

export function DiagnosisScreen({ answers, next }: ScreenProps) {
  const t = useDict().onboarding.screens.diagnosis[diagnose(answers)];
  return <GuideScreen title={withName(t.title, cleanName(answers.name ?? ""))} text={t.text} gesture="thumb" next={next} />;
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

const BRAKE_ICONS: Record<Brake, LucideIcon> = {
  nerves: HeartPulse,
  fillers: Timer,
  start: Play,
  thread: Route,
  words: Brain,
  ending: Flag,
  speech: Volume2,
};

export function WorkOnScreen({ answers, next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.screens.workOn;
  return (
    <Screen title={t.title} footer={<MainButton onClick={() => next()}>{o.continue}</MainButton>}>
      <OneByOne>
        {(answers.brakes ?? []).map((brake) => (
          <Card key={brake} icon={BRAKE_ICONS[brake]} label={t.goals[brake]} />
        ))}
      </OneByOne>
    </Screen>
  );
}

const METHOD_ICONS = [Clock, Star, Mic, ChartNoAxesColumn];

export function MethodScreen({ next }: ScreenProps) {
  const t = useDict().onboarding.screens.method;
  return (
    <Screen title={t.title} footer={<MainButton onClick={() => next()}>{t.button}</MainButton>}>
      <OneByOne>
        {t.steps.map((item, i) => (
          <Card key={item.title} icon={METHOD_ICONS[i]} label={item.title} line={item.text} />
        ))}
      </OneByOne>
    </Screen>
  );
}

/** Every figure has a study behind it: don't change them. */
export function DidYouKnowScreen({ next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.screens.didYouKnow;
  return (
    <Screen title={t.title} subtitle={t.subtitle} footer={<MainButton onClick={() => next()}>{o.continue}</MainButton>}>
      <OneByOne className="space-y-2.5">
        {t.facts.map((fact) => (
          <div key={fact.percent} className="flex overflow-hidden rounded-2xl border border-border bg-surface">
            <p className="flex w-[5.6em] shrink-0 items-center justify-center bg-accent-soft text-accent dark:text-[#a5b4fc]">
              <span className="whitespace-nowrap text-[30px] font-bold tracking-tight">
                {fact.percent}
                <span className="text-[18px]">&nbsp;%</span>
              </span>
            </p>
            <div className="min-w-0 flex-1 px-3.5 py-3">
              <p className="text-pretty text-[16px] font-medium leading-snug">{fact.text}</p>
              <p className="mt-1 text-[13px] leading-snug text-muted">{fact.source}</p>
            </div>
          </div>
        ))}
      </OneByOne>
    </Screen>
  );
}
