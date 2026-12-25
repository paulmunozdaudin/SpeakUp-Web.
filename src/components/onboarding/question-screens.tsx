"use client";

import {
  Briefcase,
  Ellipsis,
  Globe,
  GraduationCap,
  MessageCircle,
  Presentation,
  Rocket,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import { isMeasuring, setUserProperty } from "@/lib/analytics";
import { useDict } from "@/lib/i18n";
import { isAndroidApp } from "@/lib/native";
import {
  AGES,
  BRAKES,
  GAZES,
  GENDERS,
  HEARD_FROM,
  HOW_OFTEN,
  RHYTHMS,
  type Age,
  type FormAnswers,
  type Gender,
  type Goal,
  type HeardFrom,
} from "@/lib/onboarding";
import { InstagramIcon, TikTokIcon, YouTubeIcon } from "./brand-icons";
import { BRAKE_ICONS } from "./message-screens";
import type { ScreenProps } from "./steps";
import { LogoReply, MainButton, OneByOne, Option, Screen } from "./ui";

/** In the order they were marked. */
function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/** The quick questions, 12 to 18, the age, how they identify and the pace: the answers
 *  right under the title, with no pictures, and what Eloq says just below. */
function QuickQuestion({
  title,
  subtitle,
  options,
  selected,
  reply,
  onSelect,
  onNext,
}: {
  title: string;
  subtitle?: string;
  options: { value: string; label: string; line?: string }[];
  selected: string | undefined;
  reply?: string;
  onSelect: (value: string) => void;
  onNext: () => void;
}) {
  const o = useDict().onboarding;
  // Seven answers go lower, so they all fit with what Eloq says below.
  const many = options.length > 5;
  return (
    <Screen
      top
      title={title}
      subtitle={subtitle}
      footer={
        <MainButton disabled={!selected} onClick={onNext}>
          {o.continue}
        </MainButton>
      }
    >
      <OneByOne className={many ? "space-y-2" : "space-y-3"}>
        {options.map(({ value, label, line }) => (
          <Option
            key={value}
            raised={many ? "low" : "tall"}
            label={label}
            line={line}
            selected={selected === value}
            onSelect={() => {
              onSelect(value);
            }}
          />
        ))}
      </OneByOne>
      <LogoReply>{reply ?? ""}</LogoReply>
    </Screen>
  );
}

/* ── Where they come from ────────────────────────────────────────────── */

const HEARD_FROM_ICONS: Record<HeardFrom, React.ComponentProps<typeof Option>["icon"]> = {
  instagram: InstagramIcon,
  tiktok: TikTokIcon,
  youtube: YouTubeIcon,
  friend: Users,
  store_search: Smartphone,
  web_search: Globe,
  ai: Sparkles,
  other: Ellipsis,
};

export function HeardFromScreen({ answers, update, next }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.heardFrom;
  const { heardFrom } = answers;
  return (
    <Screen
      title={t.title}
      footer={
        <MainButton
          disabled={!heardFrom}
          onClick={() => {
            if (heardFrom && isMeasuring()) setUserProperty("heard_from", heardFrom);
            next();
          }}
        >
          {o.continue}
        </MainButton>
      }
    >
      <OneByOne>
        {HEARD_FROM.map((value) => (
          <Option
            key={value}
            icon={HEARD_FROM_ICONS[value]}
            label={value === "store_search" && isAndroidApp() ? t.googlePlay : t.options[value]}
            selected={heardFrom === value}
            onSelect={() => {
              update({ heardFrom: value });
            }}
          />
        ))}
      </OneByOne>
    </Screen>
  );
}

/* ── Several answers ─────────────────────────────────────────────────── */

export function BrakesScreen({ answers, update, next, saves }: ScreenProps) {
  const o = useDict().onboarding;
  const brakes = answers.brakes ?? [];
  return (
    <Screen
      title={o.brakes.title}
      subtitle={o.brakes.subtitle}
      footer={
        <MainButton disabled={brakes.length === 0} onClick={() => next()}>
          {saves ? o.save : o.continue}
        </MainButton>
      }
    >
      <OneByOne>
        {BRAKES.map((value) => (
          <Option
            key={value}
            several
            icon={BRAKE_ICONS[value]}
            label={o.brakes.options[value].title}
            line={o.brakes.options[value].line}
            selected={brakes.includes(value)}
            onSelect={() => {
              update({ brakes: toggle(brakes, value) });
            }}
          />
        ))}
      </OneByOne>
    </Screen>
  );
}

const GOAL_ICONS: [Goal, React.ComponentProps<typeof Option>["icon"]][] = [
  ["interview", Briefcase],
  ["studies", GraduationCap],
  ["work", Presentation],
  ["pitch", Rocket],
  ["confidence", MessageCircle],
];

export function WhereScreen({ answers, update, next, saves }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.where;
  // The first one marked stays the main one.
  const goals = answers.goals ?? [];
  return (
    <Screen
      top
      title={t.title}
      subtitle={t.subtitle}
      footer={
        <MainButton
          disabled={goals.length === 0}
          onClick={() => {
            setUserProperty("goal", goals[0]);
            next();
          }}
        >
          {saves ? o.save : o.continue}
        </MainButton>
      }
    >
      <OneByOne>
        {GOAL_ICONS.map(([value, icon]) => (
          <Option
            key={value}
            several
            icon={icon}
            label={t.options[value].title}
            line={t.options[value].line}
            selected={goals.includes(value)}
            onSelect={() => {
              update({ goals: toggle(goals, value) });
            }}
          />
        ))}
      </OneByOne>
      <LogoReply>{goals.length > 0 ? t.several : ""}</LogoReply>
    </Screen>
  );
}

/* ── How they speak today ────────────────────────────────────────────── */


function habitScreen(id: "fear" | "express" | "vocabulary" | "interrupted" | "fillerWords") {
  return function HabitScreen({ answers, update, next }: ScreenProps) {
    const t = useDict().onboarding.habits;
    const answer = answers[id];
    return (
      <QuickQuestion
        title={t.titles[id]}
        options={HOW_OFTEN.map((value) => ({ value, label: t.often[value] }))}
        selected={answer}
        reply={answer ? t.replies[id][answer] : ""}
        onSelect={(value) => update({ [id]: value } as Partial<FormAnswers>)}
        onNext={() => next()}
      />
    );
  };
}

export const FearScreen = habitScreen("fear");
export const ExpressScreen = habitScreen("express");
export const VocabularyScreen = habitScreen("vocabulary");
export const InterruptedScreen = habitScreen("interrupted");
export const FillerWordsScreen = habitScreen("fillerWords");

export function GazeScreen({ answers, update, next }: ScreenProps) {
  const t = useDict().onboarding.habits;
  const { gaze } = answers;
  return (
    <QuickQuestion
      title={t.titles.gaze}
      options={GAZES.map((value) => ({ value, label: t.gaze[value] }))}
      selected={gaze}
      reply={gaze ? t.gazeReplies[gaze] : ""}
      onSelect={(value) => update({ gaze: value as typeof gaze })}
      onNext={() => next()}
    />
  );
}

/* ── Age and gender: never saved, and only sent to Analytics if they
      accepted to be measured ────────────────────────────────────────── */

export function AgeScreen({ answers, update, next }: ScreenProps) {
  const o = useDict().onboarding;
  const { age } = answers;
  return (
    <QuickQuestion
      title={o.age.title}
      subtitle={o.age.subtitle}
      options={AGES.map((value) => ({ value, label: value === "prefer_not" ? o.preferNot : o.age.options[value] }))}
      selected={age}
      reply={age === "under_18" ? o.age.minors : undefined}
      onSelect={(value) => update({ age: value as Age })}
      onNext={() => {
        if (age && isMeasuring()) setUserProperty("age_range", age === "under_18" || age === "prefer_not" ? null : age);
        next();
      }}
    />
  );
}

export function GenderScreen({ answers, update, next }: ScreenProps) {
  const o = useDict().onboarding;
  const { gender } = answers;
  return (
    <QuickQuestion
      title={o.gender.title}
      options={GENDERS.map((value) => ({ value, label: value === "prefer_not" ? o.preferNot : o.gender.options[value] }))}
      selected={gender}
      onSelect={(value) => update({ gender: value as Gender })}
      onNext={() => {
        if (gender && isMeasuring()) setUserProperty("gender", gender === "prefer_not" ? null : gender);
        next();
      }}
    />
  );
}

/* ── How often ───────────────────────────────────────────────────────── */

export function RhythmScreen({ answers, update, next }: ScreenProps) {
  const t = useDict().onboarding.rhythm;
  const { rhythm } = answers;
  return (
    <QuickQuestion
      title={t.title}
      options={RHYTHMS.map((value) => ({ value, label: t.options[value], line: t.lines[value] }))}
      selected={rhythm}
      onSelect={(value) => update({ rhythm: value as typeof rhythm })}
      onNext={() => next()}
    />
  );
}
