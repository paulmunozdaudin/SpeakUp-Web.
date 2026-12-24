import type { ComponentType } from "react";
import type { FormAnswers } from "@/lib/onboarding";
import { CurveScreen, LetterScreen, PactDoneScreen, PactScreen, RadarScreen } from "./closing-screens";
import { HourScreen } from "./hour-screen";
import { NameScreen } from "./name-screen";
import {
  DiagnosisScreen,
  DidYouKnowScreen,
  FearReplyScreen,
  HeardYouScreen,
  LearnScreen,
  MethodScreen,
  WorkOnScreen,
} from "./message-screens";
import {
  AgeScreen,
  BrakesScreen,
  ExpressScreen,
  FearScreen,
  FillerWordsScreen,
  GazeScreen,
  GenderScreen,
  HeardFromScreen,
  InterruptedScreen,
  RhythmScreen,
  VocabularyScreen,
  WhereScreen,
} from "./question-screens";
import { StageScreen } from "./stage-screens";

export interface ScreenProps {
  /** The name of the screen being shown. */
  step: string;
  answers: FormAnswers;
  /** Changes some answers and stays here. */
  update: (patch: Partial<FormAnswers>) => void;
  /** Goes on, with these last changes if any. */
  next: (patch?: Partial<FormAnswers>) => void;
  /** One-answer questions: marks it and goes on by itself. */
  choose: (patch: Partial<FormAnswers>) => void;
  /** "3 of 6", within the screens of "How you speak today". */
  habit: { n: number; total: number };
  /** Changing the answers from the profile: the button of the last screen
   *  says "Save". */
  saves: boolean;
  /** The light of the room: "out" leaves it black, in either theme, and
   *  "flicker" is on its way there. The screen that turns it off turns it
   *  back on when it leaves. */
  setLight: (light: "on" | "flicker" | "out") => void;
}

interface Step {
  /** Fixed, like the name: both go to Analytics (onboarding_step). */
  number: number;
  name: string;
  /** Null: in the list, but not shown yet. */
  screen: ComponentType<ScreenProps> | null;
  /** One of "How you speak today", which are counted apart. */
  habit?: true;
  /** One of the screens that share a scene: it stays from one to the next. */
  stage?: true;
  /** Only for whoever answered this. */
  when?: (answers: FormAnswers) => boolean;
}

/** The first questions of the apps, in order. To take one out, set its
 *  screen to null; to move one, move its line. */
const ALL_STEPS: Step[] = [
  { number: 1, name: "heard_from", screen: HeardFromScreen },
  { number: 2, name: "name", screen: NameScreen },
  { number: 3, name: "light", screen: StageScreen, stage: true },
  { number: 4, name: "blackout", screen: StageScreen, stage: true },
  { number: 5, name: "good_news", screen: StageScreen, stage: true },
  { number: 6, name: "learn", screen: LearnScreen },
  { number: 7, name: "brakes", screen: BrakesScreen },
  { number: 8, name: "heard_you", screen: HeardYouScreen },
  { number: 9, name: "work_on", screen: WorkOnScreen },
  { number: 10, name: "where", screen: WhereScreen },
  { number: 11, name: "did_you_know", screen: DidYouKnowScreen },
  { number: 12, name: "fear", screen: FearScreen, habit: true },
  {
    number: 13,
    name: "fear_reply",
    screen: FearReplyScreen,
    when: ({ fear }) => fear === "often" || fear === "sometimes",
  },
  { number: 14, name: "gaze", screen: GazeScreen, habit: true },
  { number: 15, name: "express", screen: ExpressScreen, habit: true },
  { number: 16, name: "vocabulary", screen: VocabularyScreen, habit: true },
  { number: 17, name: "interrupted", screen: InterruptedScreen, habit: true },
  { number: 18, name: "filler_words", screen: FillerWordsScreen, habit: true },
  { number: 19, name: "diagnosis", screen: DiagnosisScreen },
  { number: 20, name: "age", screen: AgeScreen },
  { number: 21, name: "gender", screen: GenderScreen },
  { number: 22, name: "method", screen: MethodScreen },
  { number: 23, name: "radar", screen: RadarScreen },
  { number: 24, name: "curve", screen: CurveScreen },
  { number: 25, name: "letter", screen: LetterScreen },
  { number: 26, name: "pact", screen: PactScreen, stage: true },
  { number: 27, name: "pact_done", screen: PactDoneScreen, stage: true },
  { number: 28, name: "rhythm", screen: RhythmScreen },
  { number: 29, name: "hour", screen: HourScreen },
];

type ShownStep = Step & { screen: ComponentType<ScreenProps> };

export const STEPS = ALL_STEPS.filter((step): step is ShownStep => step.screen !== null);

/** The ones that can be changed later, from the profile. */
export const EDIT_STEPS = ["where", "brakes"].flatMap((name) => STEPS.find((step) => step.name === name) ?? []);

export const HABIT_STEPS = STEPS.filter((step) => step.habit);

/** Where to resume: the same screen or, if a newer version took it out, the
 *  next one there is. */
export function resumeAt(name: string): string {
  const from = ALL_STEPS.findIndex((step) => step.name === name);
  return (ALL_STEPS.slice(Math.max(from, 0)).find((step) => step.screen) ?? STEPS[STEPS.length - 1]).name;
}
