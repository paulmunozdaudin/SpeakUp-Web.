"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppOnly } from "@/components/web/app-only";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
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
import { Button } from "@/components/ui/button";
import { AiConsentSheet } from "@/components/native/ai-consent-sheet";
import { AnalyticsCheckbox } from "@/components/legal/analytics-checkbox";
import { VoiceTeaser } from "@/components/onboarding/voice-teaser";
import { usePremium } from "@/hooks/use-premium";
import { useScreen } from "@/hooks/use-screen";
import {
  analyticsAvailable,
  getAnalyticsConsent,
  logEvent,
  setAnalyticsConsent,
  setUserProperty,
} from "@/lib/analytics";
import { useDict } from "@/lib/i18n";
import { hapticSuccess, hapticTap } from "@/lib/native";
import {
  FEELINGS,
  FOCUS_AREAS,
  getOnboarding,
  GOALS,
  onboardingGoals,
  saveOnboarding,
  type Feeling,
  type FocusArea,
  type Goal,
} from "@/lib/onboarding";
import { getTeaserResult } from "@/lib/voice-teaser";
import { cn } from "@/utils/cn";

/**
 * First-run flow of the app: a welcome, three quick questions and a
 * 10-second recording with a small real result, then the Premium screen (free trial on the yearly plan) and, once paid, the
 * account (/account). With ?edit=1 it is just the questions, opened from
 * the profile.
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

type Step = "hello" | "goal" | "feeling" | "focus" | "try";
const QUESTIONS: Step[] = ["goal", "feeling", "focus"];
/** The steps after the welcome, in order, as they are counted. */
const COUNTED_STEPS: Step[] = [...QUESTIONS, "try"];

/** The tick on the measuring checkbox before "Start", kept while someone
 *  goes to read the privacy policy and comes back. */
let measureDraft: boolean | null = null;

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
  const [step, setStep] = useState<Step>("hello");
  const [goals, setGoals] = useState<Goal[]>([]);
  const goal = goals[0];
  const [feeling, setFeeling] = useState<Feeling | undefined>();
  const [focus, setFocus] = useState<FocusArea[]>([]);
  const [name, setName] = useState("");
  const premium = usePremium();
  // Only where there is something to measure with (not in the 1.0 apps).
  const [canMeasure] = useState(analyticsAvailable);
  const [measure, setMeasure] = useState(() => measureDraft ?? getAnalyticsConsent() === "granted");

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

  useScreen(editing ? "edit_answers" : `welcome_${step}`);
  useEffect(() => {
    const index = COUNTED_STEPS.indexOf(step);
    if (editing || index < 0) return;
    logEvent("onboarding_step", { step_number: index + 1, step_name: step === "try" ? "voice_try" : step });
  }, [step, editing]);

  const questionIndex = QUESTIONS.indexOf(step);
  const totalSteps = editing ? QUESTIONS.length : QUESTIONS.length + 1;
  const progressIndex = step === "try" ? QUESTIONS.length : questionIndex;

  const answers = () => ({ name: name.trim() || undefined, goal, goals, feeling, focus });

  /** Leaving the first screen: the checkbox as it stands is the answer. */
  function answerMeasuring() {
    if (canMeasure) setAnalyticsConsent(measure);
  }

  function next() {
    void hapticTap();
    if (step === "hello") {
      answerMeasuring();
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
      saveOnboarding({ ...answers(), skipped: !goal && !feeling && focus.length === 0 });
      return setStep("try");
    }
  }

  function back() {
    if (step === "goal") return editing ? router.push("/profile") : setStep("hello");
    if (step === "feeling") return setStep("goal");
    if (step === "focus") return setStep("feeling");
    if (step === "try") return setStep("focus");
  }

  function skipQuestions() {
    if (editing) return router.push("/profile");
    saveOnboarding({ ...answers(), skipped: !goal && !feeling && focus.length === 0 });
    setStep("try");
  }

  // The answers are kept on the device and travel with the account once
  // it is created (signUp, or AccountSync for Apple / Google). Then the
  // Premium screen, whose yearly plan has the store's free trial: there is
  // no free practice before paying. The account comes after paying.
  function finish() {
    saveOnboarding({ ...answers(), skipped: !goal && !feeling && focus.length === 0 });
    logEvent("onboarding_complete", {
      questions: !goal && !feeling && focus.length === 0 ? "skipped" : "answered",
      voice_try: getTeaserResult() ? "done" : "skipped",
    });
    void hapticSuccess();
    router.push(premium.isPremium ? "/home?tutorial=1" : "/premium?from=onboarding");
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
            {Array.from({ length: totalSteps }).map((_, i) => (
              <span key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted">
                <span
                  className="block h-full rounded-full bg-accent transition-[width] duration-300"
                  style={{ width: i <= progressIndex ? "100%" : "0%" }}
                />
              </span>
            ))}
          </div>
          {questionIndex >= 0 ? (
            <button type="button" onClick={skipQuestions} className="shrink-0 cursor-pointer text-sm font-medium text-muted">
              {o.skip}
            </button>
          ) : (
            <span className="w-10" />
          )}
        </header>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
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
              {canMeasure && (
                <AnalyticsCheckbox
                  checked={measure}
                  onChange={(value) => {
                    measureDraft = value;
                    setMeasure(value);
                  }}
                />
              )}
              <Button size="lg" className="h-14 w-full rounded-2xl text-base" onClick={next}>
                {o.start}
                <ArrowRight className="h-4.5 w-4.5" />
              </Button>
              <Link
                href={`/login?next=${encodeURIComponent("/premium?restore=1")}`}
                onClick={answerMeasuring}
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

          {step === "try" && <VoiceTeaser goal={goal} onDone={finish} />}
        </motion.div>
      </AnimatePresence>
      {/* The first recording in the app asks before the voice is sent. */}
      <AiConsentSheet />

      {questionIndex >= 0 && (
        <Button size="lg" disabled={!canContinue} onClick={next} className="mt-5 h-14 w-full shrink-0 rounded-2xl text-base">
          {editing && step === "focus" ? o.save : o.continue}
        </Button>
      )}
    </main>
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
