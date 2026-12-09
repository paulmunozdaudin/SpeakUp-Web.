"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, ScanFace, ShieldCheck } from "lucide-react";
import { useLocale } from "@/lib/i18n";
import { useGazeTracker } from "@/hooks/use-gaze-tracker";
import { HologramFace } from "./hologram-face";
import { cn } from "@/utils/cn";

/** What "Look at me" measures while the take is being recorded. */
export interface EyeContactStats {
  /** Time with a face in view, and of it, time looking at the camera. */
  trackedMs: number;
  lookingMs: number;
  lookAways: number;
}

export const EMPTY_EYE_STATS: EyeContactStats = { trackedMs: 0, lookingMs: 0, lookAways: 0 };

/** A glance away shorter than this doesn't count as looking away. */
const LOOK_AWAY_MS = 700;

const COPY = {
  es: {
    loading: "Activando el holograma…",
    denied: "Permite la cámara para que el holograma pueda verte (Ajustes › Eloq › Cámara).",
    unavailable: "No se ha podido activar la cámara: el reto contará sin contacto visual.",
    looking: "Te está mirando. Mírale a los ojos",
    away: "¡Le has perdido! Vuelve a mirarle",
    noFace: "No te ve: ponte delante de la cámara",
    connection: "Conexión",
    privacy: "La cámara solo se usa en tu móvil para saber hacia dónde miras. No se graba ni se envía.",
  },
  en: {
    loading: "Activating the hologram…",
    denied: "Allow the camera so the hologram can see you (Settings › Eloq › Camera).",
    unavailable: "The camera couldn't start: the challenge will count without eye contact.",
    looking: "It's watching you. Look it in the eyes",
    away: "You lost it! Look back at it",
    noFace: "It can't see you: get in front of the camera",
    connection: "Connection",
    privacy: "The camera is only used on your phone to tell where you're looking. Nothing is recorded or sent.",
  },
  fr: {
    loading: "Activation de l'hologramme…",
    denied: "Autorise la caméra pour que l'hologramme puisse te voir (Réglages › Eloq › Caméra).",
    unavailable: "La caméra n'a pas pu démarrer : le défi comptera sans contact visuel.",
    looking: "Il te regarde. Regarde-le dans les yeux",
    away: "Tu l'as perdu ! Regarde-le à nouveau",
    noFace: "Il ne te voit pas : place-toi devant la caméra",
    connection: "Connexion",
    privacy: "La caméra sert uniquement sur ton téléphone à savoir où tu regardes. Rien n'est enregistré ni envoyé.",
  },
} as const;

/**
 * "Look at me": the hologram under the camera, the live connection ring
 * and the eye-contact count while recording. Fills `statsRef` for the
 * caller to send with the take.
 */
export function HologramStage({
  recording,
  statsRef,
  size = 230,
}: {
  recording: boolean;
  statsRef: React.MutableRefObject<EyeContactStats>;
  size?: number;
}) {
  const { locale } = useLocale();
  const t = COPY[locale];
  const { status, sample } = useGazeTracker(true);
  const [connection, setConnection] = useState(1);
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
  }, [sample, recording, statsRef, status]);

  const ready = status === "ready";
  const attention = !ready ? 0.55 : sample.looking ? 1 : sample.face ? 0.22 : 0.1;
  const mood = !ready ? 0.1 : sample.looking ? 0.6 : -0.7;

  const message =
    status === "loading"
      ? t.loading
      : status === "denied"
        ? t.denied
        : status === "unavailable"
          ? t.unavailable
          : sample.looking
            ? t.looking
            : sample.face
              ? t.away
              : t.noFace;
  const ring = size + 34;
  const radius = ring / 2 - 4;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="relative flex flex-col items-center overflow-hidden rounded-[32px] bg-[#05040d] px-4 pb-4 pt-5 text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_42%,rgba(79,70,229,0.28),transparent_70%)]"
      />
      <div className="relative" style={{ width: ring, height: ring }}>
        <svg width={ring} height={ring} className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx={ring / 2} cy={ring / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={4} />
          {ready && (
            <circle
              cx={ring / 2}
              cy={ring / 2}
              r={radius}
              fill="none"
              stroke={connection >= 0.7 ? "#22d3ee" : connection >= 0.45 ? "#f59e0b" : "#ef4444"}
              strokeWidth={4}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - connection)}
              style={{ transition: "stroke-dashoffset 0.3s ease, stroke 0.3s ease" }}
            />
          )}
        </svg>
        <div className="absolute inset-[17px]">
          <HologramFace state={{ attention, mood, lookX: ready ? sample.x : 0, lookY: ready ? sample.y : 0 }} size={size} />
        </div>
      </div>

      <div className="relative mt-1 flex items-center gap-3">
        {ready && (
          <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-cyan-300/90">
            {t.connection} {Math.round(connection * 100)}%
          </span>
        )}
      </div>
      <p
        className={cn(
          "relative mt-1.5 flex items-center gap-1.5 text-center text-[15px] font-semibold",
          ready && !sample.looking ? "text-amber-300" : "text-white",
        )}
        aria-live="polite"
      >
        {ready ? sample.looking ? <Eye className="h-4 w-4" /> : sample.face ? <EyeOff className="h-4 w-4" /> : <ScanFace className="h-4 w-4" /> : null}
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
