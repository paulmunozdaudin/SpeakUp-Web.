"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  Frown,
  GraduationCap,
  Laugh,
  MailCheck,
  Meh,
  Presentation,
  Rocket,
  Smile,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signUp } from "@/services/auth.service";
import { useDict } from "@/lib/i18n";
import { fill } from "@/lib/challenges";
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
import { cn } from "@/utils/cn";
import { checkForm } from "@/lib/form-check";
import { SocialButtons } from "@/components/auth/social-buttons";
import { availableProviders } from "@/lib/social-auth";
import { useUser } from "@/hooks/use-user";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { OnboardingAnswers } from "@/lib/onboarding";

/**
 * First-run flow of the app: a welcome, three quick questions, account
 * creation (optional — the app works without one) and a summary of the
 * plan. With ?edit=1 it is just the questions, opened from the profile.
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

type Step = "hello" | "goal" | "feeling" | "focus" | "account" | "done";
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
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmEmail, setConfirmEmail] = useState(false);
  const { user, loading: userLoading } = useUser();
  // Apple / Google on the first screen, where this device can offer them
  // (see lib/social-auth.ts); otherwise the screen stays as it was.
  const [social, setSocial] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSocial(availableProviders().length > 0);
  }, []);

  // Signed in on the first screen (Apple / Google), here or on the way back
  // from a browser sheet: someone who already has an account with answers
  // goes straight home with them; a new account goes on to the questions
  // (and skips the account step at the end).
  useEffect(() => {
    if (editing || step !== "hello" || userLoading || !user) return;
    const remote = user.user_metadata?.onboarding as OnboardingAnswers | undefined;
    if (remote) {
      saveOnboarding(remote);
      router.replace("/home");
      return;
    }
    const fullName = (user.user_metadata?.full_name as string | undefined)?.trim();
    /* eslint-disable react-hooks/set-state-in-effect */
    if (fullName && !name) setName(fullName.split(" ")[0]);
    setStep("goal");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [editing, step, user, userLoading, router, name]);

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

  const questionIndex = QUESTIONS.indexOf(step);
  const totalSteps = editing ? QUESTIONS.length : QUESTIONS.length + 1;
  const progressIndex = step === "account" ? QUESTIONS.length : questionIndex;

  const answers = () => ({ name: name.trim() || undefined, goal, goals, feeling, focus });

  function next() {
    void hapticTap();
    if (step === "hello") return setStep("goal");
    if (step === "goal") return setStep("feeling");
    if (step === "feeling") return setStep("focus");
    if (step === "focus") {
      if (editing) {
        saveOnboarding(answers());
        return router.push("/profile");
      }
      // Already signed in with Apple / Google: no account step.
      if (user) return finish();
      return setStep("account");
    }
  }

  function back() {
    if (step === "goal") return editing ? router.push("/profile") : setStep("hello");
    if (step === "feeling") return setStep("goal");
    if (step === "focus") return setStep("feeling");
    if (step === "account") return setStep("focus");
  }

  function skipQuestions() {
    if (editing) return router.push("/profile");
    if (user) return finish();
    setStep("account");
  }

  function finish() {
    const stored = saveOnboarding({ ...answers(), skipped: !goal && !feeling && focus.length === 0 });
    // The answers follow the account to other devices (an e-mail sign-up
    // carries them in signUp(); Apple / Google sign-ins get them here).
    if (user) void getSupabaseBrowserClient()?.auth.updateUser({ data: { onboarding: stored } });
    void hapticSuccess();
    setStep("done");
  }

  async function handleCreateAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const invalid = checkForm(event.currentTarget, d);
    if (invalid) return setError(invalid);
    if (!agreed) return setError(d.auth.mustAgreeToTerms);
    setLoading(true);
    // Stored first, so the answers travel with the sign-up.
    saveOnboarding({ ...answers(), skipped: !goal && !feeling && focus.length === 0 });
    const form = new FormData(event.currentTarget);
    const result = await signUp(name.trim(), form.get("email") as string, form.get("password") as string);
    setLoading(false);
    if (!result.ok) return setError(result.error ?? d.auth.genericError);
    setConfirmEmail(Boolean(result.needsEmailConfirmation));
    void hapticSuccess();
    setStep("done");
  }

  const canContinue =
    step === "goal" ? Boolean(goal) : step === "feeling" ? Boolean(feeling) : step === "focus" ? focus.length > 0 : true;
  const showHeader = step !== "hello" && step !== "done";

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
              {social ? (
                <>
                  <SocialButtons large next="/welcome" onSignedIn={() => {}} />
                  {/* E-mail: the questions first, then the account step. */}
                  <button
                    type="button"
                    onClick={next}
                    className="mt-5 block w-full cursor-pointer text-center text-[15px] font-medium text-muted"
                  >
                    {d.auth.continueWithEmail}
                  </button>
                </>
              ) : (
                <Button size="lg" className="h-14 w-full rounded-2xl text-base" onClick={next}>
                  {o.start}
                  <ArrowRight className="h-4.5 w-4.5" />
                </Button>
              )}
              <Link href="/login" className="mt-4 block text-center text-[15px] font-medium text-muted">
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

          {step === "account" && (
            <form noValidate onSubmit={handleCreateAccount} className="flex flex-1 flex-col">
              <div className="flex-1">
                <h1 className="mt-6 text-[30px] font-bold leading-tight tracking-tight">{o.accountTitle}</h1>
                <p className="mt-2 text-[16px] leading-snug text-muted">{o.accountSubtitle}</p>
                <div className="mt-7 space-y-3.5">
                  <Input
                    name="fullName"
                    type="text"
                    placeholder={o.name}
                    autoComplete="given-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                  <Input name="email" type="email" placeholder={d.auth.email} autoComplete="email" required />
                  <Input
                    name="password"
                    type="password"
                    placeholder={d.auth.passwordPlaceholder}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                  <label className="flex items-start gap-2.5 pt-1 text-sm text-muted">
                    <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(event) => setAgreed(event.target.checked)}
                      className="mt-0.5 h-4.5 w-4.5 shrink-0 cursor-pointer rounded border-border accent-accent"
                    />
                    <span>
                      {d.auth.agreeToTermsPrefix}{" "}
                      <Link href="/terms" className="font-medium text-accent">
                        {d.auth.agreeToTermsLinkTerms}
                      </Link>{" "}
                      {d.auth.agreeToTermsMiddle}{" "}
                      <Link href="/privacy" className="font-medium text-accent">
                        {d.auth.agreeToTermsLinkPrivacy}
                      </Link>
                    </span>
                  </label>
                  {error && <p className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{error}</p>}
                </div>
              </div>
              <Button type="submit" size="lg" loading={loading} className="mt-6 h-14 w-full rounded-2xl text-base">
                {d.auth.createAccount}
              </Button>
              <button type="button" onClick={finish} className="mt-4 cursor-pointer text-center text-[15px] font-medium text-muted">
                {o.notNow}
              </button>
            </form>
          )}

          {step === "done" && (
            <div className="flex flex-1 flex-col">
              <div className="flex flex-1 flex-col justify-center">
                <motion.span
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
                  className="flex h-20 w-20 items-center justify-center rounded-full bg-[linear-gradient(140deg,#8b7cf8,#4f46e5)] text-white shadow-[0_18px_44px_-14px_#4f46e5]"
                >
                  <Check className="h-10 w-10" strokeWidth={2.6} />
                </motion.span>
                <h1 className="mt-7 text-[34px] font-bold leading-tight tracking-tight">
                  {name.trim() ? fill(o.doneTitleName, { name: name.trim().split(" ")[0] }) : o.doneTitle}
                </h1>
                <p className="mt-1.5 text-[17px] text-muted">{o.doneSubtitle}</p>

                {(goals.length > 0 || focus.length > 0) && (
                  <div className="mt-7 space-y-4 rounded-3xl bg-surface p-5">
                    {goal && (
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{o.planGoal}</p>
                        <p className="mt-1 text-[16px] font-semibold">{goals.map((g) => o.goals[g]).join(" · ")}</p>
                      </div>
                    )}
                    {focus.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{o.planFocus}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {focus.map((value) => (
                            <span key={value} className="rounded-full bg-accent-soft px-3 py-1.5 text-sm font-medium text-accent">
                              {o.focus[value]}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {confirmEmail && (
                  <p className="mt-5 flex items-start gap-2.5 text-sm leading-snug text-muted">
                    <MailCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
                    {o.confirmEmail}
                  </p>
                )}
              </div>
              {/* Home opens with the short tutorial, which ends on the first
                  challenge. */}
              <Link href="/home?tutorial=1" className="block">
                <Button size="lg" className="h-14 w-full rounded-2xl text-base">
                  {o.firstChallenge}
                  <ArrowRight className="h-4.5 w-4.5" />
                </Button>
              </Link>
              <Link href="/home" className="mt-4 block text-center text-[15px] font-medium text-muted">
                {o.goHome}
              </Link>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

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
