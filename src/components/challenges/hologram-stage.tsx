"use client";

import { aiHeaders } from "@/lib/ai-access";
import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, MessageCircleQuestion, PenLine, ScanFace, ShieldCheck, Sparkles, Watch } from "lucide-react";
import { useLocale } from "@/lib/i18n";
import type { SpeechLanguage } from "@/types";
import type { AudioSegment } from "@/lib/pcm-capture";
import { transcribeRecording } from "@/services/transcription.service";
import { useGazeTracker } from "@/hooks/use-gaze-tracker";
import { HologramFace, type HologramState } from "./hologram-face";
import { AUDIENCE_LOOKS, CHARACTER_COPY, CHARACTER_LOOKS, type CharacterId } from "@/lib/hologram-characters";
import { cn } from "@/utils/cn";

/** What "Look at me" measures while the take is being recorded. */
export interface EyeContactStats {
  /** Time with a face in view, and of it, time looking at the camera. */
  trackedMs: number;
  lookingMs: number;
  lookAways: number;
  /** The recruiter's questions asked during the take, in order. */
  questions: string[];
}

export const EMPTY_EYE_STATS: EyeContactStats = { trackedMs: 0, lookingMs: 0, lookAways: 0, questions: [] };

/** When the recruiter asks (seconds into the take), and for how long the
 *  question stays on screen. */
const QUESTION_AT = [18, 38];
const QUESTION_SHOWN_MS = 5500;
/** The investor gets bored below this connection, after a few seconds. */
const BORED_BELOW = 0.6;
const HURRY_AT = 45;
/** How convinced the investor gets, in points per second: up while you
 *  talk to him with your eyes on him, a little while you pause looking at
 *  him, down when you look away or go quiet for long. */
const CONVINCE_TALKING = 6.5;
const CONVINCE_PAUSING = 1.5;
const UNCONVINCE_SILENT = 2;
const UNCONVINCE_AWAY = 5;
const SPEAKING_LEVEL = 0.12;
const LONG_SILENCE_S = 2.5;
/** Every this many seconds the investor weighs what you've said so far. */
const JUDGE_EVERY_S = 9;
/** Before her first verdict, the eyes-and-voice meter stays below this. */
const PRE_VERDICT_CAP = 45;

/** A soft two-note chime, so a question is noticed without looking down. */
function chime() {
  try {
    const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + i * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.12 + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.12);
      osc.stop(ctx.currentTime + i * 0.12 + 0.32);
    });
    setTimeout(() => void ctx.close().catch(() => {}), 800);
  } catch {
    // No sound: the question is still on screen.
  }
}

/** A glance away shorter than this doesn't count as looking away. */
const LOOK_AWAY_MS = 700;

const COPY = {
  es: {
    loading: "Activando el avatar…",
    denied: "Permite la cámara para que el avatar pueda verte (Ajustes › Eloq › Cámara).",
    unavailable: "No se ha podido activar la cámara: el reto contará sin contacto visual.",
    looking: "Te está mirando. Mírale a los ojos",
    away: "¡Le has perdido! Vuelve a mirarle",
    noFace: "No te ve: ponte delante de la cámara",
    connection: "Conexión",
    privacy: "La cámara solo se usa en tu móvil para saber hacia dónde miras. No se graba ni se envía.",
  },
  en: {
    loading: "Activating the avatar…",
    denied: "Allow the camera so the avatar can see you (Settings › Eloq › Camera).",
    unavailable: "The camera couldn't start: the challenge will count without eye contact.",
    looking: "It's watching you. Look it in the eyes",
    away: "You lost it! Look back at it",
    noFace: "It can't see you: get in front of the camera",
    connection: "Connection",
    privacy: "The camera is only used on your phone to tell where you're looking. Nothing is recorded or sent.",
  },
  fr: {
    loading: "Activation de l'avatar…",
    denied: "Autorise la caméra pour que l'avatar puisse te voir (Réglages › Eloq › Caméra).",
    unavailable: "La caméra n'a pas pu démarrer : le défi comptera sans contact visuel.",
    looking: "Il te regarde. Regarde-le dans les yeux",
    away: "Tu l'as perdu ! Regarde-le à nouveau",
    noFace: "Il ne te voit pas : place-toi devant la caméra",
    connection: "Connexion",
    privacy: "La caméra sert uniquement sur ton téléphone à savoir où tu regardes. Rien n'est enregistré ni envoyé.",
  },
} as const;

/** The audience: three people in front and two behind, looking over their
 *  shoulders. The back row is drawn first, a little darker. */
export function AudienceRows({ state, size }: { state: HologramState; size: number }) {
  const face = (index: number, scale: number, turn: number) => (
    <HologramFace state={{ ...state, lookX: state.lookX + turn }} size={Math.round(size * scale)} look={AUDIENCE_LOOKS[index]} />
  );
  return (
    <div className="relative w-full" style={{ height: size }}>
      <div className="absolute inset-x-0 top-0 flex justify-center brightness-[0.72]" style={{ gap: Math.round(size * 0.05) }}>
        {face(3, 0.52, 0.2)}
        {face(4, 0.52, -0.2)}
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-center">
        <div className="-mr-6">{face(0, 0.55, 0.35)}</div>
        <div className="relative z-10">{face(1, 0.72, 0)}</div>
        <div className="-ml-6">{face(2, 0.55, -0.35)}</div>
      </div>
    </div>
  );
}

/**
 * "Look at me": the hologram under the camera, the live connection ring
 * and the eye-contact count while recording. Fills `statsRef` for the
 * caller to send with the take.
 */
export function HologramStage({
  recording,
  statsRef,
  character = "audience",
  size = 230,
  levelRef,
  language,
  topic,
  liveChunkRef,
}: {
  recording: boolean;
  statsRef: React.MutableRefObject<EyeContactStats>;
  character?: CharacterId;
  size?: number;
  /** The microphone level, so the investor knows when you're talking. */
  levelRef?: React.MutableRefObject<number>;
  /** Investor: what you're arguing, in which language, and a way to get
   *  the audio recorded since the last look — so she can judge it live. */
  language?: SpeechLanguage;
  topic?: string;
  liveChunkRef?: React.MutableRefObject<(() => AudioSegment | null) | null>;
}) {
  const { locale } = useLocale();
  const t = COPY[locale];
  const who = CHARACTER_COPY[locale][character];
  const questionLabel = CHARACTER_COPY[locale].questionLabel;
  const look = CHARACTER_LOOKS[character];
  const { status, sample } = useGazeTracker(true);
  const [connection, setConnection] = useState(1);
  const [lookAways, setLookAways] = useState(0);
  const last = useRef<{ at: number; looking: boolean; awaySince: number | null; counted: boolean }>({
    at: 0,
    looking: true,
    awaySince: null,
    counted: false,
  });

  // Accumulate eye contact while recording.
  useEffect(() => {
    const now = performance.now();
    const prev = last.current;
    // All the recording time counts once the camera works — out of frame
    // (reading notes, looking down) is not looking.
    if (recording && prev.at && status === "ready") {
      const dt = Math.min(500, now - prev.at);
      statsRef.current.trackedMs += dt;
      if (prev.looking) statsRef.current.lookingMs += dt;
    }
    if (recording && status === "ready" && !sample.looking) {
      if (prev.awaySince === null) prev.awaySince = now;
      else if (!prev.counted && now - prev.awaySince > LOOK_AWAY_MS) {
        statsRef.current.lookAways += 1;
        prev.counted = true;
      }
    } else if (sample.looking) {
      prev.awaySince = null;
      prev.counted = false;
    }
    prev.at = now;
    prev.looking = sample.looking;
    const s = statsRef.current;
    setConnection(s.trackedMs > 1500 ? s.lookingMs / s.trackedMs : sample.looking ? 1 : 0);
    setLookAways(s.lookAways);
  }, [sample, recording, statsRef, status]);

  // Time into the take (only while recording), for the characters' moves.
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setElapsed((e) => e + 0.25), 250);
    return () => clearInterval(timer);
  }, [recording]);

  const [talking, setTalking] = useState(false);
  // Investor, examiner and recruiter judge what you say (a ring that fills).
  const judged = character !== "audience" && !!who.meter;

  // How convinced the investor is (0–100), from your eyes and your voice.
  const [convinced, setConvinced] = useState(30);
  const sampleRef = useRef(sample);
  useEffect(() => {
    sampleRef.current = sample;
  }, [sample]);
  const silentFor = useRef(0);
  useEffect(() => {
    if (!judged || !recording || status !== "ready") return;
    const STEP = 0.25;
    const timer = setInterval(() => {
      const talking = (levelRef?.current ?? 0) > SPEAKING_LEVEL;
      silentFor.current = talking ? 0 : silentFor.current + STEP;
      const looking = sampleRef.current.looking;
      const rate = !looking
        ? -UNCONVINCE_AWAY
        : talking
          ? CONVINCE_TALKING
          : silentFor.current > LONG_SILENCE_S
            ? -UNCONVINCE_SILENT
            : CONVINCE_PAUSING;
      setConvinced((value) => Math.max(0, Math.min(100, value + rate * STEP)));
    }, STEP * 1000);
    return () => clearInterval(timer);
  }, [judged, recording, status, levelRef]);

  // The investor's verdict on what you've said so far, every few seconds:
  // the new audio is turned into text and weighed (live, roughly — the
  // real score comes from the full analysis at the end).
  const [verdict, setVerdict] = useState<number | null>(null);
  const [reaction, setReaction] = useState<string | null>(null);
  const saidSoFar = useRef("");
  const judging = useRef(false);
  const elapsedRef = useRef(0);
  useEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);
  useEffect(() => {
    if (!judged || !recording || !language || !liveChunkRef) return;
    const timer = setInterval(async () => {
      if (judging.current) return;
      const chunk = liveChunkRef.current?.();
      if (!chunk) return;
      judging.current = true;
      try {
        const text = await transcribeRecording([chunk], language);
        if (text?.trim()) {
          saidSoFar.current = `${saidSoFar.current} ${text}`.trim();
          const response = await fetch("/api/persuasion", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...(await aiHeaders()) },
            body: JSON.stringify({ language, topic, transcript: saidSoFar.current, seconds: elapsedRef.current, character }),
          });
          const data = (await response.json().catch(() => null)) as { score?: number; reaction?: string } | null;
          if (response.ok && typeof data?.score === "number") {
            setVerdict(data.score);
            if (data.reaction) {
              setReaction(data.reaction);
              // The recruiter's follow-ups count as the questions it asked.
              if (character === "recruiter" && data.reaction.includes("?")) statsRef.current.questions.push(data.reaction);
            }
          }
        }
      } catch {
        // No verdict this time: the meter keeps following eyes and voice.
      } finally {
        judging.current = false;
      }
    }, JUDGE_EVERY_S * 1000);
    return () => clearInterval(timer);
  }, [judged, character, recording, language, topic, liveChunkRef, statsRef]);
  useEffect(() => {
    if (!reaction) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTalking(true);
    const stopTalking = setTimeout(() => setTalking(false), 1600);
    const hide = setTimeout(() => setReaction(null), 5000);
    return () => {
      clearTimeout(stopTalking);
      clearTimeout(hide);
    };
  }, [reaction]);

  // The recruiter's questions.
  const [question, setQuestion] = useState<{ text: string } | null>(null);
  const asked = useRef(0);
  useEffect(() => {
    // Scripted questions only while the live follow-ups aren't coming.
    if (character !== "recruiter" || !who.questions || verdict !== null) return;
    const index = asked.current;
    if (index >= QUESTION_AT.length || elapsed < QUESTION_AT[index]) return;
    asked.current += 1;
    const text = who.questions[(statsRef.current.questions.length + Math.floor(Math.random() * who.questions.length)) % who.questions.length];
    statsRef.current.questions.push(text);
     
    setQuestion({ text });
    setTalking(true);
    chime();
  }, [elapsed, character, who.questions, statsRef, verdict]);
  useEffect(() => {
    if (!question) return;
    const stopTalking = setTimeout(() => setTalking(false), 1800);
    const timer = setTimeout(() => setQuestion(null), QUESTION_SHOWN_MS);
    return () => {
      clearTimeout(stopTalking);
      clearTimeout(timer);
    };
  }, [question]);

  // The examiner notes each look-away for a moment.
  const [noted, setNoted] = useState(false);
  const seenAways = useRef(0);
  useEffect(() => {
    if (character !== "examiner" || lookAways <= seenAways.current) return;
    seenAways.current = lookAways;
     
    setNoted(true);
    const timer = setTimeout(() => setNoted(false), 2200);
    return () => clearTimeout(timer);
  }, [lookAways, character]);

  const ready = status === "ready";
  const isInvestor = character === "investor";
  const hasMeter = judged;
  // What the ring shows: her verdict on what you say, minus what she loses
  // when you don't look at her; before her first verdict, eyes and voice
  // alone, kept modest.
  const gazePenalty = !recording ? 0 : (sample.looking ? 0 : 10) + (connection < 0.5 ? (0.5 - connection) * 30 : 0);
  const shownConvinced =
    verdict !== null ? Math.max(0, Math.min(100, verdict - gazePenalty)) : Math.min(PRE_VERDICT_CAP, convinced);
  const bored = isInvestor && recording && elapsed > 8 && shownConvinced < 25 && connection < BORED_BELOW + 0.2;
  const hurry = character === "investor" && recording && elapsed >= HURRY_AT;
  const attention = !ready ? 0.55 : sample.looking ? 1 : sample.face ? 0.22 : 0.1;
  const mood = !ready ? 0.1 : sample.looking ? look.moodLooking : look.moodAway;
  const faceState = {
    attention,
    mood,
    lookX: ready ? sample.x : 0,
    lookY: ready ? sample.y : 0,
    // Bored: its eyes drop to the watch.
    gazeX: bored ? 0.7 : 0,
    gazeY: bored ? -0.8 : 0,
    talking,
  };

  const message =
    status === "loading"
      ? t.loading
      : status === "denied"
        ? t.denied
        : status === "unavailable"
          ? t.unavailable
          : noted && who.noted
            ? who.noted
            : hurry && who.hurry
              ? who.hurry
              : bored && who.bored
                ? who.bored
                : !sample.looking
                  ? sample.face
                    ? who.away
                    : t.noFace
                  : hasMeter && who.meter && recording
                    ? shownConvinced >= 90
                      ? who.meter.won
                      : shownConvinced >= 65
                        ? who.meter.high
                        : shownConvinced >= 40
                          ? who.meter.mid
                          : who.meter.low
                    : who.looking;
  const warn = ready && (!sample.looking || noted || bored || hurry);
  const MessageIcon = !ready
    ? null
    : noted
      ? PenLine
      : hasMeter && recording && sample.looking && shownConvinced >= 65
        ? Sparkles
        : bored
        ? Watch
        : sample.looking
          ? Eye
          : sample.face
            ? EyeOff
            : ScanFace;
  const ring = size + 34;
  // The investor's ring is how convinced he is; everyone else's, eye contact.
  const ringValue = hasMeter ? shownConvinced / 100 : connection;
  const barColor = hasMeter
    ? shownConvinced >= 65
      ? "#facc15"
      : shownConvinced >= 40
        ? "#f59e0b"
        : "#ef4444"
    : connection >= 0.7
      ? "#22d3ee"
      : connection >= 0.45
        ? "#f59e0b"
        : "#ef4444";
  const radius = ring / 2 - 4;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="relative flex flex-col items-center overflow-hidden rounded-[32px] bg-[#05040d] px-4 pb-4 pt-5 text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_42%,rgba(79,70,229,0.28),transparent_70%)]"
      />
      <p className="relative mb-1 text-[12px] font-semibold uppercase tracking-[0.1em]" style={{ color: `hsl(${look.hue}, 90%, 72%)` }}>
        {who.name}
      </p>
      {character === "audience" ? (
        <AudienceRows state={faceState} size={size} />
      ) : (
        <div className="relative" style={{ width: ring, height: ring }}>
          <svg width={ring} height={ring} className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx={ring / 2} cy={ring / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={4} />
            {ready && (
              <circle
                cx={ring / 2}
                cy={ring / 2}
                r={radius}
                fill="none"
                stroke={barColor}
                strokeWidth={4}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - ringValue)}
                style={{ transition: "stroke-dashoffset 0.3s ease, stroke 0.3s ease" }}
              />
            )}
          </svg>
          <div className="absolute inset-[17px]">
            <HologramFace state={faceState} size={size} look={look} />
          </div>
          {(question || reaction) && (
            <div className="absolute inset-x-3 bottom-1 z-10 rounded-2xl border border-white/15 bg-black/55 px-3 py-2 text-left backdrop-blur-md">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em]" style={{ color: `hsl(${look.hue}, 90%, 72%)` }}>
                <MessageCircleQuestion className="h-3.5 w-3.5" />
                {question || reaction?.includes("?") ? questionLabel : CHARACTER_COPY[locale].saysLabel}
              </p>
              <p className="mt-0.5 text-[15px] font-semibold leading-snug">{question ? question.text : reaction}</p>
            </div>
          )}
        </div>
      )}

      <div className="relative mt-2 flex w-full max-w-[260px] flex-col items-center gap-1.5">
        {ready && (
          <>
            <span className="text-[13px] font-semibold uppercase tracking-[0.08em]" style={{ color: barColor }}>
              {hasMeter && who.meter
                ? who.meter.outOf10
                  ? `${who.meter.label} ${(shownConvinced / 10).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}/10`
                  : `${who.meter.label} ${Math.round(shownConvinced)}%`
                : `${t.connection} ${Math.round(connection * 100)}%`}
            </span>
            {hasMeter && (
              <span className="text-[11.5px] text-white/55">
                {t.connection} {Math.round(connection * 100)}%
              </span>
            )}
            {character === "audience" && (
              <span className="block h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <span
                  className="block h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.round(connection * 100)}%`, backgroundColor: barColor }}
                />
              </span>
            )}
          </>
        )}
      </div>
      <p
        className={cn(
          "relative mt-1.5 flex items-center gap-1.5 text-center text-[15px] font-semibold",
          warn ? "text-amber-300" : "text-white",
        )}
        aria-live="polite"
      >
        {MessageIcon && <MessageIcon className="h-4 w-4 shrink-0" />}
        {message}
      </p>
      <p className="relative mt-2 flex items-start gap-1.5 text-left text-[11.5px] leading-snug text-white/50">
        <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0" />
        {t.privacy}
      </p>
    </div>
  );
}

/** The measured share and look-aways to send with the take, or undefined
 *  when the face was barely tracked (no camera, no score). */
export function eyeContactResult(stats: EyeContactStats): { percent: number; lookAways: number } | undefined {
  if (stats.trackedMs < 10_000) return undefined;
  return { percent: Math.round((stats.lookingMs / stats.trackedMs) * 100), lookAways: stats.lookAways };
}
