"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Loader2, Mic, MicOff, RotateCcw, Square, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSpeechRecorder, type AudioSegment } from "@/hooks/use-speech-recorder";
import { logEvent } from "@/lib/analytics";
import { AI_CONSENT_CHANGE_EVENT, hasAiConsent } from "@/lib/ai-consent";
import { fill } from "@/lib/challenges";
import { useLocale } from "@/lib/i18n";
import { hapticSuccess, hapticTap } from "@/lib/native";
import type { Goal } from "@/lib/onboarding";
import { VOICE_TEASER_COPY } from "@/lib/voice-teaser-copy";
import {
  getTeaserResult,
  saveTeaserResult,
  SILENCE_LEVEL,
  soundsLikeNoise,
  speakingTimeline,
  teaserResult,
  type LevelSample,
  type TeaserResult,
} from "@/lib/voice-teaser";
import { transcribeRecording } from "@/services/transcription.service";
import { cn } from "@/utils/cn";

const SECONDS = 10;
/** Less voice than this in the whole take: nobody was heard, and nothing
 *  is sent (the recogniser would only invent words from the noise). */
const MIN_VOICED_SECONDS = 1.2;
const SAMPLE_MS = 100;

type View = "ready" | "recording" | "working" | "result" | "not-heard" | "network" | "mic";

/**
 * The last step of the app's first questions: speak for 10 seconds and get
 * a small real result — your words with the fillers marked, your pace, the
 * long pauses and one tip — before the Premium screen. Never an example:
 * if nothing usable was heard, it says so and offers to try again.
 */
export function VoiceTeaser({ goal, onDone }: { goal?: Goal; onDone: () => void }) {
  const { locale } = useLocale();
  const c = VOICE_TEASER_COPY[locale];
  const recorder = useSpeechRecorder(locale);
  const [view, setView] = useState<View>("ready");
  const [result, setResult] = useState<TeaserResult | null>(null);
  const samples = useRef<LevelSample[]>([]);
  const startedAt = useRef(0);
  const pendingStart = useRef(false);
  const kept = useRef<{ segments: AudioSegment[]; recorded: number } | null>(null);
  /** The take being handled, so it is sent once. */
  const handled = useRef(false);
  const levelRef = useRef(0);
  useEffect(() => {
    levelRef.current = recorder.level;
  }, [recorder.level]);

  // Already done on this phone (they came back to this step): the same
  // result, not a second recording.
  useEffect(() => {
    const saved = getTeaserResult();
    if (!saved) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setResult(saved);
    setView("result");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const { start: startRecorder, stop: stopRecorder } = recorder;

  const begin = useCallback(() => {
    samples.current = [];
    kept.current = null;
    handled.current = false;
    pendingStart.current = !hasAiConsent();
    void hapticTap();
    void startRecorder();
  }, [startRecorder]);

  // The first time in the app, recording waits for the permission to send
  // the voice for analysis; once given, it starts by itself.
  useEffect(() => {
    const onChange = () => {
      if (pendingStart.current && hasAiConsent()) {
        pendingStart.current = false;
        void startRecorder();
      }
    };
    window.addEventListener(AI_CONSENT_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(AI_CONSENT_CHANGE_EVENT, onChange);
  }, [startRecorder]);

  // Recording: the level every 100 ms (for the pauses), and the stop at 10 s.
  useEffect(() => {
    if (recorder.status !== "recording") return;
    pendingStart.current = false;
    startedAt.current = performance.now();
    /* eslint-disable-next-line react-hooks/set-state-in-effect */
    setView("recording");
    const timer = window.setInterval(() => {
      const t = (performance.now() - startedAt.current) / 1000;
      samples.current.push({ t, level: levelRef.current });
      if (t >= SECONDS) stopRecorder();
    }, SAMPLE_MS);
    return () => window.clearInterval(timer);
  }, [recorder.status, stopRecorder]);

  useEffect(() => {
    if (recorder.status !== "error") return;
    /* eslint-disable-next-line react-hooks/set-state-in-effect */
    setView("mic");
  }, [recorder.status]);

  const analyse = useCallback(
    async (segments: AudioSegment[], recorded: number) => {
      setView("working");
      const live = recorder.transcript.trim();
      const transcript = (await transcribeRecording(segments, locale, "teaser")) ?? null;
      const text = transcript ?? (live || null);
      if (text === null) {
        // Nothing came back: most likely the connection. The recording is
        // kept so trying again does not mean speaking again.
        kept.current = { segments, recorded };
        setView("network");
        return;
      }
      if (soundsLikeNoise(text, locale)) {
        setView("not-heard");
        return;
      }
      const value = teaserResult(text, locale, speakingTimeline(samples.current), recorded);
      saveTeaserResult(value);
      setResult(value);
      setView("result");
      void hapticSuccess();
    },
    [locale, recorder.transcript],
  );

  // Stopped (by itself at 10 s, or by "Done"): check there was a voice,
  // then transcribe and work out the result.
  useEffect(() => {
    if (recorder.status !== "stopped" || view !== "recording" || handled.current) return;
    handled.current = true;
    const recorded = Math.min(SECONDS, (performance.now() - startedAt.current) / 1000);
    const voiced = samples.current.filter((s) => s.level >= SILENCE_LEVEL).length * (SAMPLE_MS / 1000);
    const segments = recorder.getAudioSegments();
    // Engines that report no level at all still get transcribed.
    const levelKnown = samples.current.some((s) => s.level > 0);
    if (segments.length === 0 || (levelKnown && voiced < MIN_VOICED_SECONDS)) {
      /* eslint-disable-next-line react-hooks/set-state-in-effect */
      setView("not-heard");
      return;
    }
    logEvent("voice_try_recorded");
    void analyse(segments, recorded);
  }, [recorder.status, view, recorder, analyse]);

  const left = view === "recording" ? Math.max(0, SECONDS - recorder.elapsedSeconds) : SECONDS;
  const prompt = c.prompts[goal ?? "default"];

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1">
        <h1 className="mt-6 text-[30px] font-bold leading-tight tracking-tight">
          {view === "result" ? c.resultTitle : c.title}
        </h1>
        {view !== "result" && <p className="mt-2 text-[16px] leading-snug text-muted">{c.subtitle}</p>}

        {(view === "ready" || view === "recording" || view === "working") && (
          <div className="mt-8 flex flex-col items-center text-center">
            <p className="rounded-3xl bg-surface px-5 py-4 text-[19px] font-semibold leading-snug">{prompt}</p>
            <div className="relative mt-10 flex h-36 w-36 items-center justify-center">
              {view === "recording" && (
                <span
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-accent/20 transition-transform duration-100"
                  style={{ transform: `scale(${1 + Math.min(recorder.level, 1) * 0.35})` }}
                />
              )}
              <span
                className={cn(
                  "relative flex h-28 w-28 items-center justify-center rounded-full text-white",
                  view === "working" ? "bg-surface-muted text-muted" : "bg-[linear-gradient(140deg,#8b7cf8,#4f46e5)]",
                )}
              >
                {view === "working" ? (
                  <Loader2 className="h-10 w-10 animate-spin" />
                ) : view === "recording" ? (
                  <span className="text-[34px] font-bold tabular-nums">{fill(c.secondsLeft, { n: String(left) })}</span>
                ) : (
                  <Mic className="h-11 w-11" />
                )}
              </span>
            </div>
            <p className="mt-6 h-6 text-[15px] font-medium text-muted" aria-live="polite">
              {view === "recording" ? c.recording : view === "working" ? c.working : ""}
            </p>
          </div>
        )}

        {view === "result" && result && <TeaserResultView result={result} />}

        {(view === "not-heard" || view === "network" || view === "mic") && (
          <div className="mt-8 rounded-3xl bg-surface p-5" role="alert">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-warning/15 text-warning">
              {view === "network" ? <WifiOff className="h-5.5 w-5.5" /> : view === "mic" ? <MicOff className="h-5.5 w-5.5" /> : <Mic className="h-5.5 w-5.5" />}
            </span>
            <p className="mt-3 text-[18px] font-semibold">
              {view === "network" ? c.networkTitle : view === "mic" ? c.micTitle : c.notHeardTitle}
            </p>
            <p className="mt-1 text-[15px] leading-snug text-muted">
              {view === "network" ? c.networkText : view === "mic" ? c.micText : c.notHeardText}
            </p>
          </div>
        )}
      </div>

      {view === "ready" && (
        <Button
          size="lg"
          onClick={begin}
          loading={recorder.status === "requesting"}
          className="mt-5 h-14 w-full shrink-0 rounded-2xl text-base"
        >
          <Mic className="h-5 w-5" />
          {c.record}
        </Button>
      )}
      {view === "recording" && (
        <Button size="lg" variant="secondary" onClick={stopRecorder} className="mt-5 h-14 w-full shrink-0 rounded-2xl text-base">
          <Square className="h-4.5 w-4.5" />
          {c.stop}
        </Button>
      )}
      {view === "not-heard" && (
        <Button size="lg" onClick={begin} className="mt-5 h-14 w-full shrink-0 rounded-2xl text-base">
          <RotateCcw className="h-4.5 w-4.5" />
          {c.again}
        </Button>
      )}
      {view === "network" && (
        <Button
          size="lg"
          onClick={() => kept.current && void analyse(kept.current.segments, kept.current.recorded)}
          className="mt-5 h-14 w-full shrink-0 rounded-2xl text-base"
        >
          <RotateCcw className="h-4.5 w-4.5" />
          {c.retrySame}
        </Button>
      )}
      {view === "result" && (
        <Button size="lg" onClick={onDone} className="mt-5 h-14 w-full shrink-0 rounded-2xl text-base">
          {c.continue}
          <ArrowRight className="h-4.5 w-4.5" />
        </Button>
      )}
      {view !== "result" && view !== "recording" && view !== "working" && (
        <button type="button" onClick={onDone} className="mt-4 cursor-pointer text-center text-[15px] font-medium text-muted">
          {c.skip}
        </button>
      )}
    </div>
  );
}

/** The person's words with the fillers in colour, and the three numbers
 *  with one tip. Also used, smaller, on the Premium screen. */
export function TeaserResultView({ result, compact = false }: { result: TeaserResult; compact?: boolean }) {
  const { locale } = useLocale();
  const c = VOICE_TEASER_COPY[locale];
  const parts: { text: string; filler: boolean }[] = [];
  let at = 0;
  for (const [start, end] of result.fillerRanges) {
    if (start > at) parts.push({ text: result.transcript.slice(at, start), filler: false });
    parts.push({ text: result.transcript.slice(start, end), filler: true });
    at = end;
  }
  if (at < result.transcript.length) parts.push({ text: result.transcript.slice(at), filler: false });

  const word = result.topFiller ?? "";
  const tip = fill(c.tips[result.tip], { word, n: String(result.wordsPerMinute) });
  const rows = [
    {
      label: c.pace,
      value: `${fill(c.paceValue, { n: String(result.wordsPerMinute) })} · ${c.paceLabel[result.pace]}`,
      good: result.pace === "ideal",
    },
    {
      label: c.fillers,
      value: result.fillerTotal === 0 ? c.fillersNone : fill(c.fillersSome, { n: String(result.fillerTotal), word }),
      good: result.fillerTotal === 0,
    },
    !compact && {
      label: c.pauses,
      value: result.longPauses === 0 ? c.pausesNone : fill(c.pausesSome, { n: String(result.longPauses) }),
      good: result.longPauses < 2,
    },
  ].filter((row) => row !== false);

  return (
    <div className={compact ? "space-y-1.5" : "mt-6 space-y-3"}>
      {!compact && (
        <div className="rounded-3xl bg-surface p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{c.yourWords}</p>
          <p className="mt-2 text-[17px] leading-relaxed">
            «
            {parts.map((part, i) =>
              part.filler ? (
                <mark key={i} className="rounded-md bg-warning/25 px-0.5 text-foreground">
                  {part.text}
                </mark>
              ) : (
                <span key={i}>{part.text}</span>
              ),
            )}
            »
          </p>
          {result.fillerRanges.length > 0 && <p className="mt-2 text-xs text-muted">{c.fillerLegend}</p>}
        </div>
      )}
      <div className={compact ? "space-y-1.5 text-[13px]" : "space-y-2 rounded-3xl bg-surface p-5 text-[15px]"}>
        {rows.map((row) => (
          <div
            key={row.label}
            className={cn("flex items-center gap-2", compact && "rounded-xl bg-background/60 px-2.5 py-1.5")}
          >
            <span className={cn("h-2 w-2 shrink-0 rounded-full", row.good ? "bg-success" : "bg-warning")} />
            <span className="flex-1 truncate text-muted">{row.label}</span>
            <span className="truncate font-semibold">{row.value}</span>
          </div>
        ))}
      </div>
      {compact ? (
        <p className="line-clamp-2 border-l-2 border-accent pl-2 text-[12.5px] leading-snug">{tip}</p>
      ) : (
        <div className="rounded-3xl bg-accent-soft p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">{c.tip}</p>
          <p className="mt-1.5 text-[16px] leading-snug">{tip}</p>
        </div>
      )}
    </div>
  );
}
