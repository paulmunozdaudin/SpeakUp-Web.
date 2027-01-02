"use client";

import { cn } from "@/utils/cn";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, ChevronLeft, RefreshCw, Sparkles, Target, Timer, X, Zap } from "lucide-react";
import type { ChallengeType, SpeechLanguage } from "@/types";
import { CHALLENGE_TYPES } from "@/types";
import { DICTIONARIES, getLocale, useDict } from "@/lib/i18n";
import {
  challengePrompt,
  challengeRequest,
  challengeText,
  dailyChallenge,
  dailyDoneToday,
  DAILY_BONUS_XP,
  fill,
  isSameChallenge,
  randomChallenge,
  type ChallengePick,
} from "@/lib/challenges";
import { CHALLENGE_COLORS, CHALLENGE_ICONS } from "@/components/challenges/challenge-icons";
import { useSessions } from "@/hooks/use-sessions";
import { Button } from "@/components/ui/button";
import { RecorderPanel } from "@/components/recording/recorder-panel";
import { CharacterPicker } from "@/components/challenges/character-picker";
import { CHARACTER_COPY, savedCharacter, saveCharacter, type CharacterId } from "@/lib/hologram-characters";
import {
  EMPTY_EYE_STATS,
  eyeContactResult,
  HologramStage,
  type EyeContactStats,
} from "@/components/challenges/hologram-stage";
import { AnalyzingOverlay, type AnalyzingTake } from "@/components/recording/analyzing-overlay";
import { analyzeAndSave, wantsReport } from "@/services/analysis.service";
import { PAUSE_SECONDS } from "@/lib/spoken-pauses";
import { findFillers, type FoundFiller } from "@/services/analysis/fillers";
import { checkFreeQuota, QuotaExceededError } from "@/services/sessions.service";
import { paywallHref } from "@/lib/paywall-entry";
import { READING_PACE } from "@/lib/challenge-report";
import { KEEP_VOICE_UP_TO, keepTake } from "@/lib/take-audio";
import type { PauseEvent } from "@/hooks/use-speech-recorder";
import type { AudioSegment } from "@/lib/pcm-capture";
import type { StopPiece } from "@/lib/reading-stops";
import { reportClientError } from "@/utils/report-error";
import { useNativeApp } from "@/hooks/use-native-app";
import { usePracticeTracker } from "@/hooks/use-practice-tracker";
import { useScreen } from "@/hooks/use-screen";
import { practiceKind } from "@/lib/practice-tracking";
import { useImmersive } from "@/hooks/use-immersive";
import { primeAudio } from "@/hooks/use-speech-recorder";

/** For the wait; null while a word is in doubt: the result will settle it, and
 *  the number could change. */
const surelyFillers = (found: FoundFiller[]) => (found.some((hit) => hit.doubt) ? null : found.map((hit) => hit.word));

/** Same floor as /practice and /api/analyze. */
const MIN_SPEECH_SECONDS = 30;

/** The ones whose result tells how they were told and where they paused. */
const isTalk = (type: ChallengeType) => type === "improvise" || type === "story" || type === "explain";
/** The ones with the new result, where the voice can be heard. */
const keepsVoice = (type: ChallengeType) => type === "reading" || type === "noFillers" || isTalk(type);

export default function ChallengePlayPage() {
  const d = useDict();
  const c = d.challenges;
  const router = useRouter();
  const { sessions } = useSessions();
  // In the app a challenge takes the whole screen, from the first step.
  const native = useNativeApp();
  useImmersive(native);

  const [type, setType] = useState<ChallengeType>("improvise");
  const [isDaily, setIsDaily] = useState(false);
  const [pick, setPick] = useState<ChallengePick | null>(null);
  // SSR-safe default; the visitor's real locale is applied after mount.
  const [language, setLanguage] = useState<SpeechLanguage>("en");
  const [step, setStep] = useState<"intro" | "record">("intro");
  /** The recorder that starts by itself: only the one reached from the
   *  intro's button, never one remounted after a retry or an error. */
  const [autoStartKey, setAutoStartKey] = useState<number | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [take, setTake] = useState<AnalyzingTake | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [recorderKey, setRecorderKey] = useState(0);
  const [starting, setStarting] = useState(false);
  const tracker = usePracticeTracker();
  useScreen(analyzing ? "analyzing" : `challenge_${step}`);

  // The challenge comes from the URL (?type=…&daily=1) and the topic is
  // drawn at random — both only knowable in the browser, so resolved after
  // mount rather than during render (keeps SSR and hydration in sync).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const typeParam = params.get("type");
    const today = dailyChallenge();
    const daily = params.get("daily") === "1";
    const resolvedType = CHALLENGE_TYPES.includes(typeParam as ChallengeType)
      ? (typeParam as ChallengeType)
      : today.type;
    /* eslint-disable react-hooks/set-state-in-effect */
    setType(resolvedType);
    setIsDaily(daily && resolvedType === today.type);
    setPick(
      daily && resolvedType === today.type
        ? today
        : randomChallenge(resolvedType),
    );
    setLanguage(getLocale());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const Icon = CHALLENGE_ICONS[type];
  const typeCopy = c.types[type];

  /** Whether a challenge may start: Premium, or the free practice still
   *  to do — checked before recording, never after. Otherwise: the
   *  Premium screen. */
  async function canStart(): Promise<boolean> {
    try {
      await checkFreeQuota();
      return true;
    } catch (e) {
      if (e instanceof QuotaExceededError) {
        router.push(paywallHref("challenge", type));
        return false;
      }
      return true; // Couldn't check (offline…): the save will check again.
    }
  }

  // "Look at me": eye contact counted while the take is being recorded.
  const eyeStatsRef = useRef<EyeContactStats>({ ...EMPTY_EYE_STATS });
  const [recordingNow, setRecordingNow] = useState(false);
  function handleRecording(recording: boolean) {
    setRecordingNow(recording);
    if (recording) tracker.begin(practiceKind("challenge", type));
  }
  const micLevelRef = useRef(0);
  const liveChunkRef = useRef<(() => AudioSegment | null) | null>(null);
  const isEyeContact = type === "eyeContact";
  useEffect(() => {
    eyeStatsRef.current = { ...EMPTY_EYE_STATS, questions: [] };
  }, [recorderKey]);
  // …and who you face: the last one picked on this device.
  const [character, setCharacter] = useState<CharacterId>("audience");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCharacter(savedCharacter());
  }, []);
  function pickCharacter(id: CharacterId) {
    setCharacter(id);
    saveCharacter(id);
  }

  /** The topic shown and judged: each character brings its own (the
   *  audience uses the general improvisation topics). */
  function promptFor(p: ChallengePick): string {
    const topics = CHARACTER_COPY[language][character].topics;
    return isEyeContact && topics.length ? topics[p.index % topics.length] : challengePrompt(p, language);
  }

  async function begin() {
    if (!pick || starting) return;
    // This tap is the one that starts the recording (after a 3-second
    // countdown on the next screen), so the audio is unlocked now.
    primeAudio();
    setAutoStartKey(recorderKey);
    setStarting(true);
    const ok = await canStart();
    setStarting(false);
    if (ok) setStep("record");
  }

  async function anotherOne() {
    if (!pick) return;
    setPick(randomChallenge(type, pick.index));
    // Off the daily one now, so no bonus for this take.
    setIsDaily(false);
    setError(null);
    setRecorderKey((k) => k + 1);
  }

  async function handleFinish(
    transcript: string,
    durationSeconds: number,
    _frames?: unknown,
    pauses?: PauseEvent[],
    stopPieces?: StopPiece[],
    voice?: Blob,
  ) {
    if (!pick) return;
    if (durationSeconds < MIN_SPEECH_SECONDS) {
      setError(d.practice.tooShort);
      setRecorderKey((k) => k + 1);
      return;
    }
    setError(null);
    setTake({
      transcript,
      durationSeconds,
      language: language,
      ...((type === "noFillers" || isTalk(type)) && wantsReport()
        ? { fillers: surelyFillers(findFillers(transcript, language)) }
        : {}),
      ...(type === "reading" && wantsReport() ? { pace: READING_PACE } : {}),
    });
    setAnalyzing(true);
    tracker.stage("analysis");
    try {
      let { title, topic } = challengeRequest(pick, language);
      if (isEyeContact) {
        // Who was being convinced, the topic they brought and the
        // questions they asked, so the take is judged in that context.
        const who = CHARACTER_COPY[language][character];
        const typeCopyLang = DICTIONARIES[language].challenges.types.eyeContact;
        const prompt = promptFor(pick);
        title = `${typeCopyLang.name} · ${who.name}: ${prompt}`;
        const asked = eyeStatsRef.current.questions;
        topic = `${DICTIONARIES[language].challenges.goal}: ${typeCopyLang.goal} — ${prompt} (${who.name})${
          asked.length ? ` — ${asked.join(" / ")}` : ""
        }`;
      }
      const daily =
        isDaily &&
        isSameChallenge(pick, dailyChallenge()) &&
        !dailyDoneToday(sessions);
      const session = await analyzeAndSave({
        transcript,
        title,
        topic,
        mode: "challenge",
        language,
        durationSeconds: Math.max(durationSeconds, 1),
        targetDurationMinutes: 1,
        analysisMode: "voice",
        pauses,
        stopPieces,
        eyeContact: isEyeContact ? eyeContactResult(eyeStatsRef.current) : undefined,
        sourceText: challengeText(pick, language) ?? undefined,
        challenge: {
          type: pick.type,
          prompt: promptFor(pick),
          daily,
        },
      });
      tracker.complete(session);
      // Not waited for: the result opens just as fast.
      if (voice && session.analysis.challengeEval?.report) keepTake(session, type, voice);
      router.push(`/results/${session.id}`);
    } catch (e) {
      tracker.stage("error");
      setAnalyzing(false);
      if (e instanceof QuotaExceededError) {
        router.push(paywallHref("challenge", type));
        return;
      }
      reportClientError("analysis", e instanceof Error ? e.message : String(e));
      setError(e instanceof Error ? e.message : d.auth.genericError);
      setRecorderKey((k) => k + 1);
    }
  }

  const text = pick ? challengeText(pick, language) : null;
  // A reading follows its text; everything else is built in three parts.
  const st = d.appUi.stages;
  const stages =
    type === "reading"
      ? undefined
      : type === "story"
        ? [st.beginning, st.middle, st.end]
        : [st.idea, st.example, st.closing];

  return (
    <div className="relative mx-auto max-w-2xl">
      <AnimatePresence mode="wait">
        {step === "intro" && native ? (
          <motion.div
            key="intro-app"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="relative pb-24"
          >
            <Link href="/challenges" className="-ml-1 inline-flex items-center text-[13px] font-semibold text-muted">
              <ChevronLeft className="h-4.5 w-4.5" />
              {c.backToChallenges}
            </Link>

            <div className="mt-5 flex flex-col items-center text-center">
              <span
                className="flex h-[84px] w-[84px] items-center justify-center rounded-[28px]"
                style={{
                  backgroundColor: `color-mix(in srgb, ${CHALLENGE_COLORS[type]} 20%, transparent)`,
                  color: CHALLENGE_COLORS[type],
                  boxShadow: `0 20px 60px -18px ${CHALLENGE_COLORS[type]}`,
                }}
              >
                <Icon className="h-10 w-10" />
              </span>
              {isDaily && (
                <p className="mt-4 text-xs font-bold uppercase tracking-[0.07em] text-accent">{c.dailyTitle}</p>
              )}
              <h1 className={isDaily ? "mt-1 text-[30px] font-bold leading-tight tracking-tight" : "mt-4 text-[30px] font-bold leading-tight tracking-tight"}>
                {typeCopy.name}
              </h1>
              <p className="mt-1.5 max-w-xs text-[15px] leading-snug text-muted">{typeCopy.description}</p>
              <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
                <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--xp)_15%,transparent)] px-2.5 py-1 text-[var(--xp)]">
                  <Zap className="h-3.5 w-3.5" fill="currentColor" />
                  {fill(d.appUi.xpEarnUpTo, { n: isDaily ? 100 + DAILY_BONUS_XP : 100 })}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-muted">
                  <Timer className="h-3.5 w-3.5" />1 {d.appUi.minuteShort}
                </span>
              </div>
            </div>

            <div className="mt-6 divide-y divide-border rounded-3xl bg-surface">
              <div className="flex items-start gap-3 p-4">
                <Target className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
                <p className="text-sm leading-relaxed">
                  <span className="font-semibold">{c.goal}: </span>
                  {typeCopy.goal}
                </p>
              </div>
              <div className="flex items-center gap-3 p-4">
                <Sparkles className="h-4.5 w-4.5 shrink-0 text-accent" />
                <p className="text-sm">{d.appUi.challengeSurprise}</p>
              </div>
            </div>

            {isEyeContact && <CharacterPicker value={character} onChange={pickCharacter} className="mt-5" />}

            <div className="fixed inset-x-0 bottom-0 z-30 bg-[linear-gradient(to_top,var(--background)_70%,transparent)] px-5 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-7">
              <button
                type="button"
                onClick={begin}
                disabled={!pick || starting}
                className="mx-auto flex h-[54px] w-full max-w-md cursor-pointer items-center justify-center gap-2 rounded-[18px] bg-accent text-base font-semibold text-white shadow-[0_18px_40px_-16px_#4f46e5] disabled:opacity-60"
              >
                {d.appUi.challengeStart}
                <ArrowRight className="h-4.5 w-4.5" />
              </button>
            </div>
          </motion.div>
        ) : step === "intro" ? (
          <motion.div
            key="intro"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="space-y-8"
          >
            <Link
              href="/challenges"
              className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              {c.backToChallenges}
            </Link>

            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent text-white">
                <Icon className="h-7 w-7" />
              </span>
              <div className="min-w-0">
                {isDaily && (
                  <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                    {c.dailyTitle} · {fill(c.dailyBonus, { bonus: DAILY_BONUS_XP })}
                  </p>
                )}
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  {typeCopy.name}
                </h1>
                <p className="mt-1.5 text-[15px] text-muted">{typeCopy.description}</p>
                <p className="app-only mt-2.5 inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--xp)_15%,transparent)] px-2.5 py-1 text-xs font-bold text-[var(--xp)]">
                  <Zap className="h-3.5 w-3.5" fill="currentColor" />
                  {fill(d.appUi.xpEarnUpTo, { n: isDaily ? 100 + DAILY_BONUS_XP : 100 })}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4">
              <Target className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
              <p className="text-sm leading-relaxed">
                <span className="font-semibold">{c.goal}: </span>
                {typeCopy.goal}
              </p>
            </div>

            {isEyeContact && <CharacterPicker value={character} onChange={pickCharacter} />}

            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-accent/50 bg-accent-soft/40 px-6 py-10 text-center">
              <Sparkles className="h-7 w-7 text-accent" />
              <p className="mt-3 text-lg font-semibold tracking-tight">{c.surprise}</p>
            </div>

            <Button
              size="lg"
              className="h-14 w-full rounded-2xl bg-accent text-base transition-transform"
              onClick={begin}
              disabled={!pick || starting}
            >
              {c.startCta}
              <ArrowRight className="h-4.5 w-4.5" />
            </Button>
          </motion.div>
        ) : native ? (
          <motion.div
            key="record"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className={text ? "relative pb-16 text-center" : "relative text-center"}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-x-4 -top-24 -z-10 h-[640px] hidden"
            />
            <div className="flex items-center justify-between text-[13px] font-semibold text-muted">
              <Link href="/challenges" className="inline-flex items-center gap-1">
                <X className="h-4 w-4" />
                {d.appUi.exit}
              </Link>
              <button
                type="button"
                onClick={anotherOne}
                disabled={analyzing}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1.5 text-foreground disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {c.anotherTopic}
              </button>
            </div>

            {isEyeContact && (
              <div className="mt-4">
                <HologramStage key={recorderKey} recording={recordingNow} statsRef={eyeStatsRef} character={character} levelRef={micLevelRef} language={language} topic={pick ? promptFor(pick) : undefined} liveChunkRef={liveChunkRef} size={172} />
              </div>
            )}

            {pick && (
              <motion.div
                key={`${pick.type}-${pick.index}-${language}`}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className={text || isEyeContact ? "mb-36 mt-5" : "mb-8 mt-7"}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-accent">
                  {typeCopy.name}
                </p>
                <h1 className={cn("mt-2 font-bold leading-[1.2] tracking-tight", isEyeContact ? "text-[21px]" : "text-[25px]")}>
                  {promptFor(pick)}
                </h1>
                {text && (
                  <p className="mt-4 rounded-3xl bg-surface p-4 text-left text-[17px] leading-relaxed">{text}</p>
                )}
              </motion.div>
            )}

            <RecorderPanel
              key={recorderKey}
              language={language}
              targetDurationMinutes={1}
              analysisMode="voice"
              onFinish={handleFinish}
              measureStops={type === "reading"}
              measurePauses={isTalk(type) && wantsReport() ? PAUSE_SECONDS : undefined}
              keepVoiceUpTo={keepsVoice(type) && wantsReport() ? KEEP_VOICE_UP_TO : undefined}
              disabled={analyzing}
              stages={stages}
              stageHints={d.appUi.stageHints[type]}
              compact={!!text || isEyeContact}
              onRecordingChange={handleRecording}
              levelRef={micLevelRef}
              liveChunkRef={liveChunkRef}
              autoStart={autoStartKey === recorderKey}
            />

            {error && (
              <p className="mt-4 rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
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
            <div className="flex items-center justify-between gap-3">
              <Link
                href="/challenges"
                className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                {c.backToChallenges}
              </Link>
              <button
                type="button"
                onClick={anotherOne}
                disabled={analyzing}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:text-foreground disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {c.anotherTopic}
              </button>
            </div>

            {isEyeContact && <HologramStage key={recorderKey} recording={recordingNow} statsRef={eyeStatsRef} character={character} levelRef={micLevelRef} language={language} topic={pick ? promptFor(pick) : undefined} liveChunkRef={liveChunkRef} />}

            {pick && (
              <motion.div
                key={`${pick.type}-${pick.index}-${language}`}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="relative overflow-hidden rounded-3xl border border-border p-6"
              >
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-accent">
                  <Icon className="h-3.5 w-3.5" />
                  {typeCopy.name} · {text ? c.yourText : c.yourTopic}
                </p>
                <h1 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
                  {promptFor(pick)}
                </h1>
                {text && (
                  <p className="mt-4 text-[17px] leading-relaxed sm:text-lg">{text}</p>
                )}
                <p className="mt-4 text-xs text-muted">{c.readyHint}</p>
              </motion.div>
            )}

            <RecorderPanel
              key={recorderKey}
              language={language}
              targetDurationMinutes={1}
              analysisMode="voice"
              onFinish={handleFinish}
              measureStops={type === "reading"}
              measurePauses={isTalk(type) && wantsReport() ? PAUSE_SECONDS : undefined}
              keepVoiceUpTo={keepsVoice(type) && wantsReport() ? KEEP_VOICE_UP_TO : undefined}
              disabled={analyzing}
              onRecordingChange={handleRecording}
              levelRef={micLevelRef}
              liveChunkRef={liveChunkRef}
              autoStart={autoStartKey === recorderKey}
              stages={stages}
              stageHints={d.appUi.stageHints[type]}
            />

            {error && (
              <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">
                {error}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {analyzing && <AnalyzingOverlay take={take} expectedMs={4500} />}
    </div>
  );
}
