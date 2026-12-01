"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Award,
  BookMarked,
  BookOpen,
  FileText,
  Info,
  LineChart,
  Loader2,
  Sparkles,
} from "lucide-react";
import { track } from "@vercel/analytics";
import type { AnalysisMode, TargetDuration } from "@/types";
import { fr as d } from "@/lib/i18n/translations";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { DurationSelector } from "@/components/recording/duration-selector";
import { AnalysisModeSelector } from "@/components/recording/analysis-mode-selector";
import { RecorderPanel } from "@/components/recording/recorder-panel";
import { AnalyzingOverlay } from "@/components/recording/analyzing-overlay";
import { ExamModeInfoModal } from "@/components/exam/exam-mode-info-modal";
import { analyzeAndSave } from "@/services/analysis.service";
import {
  checkFreeQuota,
  getSession,
  QuotaExceededError,
} from "@/services/sessions.service";
import { QuotaExceededNotice } from "@/components/billing/quota-exceeded-notice";
import { AUDIENCE_QUESTIONS } from "@/services/ai/question-bank";
import type { CapturedFrame } from "@/utils/video-frames";
import type { PauseEvent } from "@/hooks/use-speech-recorder";
import { cn } from "@/utils/cn";
import { reportClientError } from "@/utils/report-error";
import { isNativeApp } from "@/lib/native";

const EXAM_MODES = ["brevet-oral", "bac-francais-oral", "grand-oral"] as const;
type ExamMode = (typeof EXAM_MODES)[number];

/** These three exam types only make sense practiced in French — the real
 *  Brevet, Bac de Français and Grand Oral are never sat in another
 *  language, so unlike the generic /practice recorder, this whole flow
 *  (copy, jury questions, recording language) is French-only, matching
 *  the "PRÉPARE TON ORAL" landing section it's linked from. */
const LANGUAGE = "fr" as const;

const EXAM_ICONS: Record<ExamMode, typeof BookOpen> = {
  "brevet-oral": BookOpen,
  "bac-francais-oral": BookMarked,
  "grand-oral": Award,
};

/** Suggested presentation length per exam type — close to the real exam's
 *  exposé duration, but always adjustable via the duration selector. */
const DEFAULT_PRESENTATION_MINUTES: Record<ExamMode, TargetDuration> = {
  "brevet-oral": 5,
  "bac-francais-oral": 5,
  "grand-oral": 10,
};

/** How many jury follow-up questions come after the presentation. */
const INTERVIEW_QUESTIONS = 3;
const PER_TURN_TARGET_MINUTES: TargetDuration = 1;
const MIN_TEXT_PASTE_CHARS = 40;
/** Below this, there just isn't enough of the presentation for the AI to
 *  say anything meaningful about clarity, pacing or structure. Only gates
 *  the presentation itself, not the shorter jury-turn answers. */
const MIN_PRESENTATION_SECONDS = 30;

interface Turn {
  question: string;
  answer: string;
  durationSeconds: number;
}

function isExamMode(value: string | null): value is ExamMode {
  return !!value && (EXAM_MODES as readonly string[]).includes(value);
}

/** Which exam modes' "how it works" explainer has already been shown to
 *  this visitor — persisted so the modal only ever auto-opens once per
 *  mode, on this device, even across visits. The info button stays
 *  available on every card regardless, for reading it again anytime. */
const MODE_INFO_SEEN_KEY = "eloq-exam-mode-info-seen";

function hasSeenModeInfo(mode: ExamMode): boolean {
  try {
    const seen = JSON.parse(localStorage.getItem(MODE_INFO_SEEN_KEY) ?? "[]");
    return Array.isArray(seen) && seen.includes(mode);
  } catch {
    return false;
  }
}

function markModeInfoSeen(mode: ExamMode) {
  try {
    const seen = JSON.parse(localStorage.getItem(MODE_INFO_SEEN_KEY) ?? "[]");
    const next = new Set(Array.isArray(seen) ? seen : []);
    next.add(mode);
    localStorage.setItem(MODE_INFO_SEEN_KEY, JSON.stringify([...next]));
  } catch {
    // localStorage unavailable — worst case the modal auto-opens again
    // next time, never a crash.
  }
}

function fallbackQuestion(mode: ExamMode, topic: string, historyLength: number) {
  const bank = AUDIENCE_QUESTIONS[LANGUAGE][mode];
  return bank[historyLength % bank.length].replace("{topic}", topic || "");
}

/**
 * "Mode Examinateur IA" — a realistic simulation of the three French oral
 * exams, matching their actual structure: the student first gives their
 * full presentation uninterrupted (exposé — for the Bac de Français, the
 * explication linéaire of a text they provide up front), then the jury
 * asks follow-up questions grounded in what was actually said, before the
 * whole exchange goes through the same analysis pipeline as every other
 * session (plus a dedicated literary rubric for the Bac de Français).
 */
export default function ExamModePage() {
  const router = useRouter();

  const [step, setStep] = useState<"setup" | "text" | "presentation" | "interview">("setup");
  const [mode, setMode] = useState<ExamMode>("brevet-oral");
  // Which mode's "how it works" explainer is open — separate from `mode`
  // (the selected mode) so you can preview an exam type's format without
  // switching the setup form to it.
  const [infoMode, setInfoMode] = useState<ExamMode | null>(null);
  const [topic, setTopic] = useState("");
  const [topicError, setTopicError] = useState(false);
  const [presentationMinutes, setPresentationMinutes] = useState<TargetDuration>(
    DEFAULT_PRESENTATION_MINUTES["brevet-oral"],
  );
  // Voice vs. voice+camera. Only applied to the presentation/exposé
  // recording below — the jury interview turns stay voice-only (see
  // handleInterviewTurnFinish), since layering camera analysis onto every
  // short back-and-forth answer adds a lot of complexity for little signal
  // beyond what the main exposé already captures.
  const [analysisMode, setAnalysisMode] = useState<AnalysisMode>("voice");
  const [presentationFrames, setPresentationFrames] = useState<CapturedFrame[] | undefined>(
    undefined,
  );
  const [presentationPauses, setPresentationPauses] = useState<PauseEvent[] | undefined>(
    undefined,
  );

  // Bac de Français only: the text the student will be examined on.
  const [textInputMode, setTextInputMode] = useState<"paste" | "reference">("paste");
  const [textPaste, setTextPaste] = useState("");
  const [refAuthor, setRefAuthor] = useState("");
  const [refWork, setRefWork] = useState("");
  const [refPassage, setRefPassage] = useState("");
  const [textError, setTextError] = useState(false);
  const [textContext, setTextContext] = useState("");

  // Deep links from the "PRÉPARE TON ORAL" landing section preselect the
  // exam type; a `repeat=<sessionId>` link (from "Refaire cet oral" on the
  // results page) prefills the same topic/text so the student can redo the
  // exact same prompt and compare scores. Applied post-mount for the same
  // SSR-safety reason as the generic /practice page (window/localStorage/
  // session lookups aren't available server-side).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get("mode");
    const repeatId = params.get("repeat");
    if (isExamMode(modeParam)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMode(modeParam);
      setPresentationMinutes(DEFAULT_PRESENTATION_MINUTES[modeParam]);
    }

    if (repeatId) {
      getSession(repeatId).then((session) => {
        if (!session || !isExamMode(session.mode)) return;
        const modeLabelPrefix = `${d.modes[session.mode]} — `;
        const rawTopic = session.topic.startsWith(modeLabelPrefix)
          ? session.topic.slice(modeLabelPrefix.length)
          : session.topic;
        setMode(session.mode);
        setPresentationMinutes(DEFAULT_PRESENTATION_MINUTES[session.mode]);
        setTopic(rawTopic);
        if (session.analysis.sourceText) {
          setTextInputMode("paste");
          setTextPaste(session.analysis.sourceText);
        }
      });
    }
  }, []);

  const [presentationTranscript, setPresentationTranscript] = useState("");
  const [presentationDurationSeconds, setPresentationDurationSeconds] = useState(0);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState("");
  const [questionNumber, setQuestionNumber] = useState(1);
  const [recorderKey, setRecorderKey] = useState(0);
  const [loadingNextQuestion, setLoadingNextQuestion] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const isBacFrancais = mode === "bac-francais-oral";

  function handleModeChange(next: ExamMode) {
    setMode(next);
    setPresentationMinutes(DEFAULT_PRESENTATION_MINUTES[next]);
    if (!hasSeenModeInfo(next)) {
      setInfoMode(next);
      markModeInfoSeen(next);
    }
  }

  async function beginPresentation() {
    setError(null);
    setQuotaExceeded(false);
    // Checked before recording even opens — a full exam run (presentation +
    // 3 jury turns, several OpenAI calls) would otherwise be wasted on a
    // free user already over quota, only to fail at the very last step.
    try {
      await checkFreeQuota();
    } catch (e) {
      if (e instanceof QuotaExceededError) {
        // In the app the limit leads straight to the Premium screen; the
        // website shows the notice with its button.
        if (isNativeApp()) router.push("/premium?limit=1");
        else setQuotaExceeded(true);
      } else {
        reportClientError("quota-check", e instanceof Error ? e.message : String(e));
        setError(e instanceof Error ? e.message : d.auth.genericError);
      }
      return;
    }
    track("exam_started", { mode });
    setPresentationTranscript("");
    setPresentationDurationSeconds(0);
    setPresentationFrames(undefined);
    setPresentationPauses(undefined);
    setTurns([]);
    setRecorderKey((k) => k + 1);
    setStep("presentation");
  }

  function handleStart() {
    if (!topic.trim()) {
      setTopicError(true);
      return;
    }
    if (isBacFrancais) {
      setStep("text");
      return;
    }
    beginPresentation();
  }

  function handleTextContinue() {
    const context =
      textInputMode === "paste"
        ? textPaste.trim()
        : [
            refAuthor.trim() && `${d.examMode.textReferenceAuthorLabel} : ${refAuthor.trim()}`,
            refWork.trim() && `${d.examMode.textReferenceWorkLabel} : ${refWork.trim()}`,
            refPassage.trim() &&
              `${d.examMode.textReferencePassageLabel} : ${refPassage.trim()}`,
          ]
            .filter(Boolean)
            .join("\n");

    const valid =
      textInputMode === "paste"
        ? textPaste.trim().length >= MIN_TEXT_PASTE_CHARS
        : refAuthor.trim().length > 0 && refWork.trim().length > 0;

    if (!valid) {
      setTextError(true);
      return;
    }
    setTextError(false);
    setTextContext(context);
    beginPresentation();
  }

  async function requestNextQuestion(presentation: string, history: Turn[]) {
    try {
      const response = await fetch("/api/exam/next-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          language: LANGUAGE,
          topic: topic.trim(),
          presentation,
          textContext: textContext || undefined,
          history,
        }),
      });
      const body = await response.json().catch(() => null);
      if (response.ok && typeof body?.question === "string" && body.question.trim()) {
        return body.question as string;
      }
    } catch {
      // fall through to the local fallback below
    }
    return fallbackQuestion(mode, topic.trim(), history.length);
  }

  async function handlePresentationFinish(
    transcript: string,
    durationSeconds: number,
    frames?: CapturedFrame[],
    pauses?: PauseEvent[],
  ) {
    if (durationSeconds < MIN_PRESENTATION_SECONDS) {
      setError(d.practice.tooShort);
      setRecorderKey((k) => k + 1);
      return;
    }
    setError(null);
    setPresentationTranscript(transcript);
    setPresentationDurationSeconds(durationSeconds);
    setPresentationFrames(frames);
    setPresentationPauses(pauses);
    setLoadingNextQuestion(true);
    const question = await requestNextQuestion(transcript, []);
    setCurrentQuestion(question);
    setQuestionNumber(1);
    setRecorderKey((k) => k + 1);
    setLoadingNextQuestion(false);
    setStep("interview");
  }

  async function finishExam(finalTurns: Turn[]) {
    setAnalyzing(true);
    const presentationLabel = isBacFrancais
      ? d.examMode.explicationSectionLabel
      : d.examMode.presentationSectionLabel;
    const interviewTranscript = finalTurns
      .map((t) => `${d.examMode.examinerAsks} ${t.question}\n${t.answer}`)
      .join("\n\n");
    const transcript = `[${presentationLabel}]\n${presentationTranscript}\n\n[${d.examMode.interviewSectionLabel}]\n${interviewTranscript}`;
    const totalDuration =
      presentationDurationSeconds + finalTurns.reduce((sum, t) => sum + t.durationSeconds, 0);

    try {
      const session = await analyzeAndSave({
        transcript,
        title: `${d.modes[mode]} — ${topic.trim()}`,
        topic: topic.trim(),
        mode,
        language: LANGUAGE,
        durationSeconds: Math.max(totalDuration, 1),
        targetDurationMinutes: presentationMinutes + INTERVIEW_QUESTIONS * PER_TURN_TARGET_MINUTES,
        textContext: isBacFrancais ? textContext || undefined : undefined,
        analysisMode,
        frames: presentationFrames,
        pauses: presentationPauses,
      });
      track("exam_completed", { mode });
      router.push(`/results/${session.id}`);
    } catch (e) {
      setAnalyzing(false);
      reportClientError("analysis", e instanceof Error ? e.message : String(e));
      setError(e instanceof Error ? e.message : d.auth.genericError);
    }
  }

  async function handleInterviewTurnFinish(transcript: string, durationSeconds: number) {
    if (transcript.trim().split(/\s+/).filter(Boolean).length < 4) {
      setError(d.practice.tooShort);
      setRecorderKey((k) => k + 1);
      return;
    }
    setError(null);
    const nextTurns = [...turns, { question: currentQuestion, answer: transcript, durationSeconds }];
    setTurns(nextTurns);

    if (nextTurns.length >= INTERVIEW_QUESTIONS) {
      await finishExam(nextTurns);
      return;
    }

    setLoadingNextQuestion(true);
    const question = await requestNextQuestion(presentationTranscript, nextTurns);
    setCurrentQuestion(question);
    setQuestionNumber((n) => n + 1);
    setRecorderKey((k) => k + 1);
    setLoadingNextQuestion(false);
  }

  const Icon = EXAM_ICONS[mode];

  return (
    <div className="relative mx-auto max-w-2xl">
      {step === "setup" && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-10 -z-10 h-[420px] bg-[radial-gradient(ellipse_at_top,var(--accent-soft),transparent_70%)]"
        />
      )}
      <AnimatePresence mode="wait">
        {step === "setup" && (
          <motion.div
            key="setup"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="space-y-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="page-eyebrow mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-muted">
                  <Sparkles className="h-3.5 w-3.5 text-accent" />
                  {d.examMode.examinerBadge}
                </span>
                <h1 className="page-title text-3xl font-semibold tracking-tight sm:text-4xl">
                  {d.examMode.setupTitle}
                </h1>
                <p className="mt-2 text-[15px] text-muted">{d.examMode.setupSubtitle}</p>
              </div>
              <Link
                href="/exam/progress"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium text-accent hover:underline"
              >
                <LineChart className="h-4 w-4" />
                {d.examMode.progressPageTitle}
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {EXAM_MODES.map((m) => {
                const ModeIcon = EXAM_ICONS[m];
                const active = mode === m;
                return (
                  <div key={m} className="relative">
                    <button
                      type="button"
                      onClick={() => handleModeChange(m)}
                      className={cn(
                        "group relative flex h-full w-full cursor-pointer flex-col items-center gap-0 rounded-2xl border p-5 text-center text-xs font-semibold transition-all duration-200",
                        active
                          ? "border-accent bg-[linear-gradient(165deg,color-mix(in_srgb,var(--accent)_16%,transparent),transparent_60%)] shadow-[0_18px_45px_-18px_var(--accent)]"
                          : "border-border bg-surface hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-sm",
                      )}
                    >
                      {active && (
                        <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white">
                          ✓
                        </span>
                      )}
                      <span
                        className={cn(
                          "mb-3.5 flex h-11 w-11 items-center justify-center rounded-2xl transition-colors",
                          active
                            ? "bg-[linear-gradient(135deg,var(--accent-hover),var(--accent))] text-white shadow-[0_8px_20px_-6px_var(--accent)]"
                            : "bg-surface-muted text-muted group-hover:text-foreground",
                        )}
                      >
                        <ModeIcon className="h-5.5 w-5.5" />
                      </span>
                      <span className={cn("text-[13px]", active && "text-accent")}>
                        {d.modes[m]}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setInfoMode(m);
                        markModeInfoSeen(m);
                      }}
                      aria-label={d.examMode.modeInfo.infoButtonLabel}
                      className="absolute left-3 top-3 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-surface-muted text-muted transition-colors hover:bg-accent-soft hover:text-accent"
                    >
                      <Info className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <Input
              label={d.examMode.topicLabel[mode]}
              name="topic"
              icon={<FileText className="h-4 w-4" />}
              placeholder={d.examMode.topicPlaceholder[mode]}
              value={topic}
              onChange={(event) => {
                setTopic(event.target.value);
                if (event.target.value.trim()) setTopicError(false);
              }}
              error={topicError ? d.practice.titleRequired : undefined}
              maxLength={200}
            />

            <div className="space-y-3">
              <span className="text-sm font-semibold uppercase tracking-wide text-muted">
                {d.practice.durationLabel}
              </span>
              <DurationSelector
                variant="premium"
                value={presentationMinutes}
                onChange={setPresentationMinutes}
              />
            </div>

            <div className="space-y-3">
              <span className="text-sm font-semibold uppercase tracking-wide text-muted">
                {d.practice.analysisModeLabel}
              </span>
              <AnalysisModeSelector
                variant="premium"
                value={analysisMode}
                onChange={setAnalysisMode}
                dict={d}
              />
            </div>

            <Button
              size="lg"
              className="h-14 w-full rounded-2xl bg-[linear-gradient(135deg,var(--accent-hover),var(--accent))] text-base shadow-[0_20px_45px_-16px_var(--accent)] transition-transform hover:-translate-y-0.5 hover:shadow-[0_24px_50px_-14px_var(--accent)]"
              onClick={handleStart}
            >
              {d.examMode.startExam}
            </Button>
            {quotaExceeded && <QuotaExceededNotice dict={d} />}
            {error && (
              <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
            )}
            <p className="text-center text-xs leading-relaxed text-muted">
              {d.examMode.disclaimer}
            </p>
          </motion.div>
        )}

        {step === "text" && (
          <motion.div
            key="text"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="space-y-6"
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep("setup")}
                className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                {d.practice.backToSetup}
              </button>
            </div>

            <div>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {d.examMode.textStepTitle}
              </h1>
              <p className="mt-1.5 text-sm text-muted">{d.examMode.textStepSubtitle}</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(["paste", "reference"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    setTextInputMode(option);
                    setTextError(false);
                  }}
                  className={cn(
                    "flex h-11 cursor-pointer items-center justify-center rounded-xl border text-sm font-medium transition-colors",
                    textInputMode === option
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-surface text-muted hover:text-foreground",
                  )}
                >
                  {option === "paste" ? d.examMode.textModePaste : d.examMode.textModeReference}
                </button>
              ))}
            </div>

            {textInputMode === "paste" ? (
              <Textarea
                label={d.examMode.textPasteLabel}
                name="textPaste"
                placeholder={d.examMode.textPastePlaceholder}
                value={textPaste}
                onChange={(event) => {
                  setTextPaste(event.target.value);
                  setTextError(false);
                }}
                rows={10}
                maxLength={20000}
              />
            ) : (
              <div className="space-y-4">
                <Input
                  label={d.examMode.textReferenceAuthorLabel}
                  name="refAuthor"
                  placeholder={d.examMode.textReferenceAuthorPlaceholder}
                  value={refAuthor}
                  onChange={(event) => {
                    setRefAuthor(event.target.value);
                    setTextError(false);
                  }}
                  maxLength={120}
                />
                <Input
                  label={d.examMode.textReferenceWorkLabel}
                  name="refWork"
                  placeholder={d.examMode.textReferenceWorkPlaceholder}
                  value={refWork}
                  onChange={(event) => {
                    setRefWork(event.target.value);
                    setTextError(false);
                  }}
                  maxLength={160}
                />
                <Input
                  label={d.examMode.textReferencePassageLabel}
                  name="refPassage"
                  placeholder={d.examMode.textReferencePassagePlaceholder}
                  value={refPassage}
                  onChange={(event) => setRefPassage(event.target.value)}
                  maxLength={200}
                />
              </div>
            )}

            {textError && (
              <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">
                {d.examMode.textRequired}
              </p>
            )}

            <Button size="lg" className="w-full" onClick={handleTextContinue}>
              {d.practice.continueToRecording}
            </Button>
            {error && (
              <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
            )}
          </motion.div>
        )}

        {step === "presentation" && (
          <motion.div
            key="presentation"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="space-y-6"
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(isBacFrancais ? "text" : "setup")}
                disabled={loadingNextQuestion}
                className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground disabled:opacity-50"
              >
                <ArrowLeft className="h-4 w-4" />
                {d.practice.backToSetup}
              </button>
            </div>

            <div>
              <div className="flex items-center gap-2 text-accent">
                <Icon className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wide">
                  {isBacFrancais
                    ? d.examMode.explicationSectionLabel
                    : d.examMode.presentationSectionLabel}
                </span>
              </div>
              <h2 className="mt-1 text-lg font-semibold tracking-tight">
                {isBacFrancais
                  ? d.examMode.explicationStepSubtitle
                  : d.examMode.presentationStepSubtitle}
              </h2>
              <p className="mt-1 text-sm text-muted">{topic}</p>
            </div>

            {loadingNextQuestion ? (
              <div className="flex items-center gap-2 rounded-3xl border border-accent/30 bg-accent-soft p-5 text-sm text-accent">
                <Loader2 className="h-4 w-4 animate-spin" />
                {d.examMode.movingToInterview}
              </div>
            ) : (
              <RecorderPanel
                key={recorderKey}
                language={LANGUAGE}
                targetDurationMinutes={presentationMinutes}
                analysisMode={analysisMode}
                onFinish={handlePresentationFinish}
                disabled={analyzing}
              />
            )}

            {error && (
              <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
            )}
          </motion.div>
        )}

        {step === "interview" && (
          <motion.div
            key="interview"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="space-y-6"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-accent">
                {d.examMode.interviewSectionLabel}
              </span>
              <span className="text-xs font-medium tabular-nums text-muted">
                {d.examMode.questionProgress
                  .replace("{current}", String(questionNumber))
                  .replace("{total}", String(INTERVIEW_QUESTIONS))}
              </span>
            </div>

            <div className="rounded-3xl border border-accent/30 bg-accent-soft p-5">
              <div className="flex items-center gap-2 text-accent">
                <Icon className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wide">
                  {d.examMode.examinerAsks}
                </span>
              </div>
              {loadingNextQuestion ? (
                <p className="mt-2 flex items-center gap-2 text-sm text-muted">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {d.examMode.examinerThinking}
                </p>
              ) : (
                <p className="mt-2 text-base font-medium leading-relaxed">{currentQuestion}</p>
              )}
            </div>

            {!loadingNextQuestion && (
              <RecorderPanel
                key={recorderKey}
                language={LANGUAGE}
                targetDurationMinutes={PER_TURN_TARGET_MINUTES}
                onFinish={handleInterviewTurnFinish}
                disabled={analyzing}
              />
            )}

            {error && (
              <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
            )}

            {turns.length > 0 && !loadingNextQuestion && (
              <button
                type="button"
                onClick={() => finishExam(turns)}
                disabled={analyzing}
                className="w-full cursor-pointer text-center text-sm text-muted underline-offset-4 transition-colors hover:text-foreground hover:underline disabled:opacity-50"
              >
                {d.examMode.finishNow}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {analyzing && <AnalyzingOverlay />}

      {infoMode && (
        <ExamModeInfoModal
          mode={infoMode}
          icon={EXAM_ICONS[infoMode]}
          dict={d}
          onClose={() => setInfoMode(null)}
        />
      )}
    </div>
  );
}
