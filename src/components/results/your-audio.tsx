"use client";

import { useEffect, useRef, useState } from "react";
import type { ChallengeReport, PracticeSession } from "@/types";
import { counted } from "@/lib/challenge-report";
import { getCurrentUser } from "@/lib/firebase/client";
import { quotePieces } from "@/lib/fillers-report";
import { useDict } from "@/lib/i18n";
import { getTake, type TakeAudio } from "@/lib/take-audio";
import { cn } from "@/utils/cn";
import { formatDuration } from "@/utils/format";
import s from "./challenge-report.module.css";

/** The voice of a practice, if this device still has it and it belongs to
 *  whoever is signed in. */
export function useTake(session: PracticeSession): TakeAudio | null {
  const [take, setTake] = useState<TakeAudio | null>(null);
  useEffect(() => {
    let gone = false;
    getCurrentUser()
      .then((user) => getTake(session.id, user?.id ?? "guest"))
      .then((found) => !gone && setTake(found))
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [session.id]);
  return take;
}

/** "Your audio": the take to listen to, and under it what was said with the
 *  fillers in bold. Without audio, only the text. */
export function YourAudio({
  take,
  transcript,
  fillers,
}: {
  take: TakeAudio | null;
  transcript: string;
  fillers: ChallengeReport["fillers"];
}) {
  const copy = useDict().challenges.report;
  return (
    <>
      {take && <Player take={take} />}
      <section className={cn(s.card, s.said)}>
        <div className={s.saidHead}>
          <h2>{copy.saidTitle}</h2>
          {fillers && <span>{counted(copy.lines.fillersCount, fillers.total)}</span>}
        </div>
        <p className="selectable whitespace-pre-wrap">
          {quotePieces(transcript, { from: 0, to: transcript.length }, fillers?.marks ?? []).map((piece, i) =>
            piece.filler ? <b key={i}>{piece.text}</b> : piece.text,
          )}
        </p>
      </section>
    </>
  );
}

function Player({ take }: { take: TakeAudio }) {
  const copy = useDict().challenges.report;
  const audioRef = useRef<HTMLAudioElement>(null);
  const [src, setSrc] = useState<string>();
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    const url = URL.createObjectURL(take.mp3);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [take]);

  function seek(seconds: number) {
    setAt(seconds);
    // Before it is loaded (iPhones wait for the first play) the jump is
    // made in onLoadedMetadata.
    if (audioRef.current?.readyState) audioRef.current.currentTime = seconds;
  }

  function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) audio.play().catch(() => setPlaying(false));
    else audio.pause();
  }

  if (broken) return null;
  return (
    <section className={cn(s.card, s.player)}>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(event) => {
          if (at) event.currentTarget.currentTime = at;
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => {
          if (!event.currentTarget.seeking) setAt(Math.min(event.currentTarget.currentTime, take.seconds));
        }}
        onEnded={() => seek(0)}
        onError={() => setBroken(true)}
      />
      <button type="button" className={s.play} aria-label={playing ? copy.pauseAudio : copy.listen} onClick={toggle}>
        <svg aria-hidden viewBox="0 0 24 24" fill="currentColor">
          <path d={playing ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M8 5v14l11-7z"} />
        </svg>
      </button>
      <div className={s.track}>
        <input
          type="range"
          min={0}
          max={take.seconds}
          step={0.1}
          value={at}
          aria-label={copy.tabAudio}
          aria-valuetext={`${formatDuration(at)} / ${formatDuration(take.seconds)}`}
          onChange={(event) => seek(Number(event.target.value))}
        />
        <p>
          <span>{formatDuration(at)}</span>
          <span>{formatDuration(take.seconds)}</span>
        </p>
      </div>
    </section>
  );
}
