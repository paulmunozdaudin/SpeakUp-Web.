"use client";

import type { ReportItem, ReportPart, ChallengeReport, TranscriptSpan } from "@/types";
import { lineText } from "@/lib/challenge-report";
import { fill } from "@/lib/challenges";
import { quotePieces, withPauses } from "@/lib/fillers-report";
import { useDict } from "@/lib/i18n";
import { cn } from "@/utils/cn";
import s from "./challenge-report.module.css";

/** "Zero fillers": which ones, how the talk opened and how to open it
 *  instead, and the same for one later on. */
export function FillersCard({ part, report, transcript }: { part: ReportPart; report: ChallengeReport; transcript: string }) {
  const copy = useDict().challenges.report;
  const fillers = report.fillers;
  if (!fillers?.total) {
    return (
      <div className={s.pace}>
        {/* Nothing to celebrate when hardly anything was said. */}
        {!report.cap && <strong>{copy.done}</strong>}
        <p>{lineText(copy, part.items[0].line)}</p>
      </div>
    );
  }
  return (
    <>
      <div className={s.text}>
        <FillerCounts fillers={fillers} />
      </div>
      {part.items.map((item) =>
        item.key === "start" ? (
          <Opening key={item.key} item={item} transcript={transcript} marks={fillers.marks} />
        ) : (
          <details key={item.key} className={s.item} open={report.focus === item.key}>
            <summary>
              <span className={s.name}>{copy.middleTitle}</span>
              <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="m6 9 6 6 6-6" />
              </svg>
              <span className={s.summaryLine}>{lineText(copy, item.line)}</span>
            </summary>
            {item.quotes?.map((span) => (
              <div key={span.from} className={s.theory}>
                <p className={s.gray}>
                  <SpokenQuote transcript={transcript} span={span} marks={fillers.marks} />
                </p>
                <p className={s.heading}>{copy.example}</p>
                <p>
                  {copy.quote[0]}
                  {withPauses(transcript, span, fillers.marks, copy.pause)}
                  {copy.quote[1]}
                </p>
              </div>
            ))}
          </details>
        ),
      )}
    </>
  );
}

/** "eh 4 · bueno 3". */
export function FillerCounts({ fillers }: { fillers: NonNullable<ChallengeReport["fillers"]> }) {
  return (
    <p className={s.counts}>
      {fillers.byWord.map(({ word, count }, i) => (
        <span key={word}>
          <span className={s.nowrap}>
            {word} <b>{count}</b>
            {i < fillers.byWord.length - 1 && " ·"}
          </span>{" "}
        </span>
      ))}
    </p>
  );
}

function Opening({ item, transcript, marks }: { item: ReportItem; transcript: string; marks: TranscriptSpan[] }) {
  const copy = useDict().challenges.report;
  const starts = (["breathe", "question", "fact"] as const).flatMap((key) => {
    const text = item.starts?.[key];
    return text ? [{ key, text }] : [];
  });
  return (
    <div className={cn(s.item, s.now)}>
      <p className={s.name}>{copy.startTitle}</p>
      <strong>{fill(copy.startFix, { words: item.fix ?? "" })}</strong>
      <p className={s.small}>{lineText(copy, item.line)}</p>
      {item.quotes?.map((span) => (
        <p key={span.from} className={s.small}>
          <i>{copy.heard}</i> <SpokenQuote transcript={transcript} span={span} marks={marks} />
        </p>
      ))}
      {starts.length > 0 && (
        <p className={s.small}>
          <i>{copy.sayIt}</i>
          {copy.sayItWays[starts.length - 1]}
        </p>
      )}
      {starts.map(({ key, text }) => (
        <p key={key} className={s.small}>
          <span className={s.way}>{copy.starts[key]}</span>
          {key === "breathe" && `${copy.pause} `}
          {copy.quote[0]}
          {text}
          {copy.quote[1]}
        </p>
      ))}
    </div>
  );
}

/** What was said, with its fillers in bold. */
export function SpokenQuote({ transcript, span, marks }: { transcript: string; span: TranscriptSpan; marks: TranscriptSpan[] }) {
  const copy = useDict().challenges.report;
  return (
    <>
      {copy.quote[0]}
      {quotePieces(transcript, span, marks).map((piece, i) => (piece.filler ? <b key={i}>{piece.text}</b> : piece.text))}
      {copy.quote[1]}
    </>
  );
}
