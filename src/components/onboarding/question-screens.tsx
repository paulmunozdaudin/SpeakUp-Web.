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
import { hapticTap, isAndroidApp } from "@/lib/native";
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
import { GuideReply } from "./guide";
import type { ScreenProps } from "./steps";
import { MainButton, OneByOne, Option, Screen } from "./ui";

/** In the order they were marked. */
function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

type Answer = { value: string; label: string; line?: string; icon?: React.ComponentProps<typeof Option>["icon"] };

/** A question with one answer: it is marked, Eloq answers if it has
 *  something to say, and they go on with the button. */
function OneAnswer({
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
  options: Answer[];
  selected: string | undefined;
  reply?: string;
  onSelect: (value: string) => void;
  onNext: () => void;
}) {
  const o = useDict().onboarding;
  return (
    <Screen
      title={title}
      subtitle={subtitle}
      footer={
        <MainButton disabled={!selected} onClick={onNext}>
          {o.continue}
        </MainButton>
      }
    >
      <OneByOne>
        {options.map(({ value, ...option }) => (
          <Option
            key={value}
            {...option}
            selected={selected === value}
            onSelect={() => {
              void hapticTap();
              onSelect(value);
            }}
          />
        ))}
      </OneByOne>
      <GuideReply>{reply}</GuideReply>
    </Screen>
  );
}

/* ── Where they come from ────────────────────────────────────────────── */

const HEARD_FROM_ICONS: Record<HeardFrom, Answer["icon"]> = {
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
  const t = useDict().onboarding.heardFrom;
  const { heardFrom } = answers;
  return (
    <OneAnswer
      title={t.title}
      options={HEARD_FROM.map((value) => ({
        value,
        icon: HEARD_FROM_ICONS[value],
        label: value === "store_search" && isAndroidApp() ? t.googlePlay : t.options[value],
      }))}
      selected={heardFrom}
      onSelect={(value) => update({ heardFrom: value as HeardFrom })}
      onNext={() => {
        if (heardFrom && isMeasuring()) setUserProperty("heard_from", heardFrom);
        next();
      }}
    />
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
            label={o.brakes.options[value].title}
            line={o.brakes.options[value].line}
            selected={brakes.includes(value)}
            onSelect={() => {
              void hapticTap();
              update({ brakes: toggle(brakes, value) });
            }}
          />
        ))}
      </OneByOne>
    </Screen>
  );
}

const GOAL_ICONS: [Goal, Answer["icon"]][] = [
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
              void hapticTap();
              update({ goals: toggle(goals, value) });
            }}
          />
        ))}
      </OneByOne>
      <GuideReply>{goals.length > 1 ? t.several : goals[0] && t.replies[goals[0]]}</GuideReply>
    </Screen>
  );
}

/* ── How they speak today ────────────────────────────────────────────── */

function habitScreen(id: "fear" | "express" | "vocabulary" | "interrupted" | "fillerWords") {
  return function HabitScreen({ answers, update, next }: ScreenProps) {
    const t = useDict().onboarding.habits;
    const answer = answers[id];
    return (
      <OneAnswer
        title={t.titles[id]}
        options={HOW_OFTEN.map((value) => ({ value, label: t.often[value] }))}
        selected={answer}
        reply={answer && t.replies[id][answer]}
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
    <OneAnswer
      title={t.titles.gaze}
      options={GAZES.map((value) => ({ value, label: t.gaze[value] }))}
      selected={gaze}
      reply={gaze && t.gazeReplies[gaze]}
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
    <OneAnswer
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
    <OneAnswer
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
    <OneAnswer
      title={t.title}
      options={RHYTHMS.map((value) => ({ value, label: t.options[value], line: t.lines[value] }))}
      selected={rhythm}
      onSelect={(value) => update({ rhythm: value as typeof rhythm })}
      onNext={() => next()}
    />
  );
}
