"use client";

import { useState } from "react";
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
import { fill } from "@/lib/challenges";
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
  type Brake,
  type Gender,
  type Goal,
  type HeardFrom,
} from "@/lib/onboarding";
import { BrakeTitle } from "./brake-title";
import { InstagramIcon, TikTokIcon, YouTubeIcon } from "./brand-icons";
import type { ScreenProps } from "./steps";
import { MainButton, Option, Question, Reply } from "./ui";

/** In the order they were marked. */
function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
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

export function HeardFromScreen({ answers, choose }: ScreenProps) {
  const t = useDict().onboarding.heardFrom;
  return (
    <Question title={t.title}>
      {HEARD_FROM.map((value) => (
        <Option
          key={value}
          icon={HEARD_FROM_ICONS[value]}
          label={value === "store_search" && isAndroidApp() ? t.googlePlay : t.options[value]}
          selected={answers.heardFrom === value}
          onSelect={() => {
            if (isMeasuring()) setUserProperty("heard_from", value);
            choose({ heardFrom: value });
          }}
        />
      ))}
    </Question>
  );
}

/* ── Several answers ─────────────────────────────────────────────────── */

export function BrakesScreen({ answers, update, next, saves }: ScreenProps) {
  const o = useDict().onboarding;
  const brakes = answers.brakes ?? [];
  // Each title does what it says the first time it is marked.
  const [played, setPlayed] = useState<Brake[]>([]);
  return (
    <Question
      title={o.brakes.title}
      subtitle={o.brakes.subtitle}
      footer={
        <MainButton disabled={brakes.length === 0} onClick={() => next()}>
          {saves ? o.save : o.continue}
        </MainButton>
      }
    >
      {BRAKES.map((value) => (
        <Option
          key={value}
          several
          label={<BrakeTitle brake={value} text={o.brakes.options[value].title} playing={played.includes(value) && (value !== "ending" || brakes.includes(value))} />}
          line={o.brakes.options[value].line}
          selected={brakes.includes(value)}
          onSelect={() => {
            void hapticTap();
            if (!brakes.includes(value) && !played.includes(value)) setPlayed([...played, value]);
            update({ brakes: toggle(brakes, value) });
          }}
        />
      ))}
    </Question>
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
  // The first one marked stays the main one; the last one gets the reply.
  const goals = answers.goals ?? [];
  const last = goals[goals.length - 1];
  return (
    <Question
      title={o.where.title}
      subtitle={o.where.subtitle}
      footer={
        <>
          <Reply>{last && o.where.replies[last]}</Reply>
          <MainButton
            disabled={goals.length === 0}
            onClick={() => {
              setUserProperty("goal", goals[0]);
              next();
            }}
          >
            {saves ? o.save : o.continue}
          </MainButton>
        </>
      }
    >
      {GOAL_ICONS.map(([value, icon]) => (
        <Option
          key={value}
          several
          icon={icon}
          label={o.goals[value]}
          selected={goals.includes(value)}
          onSelect={() => {
            void hapticTap();
            update({ goals: toggle(goals, value) });
          }}
        />
      ))}
    </Question>
  );
}

/* ── How you speak today ─────────────────────────────────────────────── */

type Habit = "fear" | "express" | "vocabulary" | "interrupted" | "fillerWords";

function HabitScreen({ id, answers, choose, habit }: ScreenProps & { id: Habit }) {
  const t = useDict().onboarding.habits;
  return (
    <Question eyebrow={fill(t.eyebrow, habit)} title={t.titles[id]}>
      {HOW_OFTEN.map((value) => (
        <Option key={value} label={t.often[value]} selected={answers[id] === value} onSelect={() => choose({ [id]: value })} />
      ))}
    </Question>
  );
}

export const FearScreen = (props: ScreenProps) => <HabitScreen {...props} id="fear" />;
export const ExpressScreen = (props: ScreenProps) => <HabitScreen {...props} id="express" />;
export const VocabularyScreen = (props: ScreenProps) => <HabitScreen {...props} id="vocabulary" />;
export const InterruptedScreen = (props: ScreenProps) => <HabitScreen {...props} id="interrupted" />;
export const FillerWordsScreen = (props: ScreenProps) => <HabitScreen {...props} id="fillerWords" />;

export function GazeScreen({ answers, choose, habit }: ScreenProps) {
  const t = useDict().onboarding.habits;
  return (
    <Question eyebrow={fill(t.eyebrow, habit)} title={t.titles.gaze}>
      {GAZES.map((value) => (
        <Option key={value} label={t.gaze[value]} selected={answers.gaze === value} onSelect={() => choose({ gaze: value })} />
      ))}
    </Question>
  );
}

/* ── Age and gender: never saved, and only sent to Analytics if they
      accepted to be measured ────────────────────────────────────────── */

function countAge(age: Age) {
  if (isMeasuring()) setUserProperty("age_range", age === "under_18" || age === "prefer_not" ? null : age);
}

export function AgeScreen({ answers, update, next, choose }: ScreenProps) {
  const o = useDict().onboarding;
  const minor = answers.age === "under_18";
  return (
    <Question
      title={o.age.title}
      subtitle={o.age.subtitle}
      footer={
        minor && (
          <>
            <p role="status" className="mb-3 text-balance text-center text-[15px] leading-snug">
              {o.age.minors}
            </p>
            <MainButton onClick={() => next()}>{o.continue}</MainButton>
          </>
        )
      }
    >
      {AGES.map((value) => (
        <Option
          key={value}
          label={value === "prefer_not" ? o.preferNot : o.age.options[value]}
          selected={answers.age === value}
          onSelect={() => {
            countAge(value);
            if (value !== "under_18") return choose({ age: value });
            void hapticTap();
            update({ age: value });
          }}
        />
      ))}
    </Question>
  );
}

function countGender(gender: Gender) {
  if (isMeasuring()) setUserProperty("gender", gender === "prefer_not" ? null : gender);
}

export function GenderScreen({ answers, choose }: ScreenProps) {
  const o = useDict().onboarding;
  return (
    <Question title={o.gender.title}>
      {GENDERS.map((value) => (
        <Option
          key={value}
          label={value === "prefer_not" ? o.preferNot : o.gender.options[value]}
          selected={answers.gender === value}
          onSelect={() => {
            countGender(value);
            choose({ gender: value });
          }}
        />
      ))}
    </Question>
  );
}

/* ── How often ───────────────────────────────────────────────────────── */

export function RhythmScreen({ answers, update, next }: ScreenProps) {
  const o = useDict().onboarding;
  const { rhythm } = answers;
  return (
    <Question
      title={o.rhythm.title}
      footer={
        <>
          <Reply>{rhythm && o.rhythm.minutes[rhythm]}</Reply>
          <MainButton disabled={!rhythm} onClick={() => next()}>
            {o.continue}
          </MainButton>
        </>
      }
    >
      {RHYTHMS.map((value) => (
        <Option
          key={value}
          label={o.rhythm.options[value]}
          selected={rhythm === value}
          onSelect={() => {
            void hapticTap();
            update({ rhythm: value });
          }}
        />
      ))}
    </Question>
  );
}
