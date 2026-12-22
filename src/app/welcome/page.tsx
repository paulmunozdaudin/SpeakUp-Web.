"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppOnly } from "@/components/web/app-only";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Briefcase,
  Check,
  Frown,
  GraduationCap,
  Laugh,
  Meh,
  Presentation,
  Rocket,
  Smile,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { Button } from "@/components/ui/button";
import { usePremium } from "@/hooks/use-premium";
import { useScreen } from "@/hooks/use-screen";
import {
  analyticsAvailable,
  getAnalyticsConsent,
  logEvent,
  setAnalyticsConsent,
  setUserProperty,
} from "@/lib/analytics";
import { useDict, useLocale } from "@/lib/i18n";
import { hapticSuccess, hapticTap } from "@/lib/native";
import {
  FEELINGS,
  FOCUS_AREAS,
  getOnboarding,
  GOALS,
  onboardingGoals,
  rememberFromQuestions,
  saveOnboarding,
  type Feeling,
  type FocusArea,
  type Goal,
} from "@/lib/onboarding";
import { cn } from "@/utils/cn";

/**
 * First-run flow of the app: a welcome, over which the app asks whether it
 * may measure, and three quick questions, then the Premium screen and, once
 * paid, the account (/account). Nothing here uses the microphone: it is asked for in
 * the first practice. With ?edit=1 it is just the questions, opened from
 * the profile; with ?back=1, the last one, coming back from the Premium screen.
 */

const GOAL_STYLE: Record<Goal, { icon: LucideIcon; color: string }> = {
  work: { icon: Presentation, color: "#8b7cf8" },
  interview: { icon: Briefcase, color: "#38bdf8" },
  pitch: { icon: Rocket, color: "#fbbf24" },
  studies: { icon: GraduationCap, color: "#34d399" },
  confidence: { icon: Sparkles, color: "#f472b6" },
};

const FEELING_STYLE: Record<Feeling, { icon: LucideIcon; color: string }> = {
  blocked: { icon: Frown, color: "#f87171" },
  nervous: { icon: Meh, color: "#fbbf24" },
  ok: { icon: Smile, color: "#38bdf8" },
  good: { icon: Laugh, color: "#34d399" },
};

type Step = "hello" | "goal" | "feeling" | "focus";
const QUESTIONS: Step[] = ["goal", "feeling", "focus"];

function EloqMark({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      {[10.5, 8, 5.3].map((r) => (
        <circle key={r} cx="12" cy="12" r={r} fill="none" stroke="currentColor" strokeOpacity="0.85" strokeWidth="1.1" />
      ))}
      <circle cx="12" cy="12" r="2.6" fill="none" stroke="#a996fb" strokeWidth="1.3" />
      <circle cx="12" cy="12" r="1" fill="#a996fb" />
    </svg>
  );
}

/** A big tappable answer row. */
function Option({
  icon: Icon,
  color,
  label,
  selected,
  onSelect,
}: {
  icon: LucideIcon;
  color: string;
  label: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex w-full cursor-pointer items-center gap-4 rounded-3xl border-2 p-4 text-left",
        selected ? "border-accent bg-accent-soft" : "border-transparent bg-surface",
      )}
    >
      <span
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
        style={{ backgroundColor: `color-mix(in srgb, ${color} 18%, transparent)`, color }}
      >
        <Icon className="h-6 w-6" />
      </span>
      <span className="flex-1 text-[16px] font-semibold leading-snug">{label}</span>
      <span
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
          selected ? "border-accent bg-accent text-white" : "border-border",
        )}
      >
        {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
    </button>
  );
}

export default function WelcomePage() {
  return (
    <AppOnly>
      <WelcomeFlow />
    </AppOnly>
  );
}

function WelcomeFlow() {
  const d = useDict();
  const o = d.onboarding;
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  // Coming back from the Premium screen: the last question, as it was left.
  // Read while rendering: this flow only exists in the browser (AppOnly).
  const [returning] = useState(() => (new URLSearchParams(window.location.search).get("back") === "1" ? getOnboarding() : null));
  const [step, setStep] = useState<Step>(returning ? "focus" : "hello");
  const [goals, setGoals] = useState<Goal[]>(() => onboardingGoals(returning));
  const goal = goals[0];
  const [feeling, setFeeling] = useState<Feeling | undefined>(returning?.feeling);
  const [focus, setFocus] = useState<FocusArea[]>(returning?.focus ?? []);
  const [name, setName] = useState("");
  const premium = usePremium();
  // The question about measuring, over the first screen, until it is
  // answered: closing the app leaves it for the next time. Only where there
  // is something to measure with (not in the 1.0 apps).
  const [asking, setAsking] = useState(() => analyticsAvailable() && getAnalyticsConsent() === null);

  // Opened from the profile to change the answers: start on the questions
  // with what was chosen before. Read after mount — the URL and the stored
  // answers only exist in the browser.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("edit") !== "1") return;
    const saved = getOnboarding();
    /* eslint-disable react-hooks/set-state-in-effect */
    setEditing(true);
    setStep("goal");
    setGoals(onboardingGoals(saved));
    setFeeling(saved?.feeling);
    setFocus(saved?.focus ?? []);
    setName(saved?.name ?? "");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // The picture of the Premium screen, ready by the time they get there.
  const { locale } = useLocale();
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (step === "focus" && !editing) new Image().src = `/paywall/challenge-${locale}-${resolvedTheme}.webp`;
  }, [step, editing, locale, resolvedTheme]);

  useScreen(editing ? "edit_answers" : `welcome_${step}`);
  useEffect(() => {
    const index = QUESTIONS.indexOf(step);
    if (editing || index < 0) return;
    logEvent("onboarding_step", { step_number: index + 1, step_name: step });
  }, [step, editing]);

  const questionIndex = QUESTIONS.indexOf(step);

  const answers = () => ({ name: name.trim() || undefined, goal, goals, feeling, focus });

  /** Nothing is measured until this is a yes. */
  function answerMeasuring(granted: boolean) {
    void hapticTap();
    setAnalyticsConsent(granted);
    setAsking(false);
  }

  function next() {
    void hapticTap();
    if (step === "hello") {
      logEvent("onboarding_start");
      return setStep("goal");
    }
    if (step === "goal") {
      if (goal) setUserProperty("goal", goal);
      return setStep("feeling");
    }
    if (step === "feeling") return setStep("focus");
    if (step === "focus") {
      if (editing) {
        saveOnboarding(answers());
        return router.push("/profile");
      }
      return finish();
    }
  }

  function back() {
    if (step === "goal") return editing ? router.push("/profile") : setStep("hello");
    if (step === "feeling") return setStep("goal");
    if (step === "focus") return setStep("feeling");
  }

  function skipQuestions() {
    if (editing) return router.push("/profile");
    finish();
  }

  // The answers are kept on the device and travel with the account once
  // it is created (signUp, or AccountSync for Apple / Google). Then the
  // Premium screen, whose yearly plan has the store's free trial: there is
  // no free practice before paying. The account comes after paying.
  function finish() {
    saveOnboarding({ ...answers(), skipped: !goal && !feeling && focus.length === 0 });
    // Counted once, not again after coming back to change an answer.
    if (!returning) {
      logEvent("onboarding_complete", {
        questions: !goal && !feeling && focus.length === 0 ? "skipped" : "answered",
      });
    }
    void hapticSuccess();
    if (premium.isPremium) return router.push("/home?tutorial=1");
    rememberFromQuestions();
    // The phone's own "back" also lands on the last question.
    window.history.replaceState(null, "", "/welcome?back=1");
    router.push("/premium?from=onboarding");
  }

  const canContinue =
    step === "goal" ? Boolean(goal) : step === "feeling" ? Boolean(feeling) : step === "focus" ? focus.length > 0 : true;
  const showHeader = step !== "hello";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-[calc(env(safe-area-inset-top)+0.75rem)]">
      {showHeader && (
        <header className="flex h-11 items-center gap-3">
          <button
            type="button"
            onClick={back}
            aria-label={d.appLegal.back}
            className="-ml-2 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted"
          >
            <ArrowLeft className="h-5.5 w-5.5" />
          </button>
          <div className="flex flex-1 gap-1.5">
            {Array.from({ length: QUESTIONS.length }).map((_, i) => (
              <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted">
                <span
                  className="block h-full rounded-full bg-accent transition-[width] duration-300"
                  style={{ width: i <= questionIndex ? "100%" : "0%" }}
                />
              </span>
            ))}
          </div>
          <button type="button" onClick={skipQuestions} className="shrink-0 cursor-pointer text-sm font-medium text-muted">
            {o.skip}
          </button>
        </header>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          // Nothing behind the question answers until it is.
          inert={asking && step === "hello"}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="flex flex-1 flex-col"
        >
          {step === "hello" && (
            <div className="flex flex-1 flex-col">
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[70vh] bg-[radial-gradient(ellipse_at_50%_35%,color-mix(in_srgb,var(--accent)_32%,transparent),transparent_65%)]"
                />
                <EloqMark size={112} />
                <h1 className="mt-9 text-[40px] font-bold leading-[1.05] tracking-tight">{o.tagline}</h1>
                <p className="mt-4 max-w-xs text-[17px] leading-snug text-muted">{o.welcomeSubtitle}</p>
              </div>
              <button type="button" onClick={next} className={cn(BIG_BUTTON, "w-full")}>
                {o.start}
              </button>
              <Link
                href={`/login?next=${encodeURIComponent("/premium?restore=1")}`}
                className="mt-4 block text-center text-[15px] font-medium text-muted"
              >
                {o.haveAccount}
              </Link>
            </div>
          )}

          {step === "goal" && (
            <Question title={o.goalTitle} subtitle={o.goalSubtitle}>
              {GOALS.map((value) => (
                <Option
                  key={value}
                  {...GOAL_STYLE[value]}
                  label={o.goals[value]}
                  selected={goals.includes(value)}
                  onSelect={() => {
                    void hapticTap();
                    // Several goals can be picked; the first one stays the main one.
                    setGoals((list) => (list.includes(value) ? list.filter((g) => g !== value) : [...list, value]));
                  }}
                />
              ))}
            </Question>
          )}

          {step === "feeling" && (
            <Question title={o.feelingTitle} subtitle={o.feelingSubtitle}>
              {FEELINGS.map((value) => (
                <Option
                  key={value}
                  {...FEELING_STYLE[value]}
                  label={o.feelings[value]}
                  selected={feeling === value}
                  onSelect={() => {
                    void hapticTap();
                    setFeeling(value);
                  }}
                />
              ))}
            </Question>
          )}

          {step === "focus" && (
            <Question title={o.focusTitle} subtitle={o.focusSubtitle}>
              <div className="grid grid-cols-2 gap-3">
                {FOCUS_AREAS.map((value) => {
                  const selected = focus.includes(value);
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        void hapticTap();
                        setFocus((list) => (selected ? list.filter((f) => f !== value) : [...list, value]));
                      }}
                      className={cn(
                        "flex h-[72px] cursor-pointer items-center justify-between gap-2 rounded-3xl border-2 px-4 text-left text-[15px] font-semibold leading-tight",
                        selected ? "border-accent bg-accent-soft" : "border-transparent bg-surface",
                      )}
                    >
                      {o.focus[value]}
                      {selected && (
                        <span className="flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </Question>
          )}
        </motion.div>
      </AnimatePresence>

      {asking && step === "hello" && <MeasureSheet onAnswer={answerMeasuring} />}

      {questionIndex >= 0 && (
        <Button size="lg" disabled={!canContinue} onClick={next} className="mt-5 h-14 w-full shrink-0 rounded-2xl text-base">
          {editing && step === "focus" ? o.save : o.continue}
        </Button>
      )}
    </main>
  );
}

const BIG_BUTTON =
  "flex h-14 cursor-pointer items-center justify-center rounded-2xl bg-accent px-3 text-[16px] font-semibold text-white active:opacity-80";

/** Whether the app's loading screen (components/native/app-intro) is out of
 *  the way, or on its way out. Always, where there is none. */
function subscribeToIntro(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["class"] });
  return () => observer.disconnect();
}

function introGone(): boolean {
  const { classList } = document.documentElement;
  return !classList.contains("native-app") || classList.contains("intro-leaving") || classList.contains("intro-done");
}

/** May Eloq measure how the app is used? It comes up by itself as soon as
 *  the loading screen leaves. Yes and no look exactly the same, and only
 *  they close it. */
function MeasureSheet({ onAnswer }: { onAnswer: (granted: boolean) => void }) {
  const d = useDict();
  const c = d.analyticsConsent;
  const ready = useSyncExternalStore(subscribeToIntro, introGone, () => false);
  if (!ready) return null;
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-50 flex touch-none items-end bg-black/50"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={c.askTitle}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="mx-auto w-full max-w-md rounded-t-[28px] bg-surface px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-6"
      >
        <h2 className="text-[21px] font-bold leading-tight tracking-tight">{c.askTitle}</h2>
        <p className="mt-2 text-[14px] leading-snug text-muted">
          {c.ask}{" "}
          <Link href="/privacy" className="font-medium text-accent underline underline-offset-4">
            {d.appLegal.privacy}
          </Link>
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button type="button" onClick={() => onAnswer(true)} className={BIG_BUTTON}>
            {c.accept}
          </button>
          <button type="button" onClick={() => onAnswer(false)} className={BIG_BUTTON}>
            {c.reject}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Question({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="flex-1">
      <h1 className="mt-6 text-[30px] font-bold leading-tight tracking-tight">{title}</h1>
      <p className="mt-2 text-[16px] text-muted">{subtitle}</p>
      <div className="mt-7 space-y-3">{children}</div>
    </div>
  );
}
