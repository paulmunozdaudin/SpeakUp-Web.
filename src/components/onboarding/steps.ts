import type { ComponentType } from "react";
import type { FormAnswers } from "@/lib/onboarding";
import { CurveScreen, RadarScreen } from "./closing-screens";
import { GainScreen } from "./gain-screens";
import { HourScreen } from "./hour-screen";
import { LetterScreen } from "./letter-screen";
import { NameScreen } from "./name-screen";
import { PactScreen } from "./pact-screen";
import {
  DiagnosisScreen,
  DidYouKnowScreen,
  ForYouScreen,
  LearnScreen,
  MethodScreen,
  ReliefScreen,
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

export interface ScreenProps {
  /** The name of the screen being shown. */
  step: string;
  answers: FormAnswers;
  /** Changes some answers and stays here. */
  update: (patch: Partial<FormAnswers>) => void;
  /** Goes on, with these last changes if any. */
  next: (patch?: Partial<FormAnswers>) => void;
  /** Changing the answers from the profile: the button of the last screen
   *  says "Save". */
  saves: boolean;
}

interface Step {
  /** Fixed, like the name: both go to Analytics (onboarding_step). */
  number: number;
  name: string;
  /** Null: in the list, but not shown yet. */
  screen: ComponentType<ScreenProps> | null;
  /** With others of the same name, it is one screen that changes: it doesn't
   *  slide away between them. */
  scene?: "cards" | "pact";
  /** On a colour of its own, the same in both themes. */
  ground?: "black" | "purple";
}

/** The first questions of the apps, in order. The pact goes last, right before
 *  the prices, once they have chosen the days and the time it is about. To take one out, set its
 *  screen to null; to move one, move its line. */
const ALL_STEPS: Step[] = [
  { number: 1, name: "heard_from", screen: HeardFromScreen },
  { number: 2, name: "name", screen: NameScreen },
  { number: 3, name: "light", screen: GainScreen, scene: "cards" },
  { number: 4, name: "blackout", screen: GainScreen, scene: "cards", ground: "black" },
  { number: 5, name: "good_news", screen: ReliefScreen },
  { number: 6, name: "learn", screen: LearnScreen },
  { number: 7, name: "brakes", screen: BrakesScreen },
  { number: 8, name: "heard_you", screen: ForYouScreen },
  { number: 9, name: "work_on", screen: WorkOnScreen },
  { number: 10, name: "where", screen: WhereScreen },
  { number: 11, name: "did_you_know", screen: DidYouKnowScreen },
  { number: 12, name: "fear", screen: FearScreen },
  { number: 13, name: "fear_reply", screen: null },
  { number: 14, name: "gaze", screen: GazeScreen },
  { number: 15, name: "express", screen: ExpressScreen },
  { number: 16, name: "vocabulary", screen: VocabularyScreen },
  { number: 17, name: "interrupted", screen: InterruptedScreen },
  { number: 18, name: "filler_words", screen: FillerWordsScreen },
  { number: 19, name: "diagnosis", screen: DiagnosisScreen },
  { number: 20, name: "age", screen: AgeScreen },
  { number: 21, name: "gender", screen: GenderScreen },
  { number: 22, name: "method", screen: MethodScreen },
  { number: 23, name: "radar", screen: RadarScreen },
  { number: 24, name: "curve", screen: CurveScreen },
  { number: 28, name: "rhythm", screen: RhythmScreen },
  { number: 29, name: "hour", screen: HourScreen },
  { number: 25, name: "letter", screen: LetterScreen },
  { number: 26, name: "pact", screen: PactScreen, scene: "pact" },
  { number: 27, name: "pact_done", screen: PactScreen, scene: "pact", ground: "purple" },
];

type ShownStep = Step & { screen: ComponentType<ScreenProps> };

export const STEPS = ALL_STEPS.filter((step): step is ShownStep => step.screen !== null);

/** The ones that can be changed later, from the profile. */
export const EDIT_STEPS = ["where", "brakes"].flatMap((name) => STEPS.find((step) => step.name === name) ?? []);

/** Where to resume: the same screen or, if a newer version took it out, the
 *  next one there is. */
export function resumeAt(name: string): string {
  const from = ALL_STEPS.findIndex((step) => step.name === name);
  return (ALL_STEPS.slice(Math.max(from, 0)).find((step) => step.screen) ?? STEPS[STEPS.length - 1]).name;
}
