"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, MotionConfig, type TargetAndTransition } from "framer-motion";
import { ArrowLeft, X } from "lucide-react";
import { MeasureSheet } from "@/components/analytics/measure-sheet";
import { useDarkScreen, useTheme } from "@/components/theme/theme-provider";
import { useKeyboardFrame } from "@/hooks/use-keyboard-frame";
import { usePremium } from "@/hooks/use-premium";
import { useScreen } from "@/hooks/use-screen";
import { analyticsAvailable, getAnalyticsConsent, logEvent } from "@/lib/analytics";
import { useDict, useLocale } from "@/lib/i18n";
import { hapticSuccess, hapticTap } from "@/lib/native";
import {
  cleanName,
  diagnose,
  focusFromBrakes,
  getOnboarding,
  onboardingBrakes,
  onboardingGoals,
  readDraft,
  rememberFromQuestions,
  saveDraft,
  saveOnboarding,
  type FormAnswers,
  type OnboardingAnswers,
} from "@/lib/onboarding";
import { estimateRadar } from "@/lib/radar";
import { cn } from "@/utils/cn";
import { Hello } from "./hello";
import { EDIT_STEPS, HABIT_STEPS, resumeAt, STEPS, type ScreenProps } from "./steps";

const HELLO = "hello";

/** How long an answer is seen marked before going on. */
const SEE_ANSWER_MS = 300;
/** The change of screen: taps meanwhile are the end of a double tap. */
const CHANGE_MS = 500;

/** The black over the whole screen when the lights go out (welcome-flow
 *  draws it because it goes behind the arrow and the bar too). */
const BLACK: Record<Parameters<ScreenProps["setLight"]>[0], TargetAndTransition> = {
  on: { opacity: 0, transition: { duration: 0.35 } },
  flicker: { opacity: [0, 0.6, 0.08, 0.7, 0.25, 1], transition: { duration: 0.7, times: [0, 0.14, 0.38, 0.55, 0.8, 1] } },
  out: { opacity: 1, transition: { duration: 0.1 } },
};
const DAWN: TargetAndTransition = { opacity: 0, transition: { duration: 1.5, ease: "easeInOut" } };

/** The answers just finished, age and gender included, for whoever comes
 *  back from the Premium screen without closing the app. */
let finishedAnswers: FormAnswers | null = null;

interface Start {
  /** new: the first run; back: from the Premium screen, once finished;
   *  edit: from the profile. */
  mode: "new" | "back" | "edit";
  step: string;
  seen: string[];
  answers: FormAnswers;
}

function savedAnswers(saved: OnboardingAnswers | null): FormAnswers {
  return { ...saved, goals: onboardingGoals(saved), brakes: onboardingBrakes(saved) };
}

function readStart(): Start {
  const query = new URLSearchParams(window.location.search);
  const saved = getOnboarding();
  if (query.get("edit") === "1") {
    return { mode: "edit", step: EDIT_STEPS[0].name, seen: [], answers: savedAnswers(saved) };
  }
  if (query.get("back") === "1" && saved) {
    return { mode: "back", step: STEPS[STEPS.length - 1].name, seen: [], answers: finishedAnswers ?? savedAnswers(saved) };
  }
  const draft = readDraft();
  if (draft) return { mode: "new", ...draft, step: draft.step === HELLO ? HELLO : resumeAt(draft.step) };
  return { mode: "new", step: HELLO, seen: [], answers: {} };
}

/** What is kept: everything but the age and the gender. The estimated radar
 *  stays as they saw it (finish), even if they change an answer later. */
function toSave(answers: FormAnswers) {
  const { age: _age, gender: _gender, ...kept } = answers;
  return {
    ...kept,
    name: cleanName(answers.name ?? "") || undefined,
    goal: answers.goals?.[0],
    focus: focusFromBrakes(answers.brakes ?? []),
    // Those from before it was asked have nothing to work it out from.
    profile: answers.fear && diagnose(answers),
  };
}

/**
 * First-run flow of the apps: the first screen, over which the app asks
 * whether it may measure, the questions (./steps), then the Premium screen
 * and, once paid, the account (/account). Nothing here uses the microphone:
 * it is asked for in the first practice. Closed halfway, it carries on where
 * it was. With ?edit=1 it is just the questions that can be changed, opened
 * from the profile; with ?back=1, the last screen, coming back from the
 * Premium one.
 */
export function WelcomeFlow() {
  const d = useDict();
  const router = useRouter();
  const premium = usePremium();
  // Read while rendering: this flow only exists in the browser (AppOnly).
  const [start] = useState(readStart);
  const editing = start.mode === "edit";
  const [step, setStep] = useState(start.step);
  const [answers, setAnswers] = useState(start.answers);
  // The question about measuring, over the first screen, until it is
  // answered: closing the app leaves it for the next time. Only where there
  // is something to measure with (not in the 1.0 apps).
  const [asking, setAsking] = useState(() => analyticsAvailable() && getAnalyticsConsent() === null);

  const steps = editing ? EDIT_STEPS : STEPS;
  const index = steps.findIndex(({ name }) => name === step);
  const current = index < 0 ? null : steps[index];
  const isLast = index === steps.length - 1;

  const seen = useRef(new Set(start.seen));
  const finished = useRef(false);
  const goingOn = useRef<number | undefined>(undefined);
  const movedAt = useRef(0);
  useEffect(() => () => window.clearTimeout(goingOn.current), []);

  useScreen(editing ? "edit_answers" : `welcome_${step}`);
  useEffect(() => {
    if (start.mode !== "new" || !current || seen.current.has(current.name)) return;
    seen.current.add(current.name);
    logEvent("onboarding_step", { step_number: current.number, step_name: current.name });
  }, [start.mode, current]);

  // After the effect above, so the screen just seen is in it.
  useEffect(() => {
    if (start.mode !== "new" || finished.current || seen.current.size === 0) return;
    saveDraft({ step, answers, seen: [...seen.current] });
  }, [start.mode, step, answers]);

  // The picture of the Premium screen, ready by the time they get there.
  const { locale } = useLocale();
  const { resolvedTheme } = useTheme();
  const nearTheEnd = !editing && index >= steps.length - 2;
  useEffect(() => {
    if (nearTheEnd) new Image().src = `/paywall/challenge-${locale}-${resolvedTheme}.webp`;
  }, [nearTheEnd, locale, resolvedTheme]);

  const frame = useKeyboardFrame();

  const [light, setLight] = useState<Parameters<ScreenProps["setLight"]>[0]>("on");
  const dark = light === "out";
  /** The light is coming back little by little. */
  const dawn = light === "on" && step === "good_news";
  useDarkScreen(dark);

  /** An answer was just marked, or the screen is changing. */
  const busy = () => goingOn.current !== undefined || Date.now() - movedAt.current < CHANGE_MS;

  function moved() {
    movedAt.current = Date.now();
  }

  function goTo(name: string) {
    moved();
    setStep(name);
  }

  /** The next screen, or the one before, for these answers. */
  function beside(way: 1 | -1, all: FormAnswers) {
    let i = index + way;
    while (steps[i]?.when?.(all) === false) i += way;
    return steps[i]?.name;
  }

  function update(patch: Partial<FormAnswers>) {
    if (busy()) return;
    setAnswers((before) => ({ ...before, ...patch }));
  }

  function goOn(all: FormAnswers) {
    setAnswers(all);
    const following = beside(1, all);
    if (following) return goTo(following);
    moved();
    if (!editing) return finish(all);
    // Over what was saved, so nothing else is lost.
    saveOnboarding({ ...getOnboarding(), ...toSave(all) });
    router.push("/profile");
  }

  function next(patch?: Partial<FormAnswers>) {
    if (busy()) return;
    void hapticTap();
    goOn({ ...answers, ...patch });
  }

  function choose(patch: Partial<FormAnswers>) {
    if (busy()) return;
    void hapticTap();
    const all = { ...answers, ...patch };
    setAnswers(all);
    goingOn.current = window.setTimeout(() => {
      goingOn.current = undefined;
      goOn(all);
    }, SEE_ANSWER_MS);
  }

  function back() {
    if (Date.now() - movedAt.current < CHANGE_MS) return;
    window.clearTimeout(goingOn.current);
    goingOn.current = undefined;
    const previous = beside(-1, answers);
    if (previous) return goTo(previous);
    if (editing) return router.push("/profile");
    goTo(HELLO);
  }

  // The answers are kept on the device and travel with the account once
  // it is created (signUp, or AccountSync for Apple / Google). Then the
  // Premium screen, whose yearly plan has the store's free trial: there is
  // no free practice before paying. The account comes after paying.
  function finish(all: FormAnswers) {
    // Counted once, not again after coming back to change an answer.
    if (start.mode === "new" && !finished.current) logEvent("onboarding_complete", { questions: "answered" });
    finished.current = true;
    finishedAnswers = all;
    saveOnboarding({ ...toSave(all), radar: estimateRadar(all) });
    void hapticSuccess();
    if (premium.isPremium) return router.push("/home?tutorial=1");
    rememberFromQuestions();
    // The phone's own "back" also lands on the last question.
    window.history.replaceState(null, "", "/welcome?back=1");
    router.push("/premium?from=onboarding");
  }

  const Screen = current?.screen;

  return (
    <MotionConfig reducedMotion="user">
      <main
        className={cn(
          "mx-auto flex w-full max-w-md flex-col px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)]",
          current ? "h-dvh" : "min-h-dvh",
          dark && "dark text-foreground [--background:#0b0a14]!",
          frame ? "fixed inset-x-0 pb-3" : "pb-[calc(env(safe-area-inset-bottom)+1.25rem)]",
        )}
        style={frame ?? undefined}
      >
        <motion.div
          aria-hidden
          className="pointer-events-none fixed inset-0 -z-10 bg-[#0b0a14]"
          initial={false}
          animate={dawn ? DAWN : BLACK[light]}
        />
        {current && (
          <motion.header
            className="relative z-10 flex h-11 shrink-0 items-center gap-3"
            initial={false}
            animate={{ opacity: light === "flicker" ? 0.35 : dawn ? [0.2, 1] : 1 }}
            transition={{ duration: dawn ? 1.5 : 0.3 }}
          >
            <button
              type="button"
              onClick={back}
              aria-label={d.appLegal.back}
              className="-ml-2.5 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted"
            >
              <ArrowLeft className="h-5.5 w-5.5" />
            </button>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-300"
                style={{ width: `${((index + 1) / steps.length) * 100}%` }}
              />
            </div>
            {editing ? (
              <button
                type="button"
                onClick={() => router.push("/profile")}
                aria-label={d.premium.close}
                className="-mr-2.5 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted"
              >
                <X className="h-5.5 w-5.5" />
              </button>
            ) : (
              // As much room as the arrow takes on the other side.
              <span className="w-5" />
            )}
          </motion.header>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={current?.stage ? "stage" : step}
            // Nothing behind the question answers until it is.
            inert={asking && step === HELLO}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="flex min-h-0 flex-1 flex-col"
          >
            {Screen ? (
              <Screen
                step={step}
                setLight={setLight}
                answers={answers}
                update={update}
                next={next}
                choose={choose}
                habit={{ n: HABIT_STEPS.findIndex(({ name }) => name === step) + 1, total: HABIT_STEPS.length }}
                saves={editing && isLast}
              />
            ) : (
              <Hello
                onStart={() => {
                  if (busy()) return;
                  void hapticTap();
                  if (seen.current.size === 0) logEvent("onboarding_start");
                  goTo(steps[0].name);
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>

        {asking && step === HELLO && <MeasureSheet onAnswered={() => setAsking(false)} />}
      </main>
    </MotionConfig>
  );
}
