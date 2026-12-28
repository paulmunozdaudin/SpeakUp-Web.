"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { ArrowLeft, X } from "lucide-react";
import { MeasureSheet } from "@/components/analytics/measure-sheet";
import { useDarkScreen, useTheme } from "@/components/theme/theme-provider";
import { useKeyboardFrame } from "@/hooks/use-keyboard-frame";
import { usePremium } from "@/hooks/use-premium";
import { useScreen } from "@/hooks/use-screen";
import { analyticsAvailable, getAnalyticsConsent, logEvent } from "@/lib/analytics";
import { useDict, useLocale } from "@/lib/i18n";
import {
  cleanName,
  diagnose,
  focusFromBrakes,
  getOnboarding,
  onboardingBrakes,
  onboardingGoals,
  readDraft,
  saveDraft,
  saveOnboarding,
  type FormAnswers,
  type OnboardingAnswers,
} from "@/lib/onboarding";
import { closeCurtain } from "@/lib/purple-curtain";
import { lastStoreProducts, loadStoreProducts, offersTrial } from "@/lib/purchases";
import { estimateRadar } from "@/lib/radar";
import { wakeSounds } from "@/lib/sounds";
import { VisibleClock } from "@/lib/visible-clock";
import { cn } from "@/utils/cn";
import { Hello } from "./hello";
import { FORM, logAnswers, rememberAnswers, timeRange } from "./measuring";
import { EDIT_STEPS, resumeAt, STEPS } from "./steps";
import { PURPLE } from "./ui";

const HELLO = "hello";

/** The change of screen: taps meanwhile are the end of a double tap. */
const CHANGE_MS = 500;

/** The longest the last screen waits for the store before going on. */
const STORE_WAIT_MS = 2000;

/** What the store says, to know whether there is a free trial to tell about.
 *  Null: no connection, or no answer in time. */
function storeAnswer() {
  if (!navigator.onLine) return Promise.resolve(null);
  const known = lastStoreProducts();
  if (known) return Promise.resolve(known);
  return Promise.race([loadStoreProducts(), new Promise<null>((resolve) => window.setTimeout(resolve, STORE_WAIT_MS, null))]);
}

/** What some screens have behind (./steps), and the colour of it for the
 *  phone. */
const GROUNDS = {
  black: { fill: "bg-[#0b0a14]", colour: "#0b0a14" },
  purple: { fill: PURPLE, colour: "#4f46e5" },
};

interface Start {
  /** new: the first run; edit: from the profile. */
  mode: "new" | "edit";
  step: string;
  seen: string[];
  done?: string[];
  time?: number;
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
 * whether it may measure, the questions (./steps), for whoever can try it
 * free the two screens about the trial (/trial), then the Premium screen
 * and, once paid, the account (/account). Nothing here uses the microphone:
 * it is asked for in the first practice. Closed halfway, it carries on where
 * it was. With ?edit=1 it is just the questions that can be changed, opened
 * from the profile. Once finished, nothing leads back to the questions.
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
  const done = useRef(new Set(start.done));
  const time = useRef(start.time ?? 0);
  const [clock] = useState(() => new VisibleClock());
  useEffect(() => clock.start(), [clock]);
  const movedAt = useRef(0);

  useScreen(editing ? "edit_answers" : `welcome_${step}`);
  useEffect(() => {
    if (start.mode !== "new" || !current || seen.current.has(current.name)) return;
    seen.current.add(current.name);
    logEvent("onboarding_step", { step_number: current.number, step_name: current.name, form: FORM });
  }, [start.mode, current]);

  // After the effect above, so the screen just seen is in it.
  useEffect(() => {
    if (start.mode !== "new" || finished.current || seen.current.size === 0) return;
    saveDraft({ step, answers, seen: [...seen.current], done: [...done.current], time: time.current });
  }, [start.mode, step, answers]);

  // The store is asked some screens before the end, so it has answered by then.
  const storeSoon = !editing && index >= steps.length - 4;
  useEffect(() => {
    if (storeSoon) void loadStoreProducts();
  }, [storeSoon]);

  // The picture of the Premium screen, ready by the time they get there.
  const { locale } = useLocale();
  const { resolvedTheme } = useTheme();
  const nearTheEnd = !editing && index >= steps.length - 2;
  useEffect(() => {
    if (!nearTheEnd) return;
    new Image().src = `/paywall/challenge-${locale}-${resolvedTheme}.webp`;
    router.prefetch("/premium");
    router.prefetch("/trial");
  }, [nearTheEnd, locale, resolvedTheme, router]);

  const frame = useKeyboardFrame();

  const ground = current?.ground;
  useDarkScreen(ground ? GROUNDS[ground].colour : null);

  /** The screen is changing. */
  const busy = () => Date.now() - movedAt.current < CHANGE_MS;

  function moved() {
    movedAt.current = Date.now();
  }

  /** The time on the screen being left; the first one doesn't count. */
  function leave(): number {
    const lap = clock.lap();
    if (current) time.current += lap;
    return lap;
  }

  /** Going on from a screen: counted once each, with its answers. */
  function count(all: FormAnswers) {
    const lap = leave();
    if (start.mode !== "new" || !current || done.current.has(current.name)) return;
    done.current.add(current.name);
    logEvent("onboarding_step_done", {
      step: `${String(index + 1).padStart(2, "0")} ${current.name}`,
      step_name: current.name,
      step_seconds: Math.round(lap / 1000),
      form: FORM,
    });
    logAnswers(current.name, all);
  }

  function goTo(name: string) {
    moved();
    setStep(name);
  }

  function update(patch: Partial<FormAnswers>) {
    if (busy()) return;
    setAnswers((before) => ({ ...before, ...patch }));
  }

  function goOn(all: FormAnswers) {
    count(all);
    setAnswers(all);
    const following = steps[index + 1]?.name;
    if (following) return goTo(following);
    moved();
    if (!editing) return finish(all);
    // Over what was saved, so nothing else is lost.
    saveOnboarding({ ...getOnboarding(), ...toSave(all) });
    router.push("/profile");
  }

  function next(patch?: Partial<FormAnswers>) {
    if (busy()) return;
    wakeSounds();
    goOn({ ...answers, ...patch });
  }

  function back() {
    if (busy()) return;
    leave();
    const previous = steps[index - 1]?.name;
    if (previous) return goTo(previous);
    if (editing) return router.push("/profile");
    goTo(HELLO);
  }

  // The answers are kept on the device and travel with the account once
  // it is created (signUp, or AccountSync for Apple / Google). Then the
  // screens about the free trial (if the store has one for them) and the
  // Premium screen: there is no free practice before paying. The account comes after paying.
  function finish(all: FormAnswers) {
    if (start.mode === "new" && !finished.current) {
      const seconds = Math.round(time.current / 1000);
      logEvent("onboarding_complete", { questions: "answered", form_seconds: seconds, form_time: timeRange(seconds), form: FORM });
    }
    rememberAnswers(all);
    finished.current = true;
    saveOnboarding({ ...toSave(all), radar: estimateRadar(all) });
    if (premium.isPremium) return router.push("/home?tutorial=1");
    // Replaced: the phone's own "back" never returns to the questions.
    void closeCurtain(PURPLE)
      .then(storeAnswer)
      .then((products) => router.replace(`${offersTrial(products) ? "/trial" : "/premium"}?from=onboarding`));
  }

  const Screen = current?.screen;

  return (
    <MotionConfig reducedMotion="user">
      <main
        className={cn(
          "mx-auto flex w-full max-w-md flex-col px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)]",
          current ? "h-dvh" : "min-h-dvh",
          ground === "black" && "dark text-foreground [--background:#0b0a14]!",
          frame ? "fixed inset-x-0 pb-3" : "pb-[calc(env(safe-area-inset-bottom)+1.25rem)]",
        )}
        style={frame ?? undefined}
      >
        {(["black", "purple"] as const).map((name) => (
          <motion.div
            key={name}
            aria-hidden
            className={cn("pointer-events-none fixed inset-0 -z-10", GROUNDS[name].fill)}
            initial={false}
            animate={{ opacity: ground === name ? 1 : 0 }}
            transition={{ duration: name === "black" ? 0.6 : 0.3, ease: "easeInOut" }}
          />
        ))}
        {current && (
          <header className="relative z-10 flex h-11 shrink-0 items-center gap-4">
            <button
              type="button"
              onClick={back}
              aria-label={d.appLegal.back}
              className={cn(
                "-ml-1 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-300",
                ground === "purple" ? "bg-white/18 text-white" : "bg-surface-muted text-foreground",
              )}
            >
              <ArrowLeft className="h-5.5 w-5.5" />
            </button>
            <div className={cn("h-1 flex-1 overflow-hidden rounded-full transition-colors duration-300", ground === "purple" ? "bg-white/25" : "bg-border")}>
              <div
                className={cn("h-full rounded-full transition-[width,background-color] duration-300", ground === "purple" ? "bg-white" : "bg-accent")}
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
          </header>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={current?.scene ?? step}
            // Nothing behind the question answers until it is.
            inert={asking && step === HELLO}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="flex min-h-0 flex-1 flex-col"
          >
            {Screen ? (
              <Screen step={step} answers={answers} update={update} next={next} saves={editing && isLast} />
            ) : (
              <Hello
                onStart={() => {
                  if (busy()) return;
                  wakeSounds();
                  leave();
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
