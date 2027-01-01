"use client";

import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import type { ChallengeEvaluation, ChallengeReport, PracticeSession, ReportPart, ReportPartKey } from "@/types";
import { useAndroidBack } from "@/hooks/use-android-back";
import { useSessions } from "@/hooks/use-sessions";
import { useSharePlace } from "@/hooks/use-share-place";
import { logEvent } from "@/lib/analytics";
import { counted, lineText, partShares, pointsUp, scoreExplained } from "@/lib/challenge-report";
import { fill } from "@/lib/challenges";
import { useDict } from "@/lib/i18n";
import { shareText } from "@/lib/native";
import { splitStopMark } from "@/lib/reading-stops";
import { cn } from "@/utils/cn";
import { formatDuration } from "@/utils/format";
import { scoreLabelKey, type ScoreLabelKey } from "@/utils/score";
import { FillersCard } from "./fillers-card";
import { TalkCard } from "./talk-card";
import { ScorePartsRing } from "./score-parts-ring";
import { useTake, YourAudio } from "./your-audio";
import s from "./challenge-report.module.css";

/** Purple, green and coral, each with its meaning (never for anything else). */
const PART_COLOR: Record<ReportPartKey, string> = {
  stops: "var(--r-structure)",
  blanks: "var(--r-clarity)",
  pace: "var(--r-fluency)",
  fillers: "var(--r-fluency)",
  structure: "var(--r-structure)",
  clarity: "var(--r-clarity)",
  explanation: "var(--r-clarity)",
  fluency: "var(--r-fluency)",
};

/** The parts with several criteria inside. */
const isTalk = (key: ReportPartKey): key is "structure" | "clarity" | "explanation" | "fluency" =>
  key === "explanation" || key === "structure" || key === "clarity" || key === "fluency";

const SCALE: [ScoreLabelKey, string][] = [
  ["excellent", "90–100"],
  ["great", "75–89"],
  ["good", "60–74"],
  ["fair", "45–59"],
  ["needsWork", "0–44"],
];

/**
 * The result of a challenge with the new report: the score and its parts
 * in one block, everything else in a row under it, and the audio with what
 * was said in a second tab.
 */
export function ChallengeReportView({
  session,
  evaluation,
  report,
}: {
  session: PracticeSession;
  evaluation: ChallengeEvaluation;
  report: ChallengeReport;
}) {
  const d = useDict();
  const copy = d.challenges.report;
  const [tab, setTab] = useState<"result" | "audio">("result");
  const [copied, setCopied] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const close = useCallback(() => setExplaining(false), []);
  const { sessions } = useSessions();
  const up = pointsUp(session, sessions);
  const { score } = evaluation;
  const shares = partShares(report.parts);
  const take = useTake(session);
  const { ref: headRef, place } = useSharePlace();
  const share = (
    <button
      type="button"
      className={cn(s.share, place === "icon" && !copied && s.iconOnly)}
      data-measure="share"
      onClick={async () => {
        const result = await shareText(
          d.results.shareText.replace("{score}", String(score)),
          "https://eloq-oral.com",
        );
        if (result === "shared") logEvent("share", { method: "system", content_type: "result" });
        setCopied(result === "copied");
      }}
    >
      <span>{copied ? d.results.shareCopied : d.results.share}</span>
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
      </svg>
    </button>
  );

  return (
    <div className={s.page}>
      <div aria-hidden className={s.ground} />
      <div ref={headRef} className={s.titles}>
        <div className={cn(s.top, copied && s.wraps)}>
          <h1 data-measure="title">{d.challenges.types[evaluation.type].name}</h1>
          {place !== "time" && share}
        </div>
        <div className={cn(s.top, copied && s.wraps)}>
          <p className={s.sub} data-measure="time">
            {d.modes.challenge} · {formatDuration(session.durationSeconds)}
            {up !== null && <span className={s.up}>{fill(copy.pointsUp, { n: up })}</span>}
          </p>
          {place === "time" && share}
        </div>
      </div>

      <div className={s.tabs} role="tablist" aria-label={copy.tabs}>
        {(["result", "audio"] as const).map((key) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
            {key === "result" ? copy.tabResult : copy.tabAudio}
          </button>
        ))}
      </div>

      {/* Kept while the other tab is up, so the ring doesn't start again. */}
      <div role="tabpanel" hidden={tab !== "result"}>
        <section className={cn(s.card, s.sum)}>
          <div className={s.hero}>
            <ScorePartsRing
              score={score}
              label={report.parts.map((part) => `${copy.parts[part.key]} ${part.score}`).join(", ")}
              parts={report.parts.map((part, i) => ({ score: part.score, share: shares[i], color: PART_COLOR[part.key] }))}
            />
            <ScoreWord word={d.scoreLabels[scoreLabelKey(score)]} />
          </div>
          <button type="button" className={s.info} aria-label={copy.infoTitle} onClick={() => setExplaining(true)}>
            <svg viewBox="0 0 14 14" aria-hidden>
              <circle cx="7" cy="2.1" r="1.7" fill="currentColor" />
              <path d="M4.4 5.6h3.5v6M4 11.9h6.3" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          {report.parts.map((part) => (
            <div key={part.key} className={s.row}>
              <i className={s.dot} style={{ background: PART_COLOR[part.key] }} />
              <span className={s.name}>{copy.parts[part.key]}:</span>
              <span className={s.score}>{part.score}/100</span>
              <span className={s.line}>{lineText(copy, part.line)}</span>
            </div>
          ))}
        </section>

        {evaluation.reading && (
          <Block title={copy.readingTitle}>
            <ReadingText title={session.analysis.challenge?.prompt ?? session.topic} reading={evaluation.reading} />
          </Block>
        )}
        {report.parts.map((part) => (
          <Block key={part.key} title={isTalk(part.key) ? copy.about[part.key] : copy.parts[part.key]}>
            {isTalk(part.key) ? (
              <TalkCard part={part} type={evaluation.type} report={report} transcript={session.analysis.transcript} />
            ) : part.key === "pace" ? (
              <Pace part={part} />
            ) : part.key === "fillers" ? (
              <FillersCard part={part} report={report} transcript={session.analysis.transcript} />
            ) : (
              <p className={s.text}>{lineText(copy, part.items[0].line)}</p>
            )}
          </Block>
        ))}
      </div>

      {tab === "audio" && (
        <div role="tabpanel">
          <YourAudio take={take} transcript={session.analysis.transcript} fillers={report.fillers} />
        </div>
      )}

      <div className={s.footer}>
        <Link href="/dashboard">{copy.continue}</Link>
      </div>

      <ScoreSheet open={explaining} onClose={close} title={copy.infoTitle}>
        {scoreExplained(copy, report, score).map((text) => (
          <p key={text}>{text}</p>
        ))}
        <ul>
          {SCALE.map(([key, range]) => (
            <li key={key}>
              <b>{d.scoreLabels[key]}</b>
              <span>{range}</span>
            </li>
          ))}
        </ul>
      </ScoreSheet>
    </div>
  );
}

/** The word of the scale: beside the ring or, when large text makes it too
 *  wide, under it. In large text the first word reaches the height of the "i"
 *  and has to leave room for it (.word::before); the longest ones ("Excelente")
 *  are already under the ring by then. */
function ScoreWord({ word }: { word: string }) {
  const first = word.split(" ")[0];
  return (
    <strong className={s.word} data-first={first.length < 9 ? first : undefined}>
      {word}
    </strong>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h2 className={s.title}>{title}</h2>
      <section className={s.card}>{children}</section>
    </>
  );
}

function Pace({ part }: { part: ReportPart }) {
  const copy = useDict().challenges.report;
  const code = "code" in part.line ? part.line.code : null;
  return (
    <div className={s.pace}>
      <p>{lineText(copy, part.items[0].line)}</p>
      {code === "paceFast" && <strong>{copy.slower}</strong>}
      {code === "paceSlow" && <strong>{copy.faster}</strong>}
      <p>{code === "paceGood" ? copy.paceInRange : copy.paceRange}</p>
    </div>
  );
}

/** The text that had to be read: words not read crossed out, marks read
 *  straight through in a box. */
function ReadingText({ title, reading }: { title: string; reading: NonNullable<ChallengeEvaluation["reading"]> }) {
  const copy = useDict().challenges.report;
  const unread = reading.words.filter((word) => !word.read).length;
  return (
    <div className={s.text}>
      <p>
        {fill(copy.textTitle, { title })} ·{" "}
        {unread ? (
          <>
            <em>{counted(copy.unread, unread)}</em> {copy.unreadEnd[unread === 1 ? 0 : 1]}
          </>
        ) : (
          copy.allRead
        )}
      </p>
      <p className={s.reading}>
        {reading.words.map((word, index) => {
          const { before, mark, after } = splitStopMark(word.text);
          const text = word.read ? before : <s>{before}</s>;
          // French writes some marks on their own: they stay with their word.
          const space = index === 0 ? "" : before ? " " : "\u00a0";
          return (
            <Fragment key={index}>
              {space}
              {reading.stops?.skipped.includes(index) ? (
                <span className={s.nowrap}>
                  {text}
                  <span className={s.stop}>{mark}</span>
                  {after}
                </span>
              ) : (
                <>
                  {text}
                  {mark}
                  {after}
                </>
              )}
            </Fragment>
          );
        })}
      </p>
    </div>
  );
}

function ScoreSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const copy = useDict().challenges.report;
  const closeRef = useRef<HTMLButtonElement>(null);
  const openedAt = useRef(0);
  useAndroidBack(onClose, open);
  useEffect(() => {
    if (!open) return;
    openedAt.current = performance.now();
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus({ preventScroll: true });
    };
  }, [open, onClose]);
  return (
    <div
      className={cn(s.sheet, open && s.open)}
      inert={!open}
      onClick={(event) => {
        // Not while it comes up: a double tap on the "i" would close it.
        if (event.target === event.currentTarget && performance.now() - openedAt.current > 300) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={title}>
        <button ref={closeRef} type="button" className={s.close} aria-label={copy.close} onClick={onClose}>
          <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M3 3l10 10M13 3 3 13" />
          </svg>
        </button>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}
