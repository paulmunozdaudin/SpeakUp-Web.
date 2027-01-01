"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Ear, Mic, Pause, Play, RotateCcw, Square, Video } from "lucide-react";
import { useSpeechRecorder } from "@/hooks/use-speech-recorder";
import type { PauseEvent, RecorderErrorCode } from "@/hooks/use-speech-recorder";
import { useVideoRecorder } from "@/hooks/use-video-recorder";
import type { VideoRecorderErrorCode } from "@/hooks/use-video-recorder";
import { extractSampledFrames, type CapturedFrame } from "@/utils/video-frames";
import { Button } from "@/components/ui/button";
import { useDict } from "@/lib/i18n";
import type { Dictionary } from "@/lib/i18n/translations";
import { formatDuration } from "@/utils/format";
import { cn } from "@/utils/cn";
import { reportClientError } from "@/utils/report-error";
import { transcribePieces, transcribeRecording } from "@/services/transcription.service";
import type { StopPiece } from "@/lib/reading-stops";
import type { AudioSegment } from "@/lib/pcm-capture";
import { readyToRecord } from "@/lib/ai-consent";
import { hapticTap } from "@/lib/native";
import { fill } from "@/lib/challenges";
import { useNativeApp } from "@/hooks/use-native-app";
import { useImmersive } from "@/hooks/use-immersive";
import { Ring } from "@/components/app/ring";
import type { AnalysisMode, SpeechLanguage, TargetDuration } from "@/types";

interface RecorderPanelProps {
  language: SpeechLanguage;
  targetDurationMinutes: TargetDuration;
  /** "voice" (default) uses only the mic; "video" also captures the camera
   *  and hands sampled frames back through onFinish. */
  analysisMode?: AnalysisMode;
  onFinish: (
    transcript: string,
    durationSeconds: number,
    frames?: CapturedFrame[],
    pauses?: PauseEvent[],
    /** See measureStops; undefined when the stops couldn't be measured. */
    stopPieces?: StopPiece[],
    /** The whole take (WAV), to listen to it: see keepVoiceUpTo. */
    voice?: Blob,
  ) => void;
  /** Also hand over the voice itself, if it lasts up to these seconds. */
  keepVoiceUpTo?: number;
  /** Surprise reading: also find where the reader stopped. */
  measureStops?: boolean;
  /** Talks: also find the pauses at least this long (seconds). */
  measurePauses?: number;
  disabled?: boolean;
  /** App only: the parts of the answer, lit one after another as the time
   *  goes by (e.g. idea → example → closing). */
  stages?: string[];
  /** What to do in each stage (same order), or one line for the whole take. */
  stageHints?: string[];
  /** App only: a smaller timer, for screens that also show a text to read. */
  compact?: boolean;
  /** Told whenever recording starts, pauses or stops. */
  onRecordingChange?: (recording: boolean) => void;
  /** Kept up to date with the microphone level (0–1), for screens that
   *  react to the voice without re-rendering on every change. */
  levelRef?: React.MutableRefObject<number>;
  /** Filled with a way to take the audio recorded since the last call. */
  liveChunkRef?: React.MutableRefObject<(() => AudioSegment | null) | null>;
  /** Starts by itself after a short countdown (the tap that led here
   *  unlocked the audio: primeAudio). A tap on the button starts at once. */
  autoStart?: boolean;
}

/** Grace period after Stop, so the recognizer's last async result lands
 *  before we read the final transcript and hand off to analysis. */
const STOP_GRACE_MS = 500;
/** How long the pieces between silences may still take once the text is in;
 *  after that the result goes on with the stops unmeasured. */
const PIECES_GRACE_MS = 8000;
/** How much each bar of the level meter reacts: highest in the middle. */
const LEVEL_SHAPE = [0.45, 0.65, 0.85, 1, 1.1, 1, 0.85, 0.65, 0.45];

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** The server transcript (from the full recorded audio) is the more
 *  accurate one; the live browser transcript is the fallback — and also
 *  wins if the server one came back suspiciously short next to it. */
interface FailedTake {
  segments: AudioSegment[];
  backup: AudioSegment | null;
  elapsed: number;
  live: string;
  pauses?: PauseEvent[];
  frames?: CapturedFrame[];
  measureStops?: boolean;
  measurePauses?: number;
  voice?: Blob;
}

/** Turns a take's audio into text: the sample capture first, then the
 *  browser's own recording of it. `serverFailed` when every request
 *  failed (rather than coming back with no words). */
async function transcribeTake(
  take: FailedTake,
  language: SpeechLanguage,
): Promise<{ text: string | null; serverFailed: boolean; stopPieces?: StopPiece[] }> {
  // Alongside the main transcription, so the wait is hardly any longer.
  const giveUp = new AbortController();
  const pieces = take.measureStops || take.measurePauses
    ? transcribePieces(take.segments, language, giveUp.signal, take.measurePauses)
    : null;
  let text: string | null = null;
  let attempted = false;
  let anyAnswer = false;
  if (take.segments.length) {
    attempted = true;
    text = await transcribeRecording(take.segments, language);
    if (text !== null) anyAnswer = true;
  }
  const fromSegments = Boolean(text?.trim());
  if (!text?.trim() && take.backup && take.segments[0]?.blob !== take.backup.blob) {
    attempted = true;
    const fromBackup = await transcribeRecording([take.backup], language);
    if (fromBackup !== null) anyAnswer = true;
    if (fromBackup?.trim()) text = fromBackup;
  }
  let stopPieces: StopPiece[] | undefined;
  if (pieces && fromSegments) {
    const timer = setTimeout(() => giveUp.abort(), PIECES_GRACE_MS);
    // The race, too: a request still getting its headers ready can't be aborted.
    const late = new Promise<null>((resolve) => giveUp.signal.addEventListener("abort", () => resolve(null)));
    stopPieces = (await Promise.race([pieces, late])) ?? undefined;
    clearTimeout(timer);
  } else giveUp.abort();
  return { text, serverFailed: attempted && !anyAnswer, stopPieces };
}

function pickTranscript(server: string | null, live: string): string {
  if (!server) return live.trim();
  if (wordCount(server) < wordCount(live) * 0.5) return live.trim();
  return server;
}

/** Every RecorderErrorCode must resolve to a message — the TS mapped type
 *  makes it impossible to add a new code without wiring up its copy here. */
function errorMessages(d: Dictionary): Record<RecorderErrorCode, string> {
  return {
    "mic-denied": d.practice.micDenied,
    "mic-unavailable": d.practice.micUnavailable,
    "not-supported": d.practice.notSupportedBody,
    "network-error": d.practice.networkError,
    "network-error-brave": d.practice.networkErrorBrave,
  };
}

function videoErrorMessages(d: Dictionary): Record<VideoRecorderErrorCode, string> {
  return {
    "camera-denied": d.practice.cameraDenied,
    "camera-unavailable": d.practice.cameraUnavailable,
    "not-supported": d.practice.cameraNotSupported,
  };
}

/**
 * Live recording surface: big start/stop control, elapsed timer, elegant
 * recording animation, and an auto-scrolling live transcript — the user
 * never types or pastes anything, the text appears as they speak.
 * Pressing Stop finalizes the recording and automatically hands the
 * transcript off for analysis, with no extra confirmation step.
 *
 * In "video" mode this also drives useVideoRecorder in parallel: the
 * camera stream feeds a live self-preview, and on Stop the recorded blob
 * is sampled into a handful of JPEG frames (see utils/video-frames) and
 * immediately discarded — nothing about the video itself is ever uploaded
 * or persisted, only those small frames travel to the analyze API.
 */
export function RecorderPanel({
  language,
  targetDurationMinutes,
  analysisMode = "voice",
  onFinish,
  disabled,
  stages,
  stageHints,
  compact,
  onRecordingChange,
  levelRef,
  liveChunkRef,
  autoStart = false,
  measureStops = false,
  measurePauses,
  keepVoiceUpTo,
}: RecorderPanelProps) {
  const d = useDict();
  const native = useNativeApp();
  const recorder = useSpeechRecorder(language, keepVoiceUpTo);
  const videoRecorder = useVideoRecorder();
  useEffect(() => {
    onRecordingChange?.(recorder.status === "recording");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recorder.status]);
  useEffect(() => {
    if (levelRef) levelRef.current = recorder.level;
  }, [recorder.level, levelRef]);
  useEffect(() => {
    if (liveChunkRef) liveChunkRef.current = recorder.takeLiveChunk;
  }, [liveChunkRef, recorder.takeLiveChunk]);
  const isVideoMode = analysisMode === "video";
  const transcriptBoxRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const latestTranscriptRef = useRef(recorder.transcript);
  const framesRef = useRef<CapturedFrame[] | undefined>(undefined);
  const [videoProcessing, setVideoProcessing] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [emptyTake, setEmptyTake] = useState(false);
  // A take whose audio couldn't be turned into text: kept, so it can be
  // sent again without recording it again.
  const failedTakeRef = useRef<FailedTake | null>(null);
  const [failure, setFailure] = useState<"empty" | "server" | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [canRetry, setCanRetry] = useState(false);
  // 3, 2, 1… then the take starts by itself (see autoStart).
  const [countdown, setCountdown] = useState<number | null>(autoStart ? 3 : null);
  const startRef = useRef<() => void>(() => {});
  useEffect(() => {
    latestTranscriptRef.current = recorder.transcript;
  }, [recorder.transcript]);

  useEffect(() => {
    if (previewRef.current) previewRef.current.srcObject = videoRecorder.stream;
  }, [videoRecorder.stream]);

  useEffect(() => {
    if (recorder.error) reportClientError("recorder", recorder.error);
  }, [recorder.error]);

  useEffect(() => {
    if (videoRecorder.error) reportClientError("camera", videoRecorder.error);
  }, [videoRecorder.error]);

  // Safety net: if the camera started fine but the mic then fails (e.g.
  // denied separately), release the camera instead of leaving it running
  // with no way to stop it — otherwise a retry would open a second stream
  // on top of the still-live first one.
  useEffect(() => {
    if (recorder.status === "error" && videoRecorder.status === "recording") {
      videoRecorder.stop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recorder.status, videoRecorder.status]);

  const isRecording = recorder.status === "recording";
  const isPaused = recorder.status === "paused";
  const isActive = isRecording || isPaused;
  const targetSeconds = targetDurationMinutes * 60;
  const targetReached = recorder.elapsedSeconds >= targetSeconds;
  const fullTranscript = [recorder.transcript, recorder.interimTranscript]
    .filter(Boolean)
    .join(" ");
  // In the app, recording takes the whole screen (no tab bar) until the
  // result is ready.
  useImmersive(native && (isActive || recorder.status === "requesting" || recorder.status === "stopped"));

  useEffect(() => {
    if (transcriptBoxRef.current) {
      transcriptBoxRef.current.scrollTop = transcriptBoxRef.current.scrollHeight;
    }
  }, [fullTranscript]);

  async function handleStop() {
    recorder.stop();
    if (!isVideoMode) return;
    setVideoProcessing(true);
    try {
      const blob = await videoRecorder.stop();
      framesRef.current = blob ? await extractSampledFrames(blob) : undefined;
    } catch {
      // Never fabricate video analysis — if sampling fails, the session
      // just proceeds as voice-only feedback instead.
      framesRef.current = undefined;
    } finally {
      setVideoProcessing(false);
    }
  }

  async function handleStart() {
    // Ask before the camera or microphone turn on (native app only).
    if (!(await readyToRecord())) return;
    setEmptyTake(false);
    setFailure(null);
    failedTakeRef.current = null;
    setCanRetry(false);
    if (isVideoMode) {
      // Use the resolved value, not videoRecorder.error read right after —
      // that field comes from this render's closure and is stale until
      // the next one, so it would never reflect what start() just did.
      const cameraStarted = await videoRecorder.start();
      if (!cameraStarted) return; // error is surfaced below via cameraErrorMessage
    }
    recorder.start();
  }
  useEffect(() => {
    startRef.current = () => void handleStart();
  });

  useEffect(() => {
    if (countdown === null) return;
    const timer = window.setTimeout(() => {
      if (countdown <= 1) {
        setCountdown(null);
        startRef.current();
      } else {
        setCountdown(countdown - 1);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const startNow = () => {
    setCountdown(null);
    void hapticTap();
    startRef.current();
  };
  const countdownOverlay = (
    <AnimatePresence>
      {countdown !== null && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+16px)]"
        >
          <div className="pointer-events-auto flex w-full max-w-md items-center gap-4 rounded-[28px] border border-border bg-surface p-3 pl-5 shadow-[0_-8px_30px_-14px_rgba(0,0,0,0.35)]">
            <p className="min-w-0 flex-1 text-[15px] font-semibold leading-tight">{d.practice.startingIn}</p>
            <motion.span
              key={countdown}
              initial={{ scale: 1.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 320, damping: 18 }}
              className="w-9 text-center text-[40px] font-bold leading-none tabular-nums text-accent"
              aria-live="assertive"
            >
              {countdown}
            </motion.span>
            <button
              type="button"
              onClick={startNow}
              className="flex h-[68px] shrink-0 cursor-pointer items-center gap-2 rounded-full bg-accent px-5 text-[15px] font-semibold text-white active:opacity-80"
            >
              <Mic className="h-5 w-5" />
              {d.practice.startNow}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Stop finalizes AND auto-analyzes — no separate "finish" click. Gated on
  // videoProcessing too, so frame sampling has a chance to finish before we
  // hand off (voice mode never sets it, so this is a no-op there). The
  // recorded audio is transcribed server-side first; the live transcript
  // is the fallback if that fails.
  useEffect(() => {
    if (recorder.status !== "stopped") return;
    if (isVideoMode && videoProcessing) return;
    const elapsed = recorder.elapsedSeconds;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const take: FailedTake = {
        segments: recorder.getAudioSegments(),
        backup: recorder.getBackupSegment(),
        elapsed,
        live: latestTranscriptRef.current,
        pauses: recorder.pauses ?? undefined,
        frames: framesRef.current,
        measureStops,
        measurePauses,
        voice: recorder.getWholeTake() ?? undefined,
      };
      if (take.segments.length || take.backup) setTranscribing(true);
      const result = await transcribeTake(take, language);
      if (cancelled) return;
      setTranscribing(false);
      const transcript = pickTranscript(result.text, take.live);
      if (!transcript) {
        const audioInfo = take.segments.length
          ? `${take.segments.length}×${take.segments[0].blob.type} ${take.segments.reduce((sum, seg) => sum + seg.speechSeconds, 0).toFixed(1)}s speech`
          : "none";
        reportClientError(
          "empty-transcript",
          `live=${recorder.liveActive} audio=${audioInfo} backup=${take.backup ? `${take.backup.blob.type} ${take.backup.blob.size}B` : "none"} server=${result.serverFailed ? "failed" : "ok"} ${elapsed}s`,
        );
        // Keep the audio: the server may just have failed this time.
        failedTakeRef.current = take.segments.length || take.backup ? take : null;
        setCanRetry(failedTakeRef.current !== null);
        setFailure(result.serverFailed ? "server" : "empty");
        setEmptyTake(true);
        recorder.reset();
        return;
      }
      // Stops only count against the text that came from this same audio,
      // never against the browser's live one.
      const stopPieces = transcript === result.text ? result.stopPieces : undefined;
      onFinish(transcript, elapsed, take.frames, take.pauses, stopPieces, take.voice);
    }, STOP_GRACE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recorder.status, isVideoMode, videoProcessing]);

  const errorMessage = recorder.error
    ? errorMessages(d)[recorder.error]
    : emptyTake
      ? failure === "server"
        ? d.practice.transcriptionFailed
        : d.practice.transcriptionEmpty
      : null;

  /** Sends the kept take again — no new recording. */
  async function retryTake() {
    const take = failedTakeRef.current;
    if (!take || retrying) return;
    setRetrying(true);
    const result = await transcribeTake(take, language);
    setRetrying(false);
    const transcript = pickTranscript(result.text, take.live);
    if (!transcript) {
      setFailure(result.serverFailed ? "server" : "empty");
      return;
    }
    failedTakeRef.current = null;
    setCanRetry(false);
    setEmptyTake(false);
    setFailure(null);
    const stopPieces = transcript === result.text ? result.stopPieces : undefined;
    onFinish(transcript, take.elapsed, take.frames, take.pauses, stopPieces, take.voice);
  }

  const retryButton = emptyTake && !recorder.error && canRetry && (
    <button
      type="button"
      disabled={retrying}
      onClick={() => void retryTake()}
      className="mx-auto mt-3 flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-accent px-5 text-[15px] font-semibold text-white disabled:opacity-60"
    >
      <RotateCcw className={retrying ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
      {retrying ? d.practice.transcribingAudio : d.practice.retryTake}
    </button>
  );
  const cameraErrorMessage = videoRecorder.error
    ? videoErrorMessages(d)[videoRecorder.error]
    : null;

  if (!recorder.isSupported || (isVideoMode && !videoRecorder.isSupported)) {
    return (
      <div className="flex flex-col items-center rounded-3xl border border-warning/30 bg-warning/10 px-6 py-12 text-center">
        <AlertTriangle className="h-8 w-8 text-warning" />
        <h3 className="mt-4 text-base font-semibold">
          {d.practice.notSupportedTitle}
        </h3>
        <p className="mt-1.5 max-w-sm text-sm text-muted">
          {recorder.isSupported ? d.practice.cameraNotSupported : d.practice.notSupportedBody}
        </p>
      </div>
    );
  }

  const controlDisabled =
    disabled ||
    recorder.status === "requesting" ||
    recorder.status === "stopped" ||
    (isVideoMode && videoRecorder.status === "requesting");
  const toggleRecording = () => {
    void hapticTap();
    setCountdown(null);
    if (recorder.status === "idle" || recorder.status === "error") handleStart();
    else if (isActive) handleStop();
  };

  // The guide: which part of the take this is, and what to do in it. Before
  // the start it shows the first part, so the speaker knows how to begin.
  const partCount = stages?.length ?? 0;
  const guidePart =
    partCount > 0 && isActive
      ? Math.min(partCount - 1, Math.floor((recorder.elapsedSeconds / targetSeconds) * partCount))
      : 0;
  const guideHint = stageHints?.[guidePart] ?? stageHints?.[0] ?? null;
  const showGuide = Boolean(guideHint) && recorder.status !== "stopped";

  // The app's recorder: one big timer ring, one button, nothing else to
  // read while speaking.
  if (native && compact) {
    // With a text to read on screen, the recorder is a bar that stays at
    // the bottom, so the text never has to be scrolled away.
    return (
      <>
        {countdownOverlay}
        {errorMessage && (
          <p className="mt-4 rounded-2xl bg-danger/10 px-4 py-2.5 text-sm text-danger">{errorMessage}</p>
        )}
        {retryButton}
        <div className="fixed inset-x-0 bottom-0 z-30 bg-[linear-gradient(to_top,var(--background)_70%,transparent)] px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-8">
          {showGuide && (
            <motion.p
              key={guideHint}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mx-auto mb-2.5 max-w-md truncate px-2 text-center text-[13.5px] font-semibold text-foreground/80"
              aria-live="polite"
            >
              {partCount > 0 && <span className="text-accent">{guidePart + 1}/{partCount} · </span>}
              {guideHint}
            </motion.p>
          )}
          <div className="mx-auto flex max-w-md items-center gap-3 rounded-[28px] border border-border bg-surface p-3 pl-5 text-left shadow-[0_-8px_30px_-14px_rgba(0,0,0,0.35)]">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="text-[30px] font-bold leading-none tracking-tight tabular-nums" aria-live="polite">
                  {formatDuration(recorder.elapsedSeconds)}
                </span>
                <span className="text-[13px] text-muted">
                  {fill(d.appUi.ofTarget, { t: formatDuration(targetSeconds) })}
                </span>
              </div>
              <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-foreground/10">
                <span
                  className="block h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${Math.min(100, (recorder.elapsedSeconds / targetSeconds) * 100)}%`,
                    backgroundColor: targetReached ? "#22c55e" : "var(--accent)",
                  }}
                />
              </span>
              <p className="mt-1.5 truncate text-xs font-semibold text-muted">
                {isRecording ? (
                  <span className="text-danger">● {d.practice.recording}</span>
                ) : isPaused ? (
                  <span className="text-warning">{d.practice.paused}</span>
                ) : recorder.status === "requesting" ? (
                  d.practice.requestingMic
                ) : recorder.status === "stopped" ? (
                  transcribing ? d.practice.transcribingAudio : d.practice.analyzing
                ) : (
                  d.appUi.tapToStart
                )}
              </p>
            </div>
            {(isRecording || isPaused) && (
              <button
                type="button"
                onClick={isRecording ? recorder.pause : recorder.resume}
                aria-label={isRecording ? d.practice.pause : d.practice.resume}
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-foreground/10"
              >
                {isRecording ? <Pause className="h-4.5 w-4.5" /> : <Play className="h-4.5 w-4.5" />}
              </button>
            )}
            <button
              type="button"
              disabled={controlDisabled}
              onClick={toggleRecording}
              aria-label={isActive ? d.practice.stop : d.practice.start}
              className={cn(
                "flex h-[68px] w-[68px] shrink-0 cursor-pointer items-center justify-center rounded-full text-white disabled:opacity-50",
                isActive
                  ? "bg-[#ef4444]"
                  : "bg-accent",
              )}
            >
              {isActive ? <span className="h-6 w-6 rounded-md bg-white" /> : <Mic className="h-7 w-7" />}
            </button>
          </div>
        </div>
      </>
    );
  }

  if (native) {
    const small = isVideoMode;
    const stageIndex = isActive
      ? Math.min((stages?.length ?? 1) - 1, Math.floor((recorder.elapsedSeconds / targetSeconds) * (stages?.length ?? 1)))
      : -1;
    return (
      <div className="flex flex-col items-center text-center">
        {countdownOverlay}
        {isVideoMode && (
          <div className="relative mb-5 w-full overflow-hidden rounded-3xl bg-black">
            <video ref={previewRef} autoPlay muted playsInline className="aspect-[4/3] w-full -scale-x-100 object-cover" />
            {!videoRecorder.stream && (
              <div className="absolute inset-0 flex items-center justify-center bg-surface">
                <Video className="h-8 w-8 text-muted" />
              </div>
            )}
          </div>
        )}

        <Ring
          value={Math.min(100, (recorder.elapsedSeconds / targetSeconds) * 100)}
          size={small ? 148 : 232}
          thickness={small ? 8 : 11}
          color={targetReached ? "#22c55e" : "var(--accent)"}
          animate={false}
        >
          <span
            className={cn(
              "font-bold leading-none tracking-tighter tabular-nums",
              small ? "text-[40px]" : "text-[64px]",
              !isActive && "text-muted",
            )}
            aria-live="polite"
          >
            {formatDuration(recorder.elapsedSeconds)}
          </span>
          <span className={cn("text-muted", small ? "text-[11.5px]" : "mt-1 text-[13px]")}>
            {fill(d.appUi.ofTarget, { t: formatDuration(targetSeconds) })}
          </span>
          {/* What the microphone is hearing, for real: still when nothing
              is heard, taller the louder the voice. */}
          <span aria-hidden className={cn("voice-bars flex items-center gap-1", small ? "mt-1.5 h-4" : "mt-3 h-[30px]")}>
            {LEVEL_SHAPE.map((weight, index) => (
              <i
                key={index}
                style={{
                  transform: `scaleY(${isRecording ? Math.max(0.18, Math.min(1, recorder.level * weight * 1.6)) : 0.18})`,
                }}
              />
            ))}
          </span>
        </Ring>

        <div className="mt-4 flex h-7 items-center justify-center gap-2 text-[13px] font-semibold">
          {isRecording && !targetReached && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(239,68,68,0.15)] px-3 py-1 text-danger">
              <span className="h-2 w-2 rounded-full bg-current" />
              {d.practice.recording}
            </span>
          )}
          {isPaused && <span className="text-warning">{d.practice.paused}</span>}
          {recorder.status === "requesting" && <span className="text-muted">{d.practice.requestingMic}</span>}
          {recorder.status === "stopped" && (
            <span className="text-muted">{transcribing ? d.practice.transcribingAudio : d.practice.analyzing}</span>
          )}
          {targetReached && isActive && <span className="text-success">{d.practice.targetReached}</span>}
        </div>

        {stages && stages.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {stages.map((stage, index) => (
              <span
                key={stage}
                className={cn(
                  "rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors",
                  index === stageIndex ? "bg-accent text-white" : "bg-surface-muted text-muted",
                )}
              >
                {index + 1} · {stage}
              </span>
            ))}
          </div>
        )}
        {showGuide && (
          <motion.p
            key={guideHint}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-2.5 max-w-xs text-[15px] font-medium leading-snug text-foreground/85"
            aria-live="polite"
          >
            {guideHint}
          </motion.p>
        )}

        <button
          type="button"
          disabled={controlDisabled}
          onClick={toggleRecording}
          aria-label={isActive ? d.practice.stop : d.practice.start}
          className={cn(
            "flex h-[84px] w-[84px] cursor-pointer items-center justify-center rounded-full text-white disabled:opacity-50",
            small ? "mt-5" : "mt-8",
            isActive
              ? "bg-[#ef4444]"
              : "bg-accent",
          )}
        >
          {isActive ? <span className="h-7 w-7 rounded-[7px] bg-white" /> : <Mic className="h-9 w-9" />}
        </button>
        <p className="mt-3 text-[13px] font-semibold text-muted">
          {isActive ? d.appUi.tapToFinish : recorder.status === "stopped" ? "" : d.appUi.tapToStart}
        </p>

        {!isVideoMode && (isRecording || isPaused) && (
          <button
            type="button"
            onClick={isRecording ? recorder.pause : recorder.resume}
            className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-surface-muted px-3.5 py-2 text-[13px] font-semibold"
          >
            {isRecording ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isRecording ? d.practice.pause : d.practice.resume}
          </button>
        )}

        {errorMessage && (
          <p className="mt-4 rounded-2xl bg-danger/10 px-4 py-2.5 text-sm text-danger">{errorMessage}</p>
        )}
        {retryButton}
        {cameraErrorMessage && (
          <p className="mt-4 rounded-2xl bg-danger/10 px-4 py-2.5 text-sm text-danger">{cameraErrorMessage}</p>
        )}
        {!errorMessage && isRecording && recorder.isSilentTooLong && !fullTranscript && (
          <p className="mt-4 flex items-center gap-2 rounded-2xl bg-warning/10 px-4 py-2.5 text-sm text-warning">
            <Ear className="h-4 w-4 shrink-0" />
            {d.practice.stillListening}
          </p>
        )}

        {/* What is being heard, when the device can transcribe live. */}
        {fullTranscript && (
          <div
            ref={transcriptBoxRef}
            className="mt-5 max-h-[4.6rem] w-full overflow-y-auto rounded-2xl bg-surface px-4 py-3 text-left text-sm leading-relaxed"
          >
            <span>{recorder.transcript}</span> <span className="text-muted">{recorder.interimTranscript}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {countdownOverlay}
      <div className="flex flex-col items-center rounded-3xl border border-border bg-surface px-6 py-10">
        {/* Camera self-preview — only in "video" mode. Mirrored like a
            mirror/selfie camera so it feels natural to look at while
            speaking. */}
        {isVideoMode && (
          <div className="relative mb-6 w-full max-w-sm overflow-hidden rounded-2xl bg-black">
            <video
              ref={previewRef}
              autoPlay
              muted
              playsInline
              className="aspect-video w-full -scale-x-100 object-cover"
            />
            {!videoRecorder.stream && (
              <div className="absolute inset-0 flex items-center justify-center bg-surface-muted">
                <Video className="h-8 w-8 text-muted" />
              </div>
            )}
            {isRecording && (
              <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                <span className="h-2 w-2 rounded-full bg-danger" />
                REC
              </span>
            )}
          </div>
        )}

        {/* Timer */}
        <div className="flex items-baseline gap-2">
          <p
            className={cn(
              "font-mono text-5xl font-medium tabular-nums tracking-tight",
              isRecording ? "text-foreground" : "text-muted",
            )}
            aria-live="polite"
          >
            {formatDuration(recorder.elapsedSeconds)}
          </p>
          <p className="text-lg font-mono text-muted/50 tabular-nums">
            / {formatDuration(targetSeconds)}
          </p>
        </div>

        {/* Progress toward target */}
        <div className="mt-3 h-1 w-48 overflow-hidden rounded-full bg-surface-muted">
          <motion.div
            className={cn(
              "h-full rounded-full",
              targetReached ? "bg-success" : "bg-accent",
            )}
            animate={{
              width: `${Math.min(100, (recorder.elapsedSeconds / targetSeconds) * 100)}%`,
            }}
            transition={{ duration: 0.3 }}
          />
        </div>

        <div className="mt-3 flex h-6 items-center gap-2 text-sm">
          {isRecording && (
            <>
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-danger" />
              </span>
              <span className="font-medium text-danger">
                {d.practice.recording}
              </span>
            </>
          )}
          {isPaused && (
            <span className="font-medium text-warning">{d.practice.paused}</span>
          )}
          {recorder.status === "requesting" && (
            <span className="text-muted">{d.practice.requestingMic}</span>
          )}
          {(recorder.status === "idle" || recorder.status === "error") && (
            <span className="text-muted">{d.practice.pressStartToBegin}</span>
          )}
          {recorder.status === "stopped" && (
            <span className="text-muted">
              {transcribing ? d.practice.transcribingAudio : d.practice.analyzing}
            </span>
          )}
          {targetReached && isActive && (
            <span className="font-medium text-success">
              {d.practice.targetReached}
            </span>
          )}
        </div>

        {/* Main control: Start when idle, Stop while active (recording or paused) */}
        <div className="relative mt-8">
          {/* Ambient aura — a soft, slowly breathing glow behind the button,
              always on (not just while recording), so the control feels
              alive rather than a flat static icon. */}
          <motion.div
            aria-hidden
            className={cn(
              "absolute -z-10 rounded-full blur-2xl transition-colors duration-700",
              isActive ? "bg-danger/50" : "bg-accent/40",
            )}
            style={{ inset: "-1.75rem" }}
            animate={{
              scale: isActive ? [1, 1.22, 1] : [1, 1.1, 1],
              opacity: isActive ? [0.55, 0.9, 0.55] : [0.35, 0.6, 0.35],
            }}
            transition={{
              duration: isActive ? 1.7 : 3.2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
          <AnimatePresence>
            {isRecording && (
              <>
                <motion.span
                  initial={{ opacity: 0, scale: 1 }}
                  animate={{ opacity: [0.5, 0], scale: [1, 1.6] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
                  className="absolute inset-0 rounded-full bg-danger/25 blur-[1px]"
                />
                <motion.span
                  initial={{ opacity: 0, scale: 1 }}
                  animate={{ opacity: [0.4, 0], scale: [1, 1.9] }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: 1.8,
                    repeat: Infinity,
                    ease: "easeOut",
                    delay: 0.5,
                  }}
                  className="absolute inset-0 rounded-full bg-danger/15 blur-[1px]"
                />
              </>
            )}
          </AnimatePresence>
          <button
            type="button"
            disabled={controlDisabled}
            onClick={toggleRecording}
            aria-label={isActive ? d.practice.stop : d.practice.start}
            className={cn(
              "relative flex h-24 w-24 cursor-pointer items-center justify-center rounded-full text-white transition-all duration-300 active:scale-95 disabled:opacity-50",
              isActive
                ? "bg-danger"
                : "bg-accent",
            )}
          >
            {isActive ? (
              <Square className="h-8 w-8 fill-current" />
            ) : (
              <Mic className="h-9 w-9" />
            )}
          </button>
        </div>

        {/* Pause/resume: a secondary affordance, independent from Stop.
            Not offered in video mode — pausing the mic but not the camera
            (or vice versa) would leave the two out of sync. */}
        {!isVideoMode && (
          <div className="mt-8 flex min-h-10 items-center gap-3">
            {isRecording && (
              <Button variant="secondary" size="sm" onClick={recorder.pause}>
                <Pause className="h-4 w-4" />
                {d.practice.pause}
              </Button>
            )}
            {isPaused && (
              <Button variant="secondary" size="sm" onClick={recorder.resume}>
                <Play className="h-4 w-4" />
                {d.practice.resume}
              </Button>
            )}
          </div>
        )}

        {errorMessage && (
          <p className="mt-4 max-w-sm rounded-xl bg-danger/10 px-4 py-2.5 text-center text-sm text-danger">
            {errorMessage}
          </p>
        )}
        {retryButton}

        {cameraErrorMessage && (
          <p className="mt-4 max-w-sm rounded-xl bg-danger/10 px-4 py-2.5 text-center text-sm text-danger">
            {cameraErrorMessage}
          </p>
        )}

        {!errorMessage && isRecording && recorder.isSilentTooLong && !fullTranscript && (
          <p className="mt-4 flex max-w-sm items-center gap-2 rounded-xl bg-warning/10 px-4 py-2.5 text-center text-sm text-warning">
            <Ear className="h-4 w-4 shrink-0" />
            {d.practice.stillListening}
          </p>
        )}
      </div>

      {/* Live transcript */}
      <div className="rounded-3xl border border-border bg-surface p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-medium text-muted">
            {d.practice.liveTranscript}
          </h3>
          {fullTranscript && (
            <span className="text-xs tabular-nums text-muted">
              {fullTranscript.trim().split(/\s+/).filter(Boolean).length} {d.results.words}
            </span>
          )}
        </div>
        <div
          ref={transcriptBoxRef}
          className="max-h-40 min-h-20 overflow-y-auto text-sm leading-relaxed"
        >
          {fullTranscript ? (
            <p>
              <span className="text-foreground">{recorder.transcript}</span>{" "}
              <span className="text-muted">{recorder.interimTranscript}</span>
            </p>
          ) : (
            <p className="italic text-muted/60">
              {recorder.liveActive
                ? d.practice.liveTranscriptEmpty
                : d.practice.transcriptAfterRecording}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
