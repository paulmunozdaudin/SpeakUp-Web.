"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  FileText,
  MessageSquare,
  Mic,
  Presentation,
  Rocket,
  ScrollText,
  Video,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type {
  AnalysisMode,
  PracticeMode,
  SpeechLanguage,
  TargetDuration,
} from "@/types";
import { GENERIC_PRACTICE_MODES, PRACTICE_PICKER_MODES } from "@/types";
import { cn } from "@/utils/cn";
import { getLocale } from "@/lib/i18n";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ModeSelector } from "@/components/recording/mode-selector";
import { AnalysisModeSelector } from "@/components/recording/analysis-mode-selector";
import { DurationSelector } from "@/components/recording/duration-selector";
import { LanguageSelector } from "@/components/recording/language-selector";
import { RecorderPanel } from "@/components/recording/recorder-panel";
import { AnalyzingOverlay, type AnalyzingTake } from "@/components/recording/analyzing-overlay";
import { analyzeAndSave } from "@/services/analysis.service";
import { checkFreeQuota, QuotaExceededError } from "@/services/sessions.service";
import { paywallHref } from "@/lib/paywall-entry";
import { QuotaExceededNotice } from "@/components/billing/quota-exceeded-notice";
import { useDict } from "@/lib/i18n";
import { usePracticeTracker } from "@/hooks/use-practice-tracker";
import { useScreen } from "@/hooks/use-screen";
import { practiceKind } from "@/lib/practice-tracking";
import { useNativeApp } from "@/hooks/use-native-app";
import { PracticeList } from "@/components/app/practice-list";
import type { CapturedFrame } from "@/utils/video-frames";
import type { PauseEvent } from "@/hooks/use-speech-recorder";
import { reportClientError } from "@/utils/report-error";
import { isNativeApp } from "@/lib/native";

/** Below this, there just isn't enough speech for the AI to say anything
 *  meaningful about clarity, pacing or structure. */
const MIN_SPEECH_SECONDS = 30;

interface SessionConfig {
  mode: PracticeMode;
  title: string;
  topic: string;
  targetDurationMinutes: TargetDuration;
  language: SpeechLanguage;
  analysisMode: AnalysisMode;
}

const fieldLabel = "block text-[13px] font-semibold uppercase tracking-wide text-muted";

/** One option of the app's segmented pickers. */
const segment = (active: boolean) =>
  cn(
    "flex cursor-pointer flex-col items-center gap-2 rounded-2xl px-2 py-3.5 text-center",
    active ? "bg-accent text-white" : "bg-surface text-muted",
  );

const PICKER_ICONS: Partial<Record<PracticeMode, LucideIcon>> = {
  presentation: Presentation,
  "startup-pitch": Rocket,
  "project-defense": ScrollText,
};

export default function PracticePage() {
  const d = useDict();
  const native = useNativeApp();
  const router = useRouter();
  // "choose" = the section picker (presentation vs. challenges vs. exams)
  // every "Start practicing" CTA lands on; deep links skip straight to setup.
  const [step, setStep] = useState<"choose" | "setup" | "record">("choose");
  const [config, setConfig] = useState<SessionConfig>(() => ({
    mode: "presentation",
    title: "",
    topic: "",
    targetDurationMinutes: 3,
    // SSR-safe default (matches getServerLocale()) — the server can't see
    // localStorage or the URL, so both are applied for real in the effect
    // below right after mount instead of here.
    language: "en",
    analysisMode: "voice",
  }));

  // Deep links from marketing pages (e.g. ?mode=grand-oral&lang=fr) preselect
  // a mode/language so a visitor lands ready to just hit record; otherwise
  // this falls back to the visitor's stored/browser locale. Applied in an
  // effect (not the initial state) because the server can't see
  // window.location.search or localStorage — computing it up front would
  // desync the SSR markup from the client's first render.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get("mode");
    const langParam = params.get("lang");
    const mode = GENERIC_PRACTICE_MODES.includes(modeParam as PracticeMode)
      ? (modeParam as PracticeMode)
      : null;
    const language: SpeechLanguage =
      langParam === "es" || langParam === "en" || langParam === "fr"
        ? langParam
        : getLocale();
    // Reading the URL/localStorage is exactly the "external platform API"
    // case this rule's own guidance carves out — there's no React state
    // to derive this from, and it can only be known once mounted in the
    // browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConfig((c) => ({
      ...c,
      ...(mode ? { mode } : {}),
      language,
    }));
    if (mode || params.get("section") === "presentation") setStep("setup");
  }, []);
  const [titleError, setTitleError] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [take, setTake] = useState<AnalyzingTake | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [recorderKey, setRecorderKey] = useState(0);
  const tracker = usePracticeTracker();
  useScreen(analyzing ? "analyzing" : `practice_${step}`);

  async function handleContinue() {
    if (!config.title.trim()) {
      setTitleError(true);
      return;
    }
    setError(null);
    setQuotaExceeded(false);
    // Checked before the recorder even opens — otherwise a free user over
    // quota would record a full take and pay for an AI analysis that
    // createSession() rejects at the very last step.
    try {
      await checkFreeQuota();
    } catch (e) {
      if (e instanceof QuotaExceededError) {
        // In the app the limit leads straight to the Premium screen; the
        // website shows the notice with its button.
        if (isNativeApp()) router.push(paywallHref("practice"));
        else setQuotaExceeded(true);
      } else {
        reportClientError("quota-check", e instanceof Error ? e.message : String(e));
        setError(e instanceof Error ? e.message : d.auth.genericError);
      }
      return;
    }
    setStep("record");
  }

  async function handleFinish(
    transcript: string,
    durationSeconds: number,
    frames?: CapturedFrame[],
    pauses?: PauseEvent[],
  ) {
    if (durationSeconds < MIN_SPEECH_SECONDS) {
      setError(d.practice.tooShort);
      setRecorderKey((k) => k + 1); // remount RecorderPanel back to idle
      return;
    }
    setError(null);
    setTake({ transcript, durationSeconds, language: config.language });
    setAnalyzing(true);
    tracker.stage("analysis");
    try {
      const session = await analyzeAndSave({
        transcript,
        title: config.title.trim(),
        topic: config.topic.trim(),
        mode: config.mode,
        language: config.language,
        durationSeconds: Math.max(durationSeconds, 1),
        targetDurationMinutes: config.targetDurationMinutes,
        analysisMode: config.analysisMode,
        frames,
        pauses,
      });
      tracker.complete(session);
      router.push(`/results/${session.id}`);
    } catch (e) {
      tracker.stage("error");
      setAnalyzing(false);
      reportClientError("analysis", e instanceof Error ? e.message : String(e));
      setError(e instanceof Error ? e.message : d.auth.genericError);
      setRecorderKey((k) => k + 1); // remount RecorderPanel back to idle
    }
  }

  return (
    <div className="relative mx-auto max-w-2xl">
      <AnimatePresence mode="wait">
        {step === "choose" ? (
          <motion.div
            key="choose"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="mx-auto max-w-md"
          >
            <h1 className="text-[34px] font-bold leading-[1.08] tracking-tight">{d.appHome.chooseTitle}</h1>
            <p className="mt-3 text-[15px] leading-snug text-muted">{d.appHome.chooseSubtitle}</p>
            <PracticeList className="mt-6" onPresentation={() => setStep("setup")} />
            <Link
              href="/challenges"
              className="mt-6 flex items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3.5 text-[14px] font-medium text-muted active:opacity-70"
            >
              {d.appHome.challengesElsewhere}
              <ChevronRight className="h-4.5 w-4.5 shrink-0" />
            </Link>
          </motion.div>
        ) : step === "setup" ? (
          <motion.div
            key="setup"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className={native ? "space-y-6" : "space-y-10"}
          >
            {native ? (
              <>
                <div>
                  <button
                    type="button"
                    onClick={() => setStep("choose")}
                    aria-label={d.appLegal.back}
                    className="-ml-2 mb-2 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-muted"
                  >
                    <ArrowLeft className="h-5.5 w-5.5" />
                  </button>
                  <h1 className="text-[34px] font-bold leading-none tracking-tight">
                    {d.appHome.newPractice}
                  </h1>
                </div>

                <div className="space-y-2.5">
                  <span className={fieldLabel}>{d.appHome.topicLabel}</span>
                  <div className="space-y-2.5 rounded-3xl bg-surface p-3">
                    <Input
                      name="title"
                      icon={<FileText className="h-4 w-4" />}
                      placeholder={d.practice.titlePlaceholder}
                      value={config.title}
                      onChange={(event) => {
                        setConfig((c) => ({ ...c, title: event.target.value }));
                        if (event.target.value.trim()) setTitleError(false);
                      }}
                      error={titleError ? d.practice.titleRequired : undefined}
                      maxLength={120}
                    />
                    <Input
                      name="topic"
                      icon={<MessageSquare className="h-4 w-4" />}
                      placeholder={d.practice.topicPlaceholder}
                      value={config.topic}
                      onChange={(event) => setConfig((c) => ({ ...c, topic: event.target.value }))}
                      maxLength={160}
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <span className={fieldLabel}>{d.appHome.typeLabel}</span>
                  <div className="grid grid-cols-3 gap-2">
                    {PRACTICE_PICKER_MODES.map((mode) => {
                      const Icon = PICKER_ICONS[mode] ?? Presentation;
                      const active = config.mode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setConfig((c) => ({ ...c, mode }))}
                          className={segment(active)}
                        >
                          <Icon className="h-5.5 w-5.5" />
                          <span className="text-[13px] font-semibold leading-tight">{d.modes[mode]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <span className={fieldLabel}>{d.appHome.captureLabel}</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { mode: "voice", icon: Mic, label: d.practice.analysisModeVoiceTitle },
                        { mode: "video", icon: Video, label: d.practice.analysisModeVideoTitle },
                      ] as const
                    ).map((option) => (
                      <button
                        key={option.mode}
                        type="button"
                        onClick={() => setConfig((c) => ({ ...c, analysisMode: option.mode }))}
                        className={segment(config.analysisMode === option.mode)}
                      >
                        <option.icon className="h-5.5 w-5.5" />
                        <span className="text-[13px] font-semibold leading-tight">{option.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <span className={fieldLabel}>{d.practice.durationLabel}</span>
                  <DurationSelector
                    variant="premium"
                    value={config.targetDurationMinutes}
                    onChange={(targetDurationMinutes) =>
                      setConfig((c) => ({ ...c, targetDurationMinutes }))
                    }
                  />
                </div>

                <div className="space-y-2.5">
                  <span className={fieldLabel}>{d.practice.languageLabel}</span>
                  <LanguageSelector
                    variant="premium"
                    value={config.language}
                    onChange={(language) => setConfig((c) => ({ ...c, language }))}
                  />
                </div>

                <Button
                  size="lg"
                  className="h-14 w-full rounded-2xl bg-accent text-base"
                  onClick={handleContinue}
                >
                  {d.practice.startPracticeCta}
                  <ArrowRight className="h-4.5 w-4.5" />
                </Button>
                {quotaExceeded && <QuotaExceededNotice />}
                {error && (
                  <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
                )}
              </>
            ) : (
              <>
            <div>
              <button
                type="button"
                onClick={() => setStep("choose")}
                className="mb-5 inline-flex cursor-pointer items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                {d.practice.backToSections}
              </button>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                {d.practice.setupTitle}
              </h1>
              <p className="mt-2 text-[15px] text-muted">{d.practice.setupSubtitle}</p>
            </div>

            <div className="space-y-3">
              <span className="flex items-center gap-2.5 text-sm font-semibold uppercase tracking-wide text-muted">
                <span className="flex h-5.5 w-5.5 items-center justify-center rounded-md border border-border bg-surface-muted text-[11px] font-bold text-muted">
                  1
                </span>
                {d.practice.analysisModeLabel}
              </span>
              <AnalysisModeSelector
                variant="premium"
                value={config.analysisMode}
                onChange={(analysisMode) => setConfig((c) => ({ ...c, analysisMode }))}
              />
            </div>

            <div className="space-y-3">
              <span className="flex items-center gap-2.5 text-sm font-semibold uppercase tracking-wide text-muted">
                <span className="flex h-5.5 w-5.5 items-center justify-center rounded-md border border-border bg-surface-muted text-[11px] font-bold text-muted">
                  2
                </span>
                {d.practice.modeLabel}
              </span>
              <ModeSelector
                variant="premium"
                value={config.mode}
                onChange={(mode) => setConfig((c) => ({ ...c, mode }))}
              />
            </div>

            <div className="space-y-3">
              <span className="flex items-center gap-2.5 text-sm font-semibold uppercase tracking-wide text-muted">
                <span className="flex h-5.5 w-5.5 items-center justify-center rounded-md border border-border bg-surface-muted text-[11px] font-bold text-muted">
                  3
                </span>
                {d.practice.contentSectionLabel}
              </span>
              <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
                <Input
                  name="title"
                  icon={<FileText className="h-4 w-4" />}
                  placeholder={d.practice.titlePlaceholder}
                  value={config.title}
                  onChange={(event) => {
                    setConfig((c) => ({ ...c, title: event.target.value }));
                    if (event.target.value.trim()) setTitleError(false);
                  }}
                  error={titleError ? d.practice.titleRequired : undefined}
                  maxLength={120}
                />
                <Input
                  name="topic"
                  icon={<MessageSquare className="h-4 w-4" />}
                  placeholder={d.practice.topicPlaceholder}
                  value={config.topic}
                  onChange={(event) =>
                    setConfig((c) => ({ ...c, topic: event.target.value }))
                  }
                  maxLength={160}
                />
              </div>
            </div>

            <div className="grid gap-8 sm:grid-cols-2">
              <div className="space-y-3">
                <span className="flex items-center gap-2.5 text-sm font-semibold uppercase tracking-wide text-muted">
                  <span className="flex h-5.5 w-5.5 items-center justify-center rounded-md border border-border bg-surface-muted text-[11px] font-bold text-muted">
                    4
                  </span>
                  {d.practice.durationLabel}
                </span>
                <DurationSelector
                  variant="premium"
                  value={config.targetDurationMinutes}
                  onChange={(targetDurationMinutes) =>
                    setConfig((c) => ({ ...c, targetDurationMinutes }))
                  }
                />
              </div>
              <div className="space-y-3">
                <span className="flex items-center gap-2.5 text-sm font-semibold uppercase tracking-wide text-muted">
                  <span className="flex h-5.5 w-5.5 items-center justify-center rounded-md border border-border bg-surface-muted text-[11px] font-bold text-muted">
                    5
                  </span>
                  {d.practice.languageLabel}
                </span>
                <LanguageSelector
                  variant="premium"
                  value={config.language}
                  onChange={(language) =>
                    setConfig((c) => ({ ...c, language }))
                  }
                />
              </div>
            </div>

            <Button
              size="lg"
              className="h-14 w-full rounded-2xl bg-accent text-base transition-transform hover:"
              onClick={handleContinue}
            >
              {d.practice.startPracticeCta}
              <ArrowRight className="h-4.5 w-4.5" />
            </Button>
            {quotaExceeded && <QuotaExceededNotice />}
            {error && (
              <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">
                {error}
              </p>
            )}
              </>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="record"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="space-y-6"
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  tracker.leave();
                  setStep("setup");
                }}
                disabled={analyzing}
                className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground disabled:opacity-50"
              >
                <ArrowLeft className="h-4 w-4" />
                {d.practice.backToSetup}
              </button>
            </div>

            <div>
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                {config.title}
              </h1>
              {config.topic && (
                <p className="mt-1 text-sm text-muted">{config.topic}</p>
              )}
            </div>

            <RecorderPanel
              key={recorderKey}
              language={config.language}
              targetDurationMinutes={config.targetDurationMinutes}
              analysisMode={config.analysisMode}
              onFinish={handleFinish}
              onRecordingChange={(recording) => {
                if (recording) tracker.begin(practiceKind(config.mode));
              }}
              disabled={analyzing}
            />

            {error && (
              <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">
                {error}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {analyzing && <AnalyzingOverlay take={take} />}
    </div>
  );
}
