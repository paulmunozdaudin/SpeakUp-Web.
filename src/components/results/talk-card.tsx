"use client";

import { Fragment, type ReactNode } from "react";
import type { ChallengeReport, ChallengeType, ReportItem, ReportPart, TranscriptSpan } from "@/types";
import { lineText } from "@/lib/challenge-report";
import { quotePieces, withPauses } from "@/lib/fillers-report";
import { useDict } from "@/lib/i18n";
import { cn } from "@/utils/cn";
import { FillerCounts, SpokenQuote } from "./fillers-card";
import s from "./challenge-report.module.css";

type ItemKey = keyof ReturnType<typeof useDict>["challenges"]["report"]["items"];

/** One part of a talk: a row per criterion with what happened, and what was
 *  said inside. The change that matters most is open and can't be closed. */
export function TalkCard({
  part,
  type,
  report,
  transcript,
}: {
  part: ReportPart;
  type: ChallengeType;
  report: ChallengeReport;
  transcript: string;
}) {
  const copy = useDict().challenges.report;
  return (
    <div className={s.rows}>
      {part.items.map((item) => {
        const key = item.key as ItemKey;
        if (item.key === report.focus && part.key !== "fluency") {
          return (
            <div key={key} className={cn(s.item, s.now)}>
              <p className={s.head}>
                <span className={s.name}>{copy.items[key]}</span>
                <span className={s.score}>{item.score}</span>
              </p>
              <strong>{item.fix ?? copy.fixes[key as keyof typeof copy.fixes]}</strong>
              {item.swaps ? (
                <>
                  <Swaps item={item} transcript={transcript} />
                  {item.why && <p className={s.small}>{item.why}</p>}
                  <p className={s.small}>
                    <i>{copy.example}</i> {copy.quote[0]}
                    {item.better}
                    {copy.quote[1]}
                  </p>
                </>
              ) : (
                <>
                  <p className={s.small}>
                    {item.quotes && (
                      <>
                        <i>{copy.heard}</i> <Said transcript={transcript} spans={item.quotes} />{" "}
                      </>
                    )}
                    {item.why}
                  </p>
                  <p className={s.small}>
                    <i>{copy.sayIt}</i> {copy.quote[0]}
                    {item.better}
                    {copy.quote[1]}
                  </p>
                </>
              )}
            </div>
          );
        }
        const more = <More item={item} type={type} report={report} transcript={transcript} />;
        const head = (
          <>
            <span className={s.name}>{copy.items[key]}</span>
            <span className={s.score}>{item.score}</span>
          </>
        );
        const line = <span className={s.summaryLine}>{lineText(copy, item.line)}</span>;
        // Nothing inside: nothing to open.
        if (!hasMore(item)) {
          return (
            <div key={key} className={cn(s.item, s.scored, s.closed)}>
              {head}
              {line}
            </div>
          );
        }
        return (
          <details key={key} className={cn(s.item, s.scored)} open={item.key === report.focus}>
            <summary>
              {head}
              <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="m6 9 6 6 6-6" />
              </svg>
              {line}
            </summary>
            <div className={s.theory}>{more}</div>
          </details>
        );
      })}
    </div>
  );
}

/** A 100 always says why: with a fixed reason when there is no other. */
const needsReason = (item: ReportItem) => item.score === 100 && !item.why && item.key !== "pauses";

const hasMore = (item: ReportItem) =>
  item.key === "pace" || item.key === "fillers" || needsReason(item) || !!(item.swaps || item.quotes || item.why || item.better || item.pauses?.good || item.pauses?.next);

/** Hard words, and next to each how to say it. */
function Swaps({ item, transcript }: { item: ReportItem; transcript: string }) {
  const copy = useDict().challenges.report;
  return (
    <div className={s.swaps}>
      <i>{copy.heard}</i>
      <i>{copy.sayIt}</i>
      {item.swaps?.map(({ said, say }) => (
        <Fragment key={said.from}>
          <span>
            {copy.quote[0]}
            {transcript.slice(said.from, said.to)}
            {copy.quote[1]}
          </span>
          <span>{say}</span>
        </Fragment>
      ))}
    </div>
  );
}

/** What was said, in pieces when something was left out in between. */
function Said({ transcript, spans }: { transcript: string; spans: TranscriptSpan[] }) {
  const copy = useDict().challenges.report;
  const text = spans
    .map((span) =>
      quotePieces(transcript, span, [])
        .map((piece) => piece.text)
        .join(""),
    )
    .join(" […] ")
    // "… […] …" says twice that something is missing.
    .replace(/…? \[…\] …?/g, " […] ");
  return (
    <>
      {copy.quote[0]}
      {text}
      {copy.quote[1]}
    </>
  );
}

function More({
  item,
  type,
  report,
  transcript,
}: {
  item: ReportItem;
  type: ChallengeType;
  report: ChallengeReport;
  transcript: string;
}) {
  const copy = useDict().challenges.report;
  if (item.key === "pace") {
    const code = "code" in item.line ? item.line.code : null;
    return code === "wordsPerMinute" ? (
      <p>{type === "story" ? copy.storyInRange : copy.talkingInRange}</p>
    ) : (
      <>
        <p>{code === "talkingFast" ? copy.slower : copy.faster}</p>
        <p>{copy.talkingRange}</p>
      </>
    );
  }
  if (item.key === "fillers" && type === "story") return <StoryFillers item={item} report={report} transcript={transcript} />;
  if (item.key === "fillers") return <Fillers item={item} report={report} transcript={transcript} />;
  if (item.key === "pauses") {
    const { good, next } = item.pauses ?? {};
    const score = item.score ?? 0;
    return (
      <>
        {good && (
          <p>
            <Place template={copy.pauseAfter} said={transcript.slice(good.after.from, good.after.to)} why={good.why} />
          </p>
        )}
        {next && score < 100 && <p className={s.heading}>{copy.example}</p>}
        {next && (
          <p>
            <Place template={copy.pauseBefore} said={`${transcript.slice(next.before.from, next.before.to).replace(/[.!?…]+$/, "")}…`} why={next.why} />
          </p>
        )}
      </>
    );
  }
  return (
    <>
      {item.key in copy.leads && <p>{copy.leads[item.key as keyof typeof copy.leads]}</p>}
      {item.swaps && <Swaps item={item} transcript={transcript} />}
      {item.quotes && !item.swaps && (
        <p className={s.gray}>
          <Said transcript={transcript} spans={item.quotes} />
        </p>
      )}
      {item.why && <p>{item.why}</p>}
      {needsReason(item) && <p>{copy.reasons[item.key as keyof typeof copy.reasons]}</p>}
      {item.better && (
        <>
          <p className={s.heading}>{copy.example}</p>
          <p>
            {copy.quote[0]}
            {item.better}
            {copy.quote[1]}
          </p>
        </>
      )}
    </>
  );
}

/** "Paraste tras «nadie te pide nada»: ahí dejas que cale tu razón." */
function Place({ template, said, why }: { template: string; said: string; why?: string }) {
  const copy = useDict().challenges.report;
  return (
    <>
      {template.replace("{quote}", () => `${copy.quote[0]}${said}${copy.quote[1]}`)}
      {why ? `${copy.colon}${why}` : "."}
    </>
  );
}

function Fillers({ item, report, transcript }: { item: ReportItem; report: ChallengeReport; transcript: string }) {
  const copy = useDict().challenges.report;
  const fillers = report.fillers;
  if (!fillers?.total) return <p>{lineText(copy, { code: "fillersNone", n: [transcript.trim().split(/\s+/).length] })}</p>;
  const start = item.items?.find((one) => one.key === "start");
  const middle = item.items?.find((one) => one.key === "middle");
  const way = (title: string, text: ReactNode) => (
    <p key={title}>
      <span className={s.kind}>{title}</span>
      {text}
    </p>
  );
  return (
    <>
      <FillerCounts fillers={fillers} />
      {(start || middle) && <p className={s.heading}>{copy.example}</p>}
      {start?.quotes?.map((span) => (
        <p key={span.from} className={s.gray}>
          {copy.startQuote} <SpokenQuote transcript={transcript} span={span} marks={fillers.marks} />
        </p>
      ))}
      {(["breathe", "question", "fact", "surprise", "image"] as const).map((key) => {
        const text = start?.starts?.[key];
        return text && way(copy.starts[key], `${key === "breathe" ? `${copy.pause} ` : ""}${copy.quote[0]}${text}${copy.quote[1]}`);
      })}
      {middle?.quotes?.map((span) => (
        <p key={span.from} className={s.gray}>
          {copy.middleQuote} <SpokenQuote transcript={transcript} span={span} marks={fillers.marks} />
        </p>
      ))}
      {middle?.quotes?.map((span) =>
        way(copy.swapPause, `${copy.quote[0]}${withPauses(transcript, span, fillers.marks, copy.pause)}${copy.quote[1]}`),
      )}
    </>
  );
}

/** In a story: where they were said, the most repeated and the sentence
 *  with a silence in their place. */
function StoryFillers({ item, report, transcript }: { item: ReportItem; report: ChallengeReport; transcript: string }) {
  const copy = useDict().challenges.report;
  const fillers = report.fillers;
  if (!fillers?.total) return <p>{lineText(copy, { code: "fillersNone", n: [transcript.trim().split(/\s+/).length] })}</p>;
  const spans = (item.items ?? []).flatMap((one) => one.quotes ?? []);
  const [first, second] = fillers.byWord;
  const quoted = (text: string) => `${copy.quote[0]}${text}${copy.quote[1]}`;
  const example = spans[0] && silent(withPauses(transcript, spans[0], fillers.marks, "…"));
  return (
    <>
      {spans.length > 0 && (
        <p className={s.gray}>
          {copy.quote[0]}
          {spans.map((span, i) => (
            <Fragment key={span.from}>
              {i > 0 && " […] "}
              {quotePieces(transcript, span, fillers.marks)
                .filter((piece) => piece.text !== "…" || spans.length === 1)
                .map((piece, k) => (piece.filler ? <b key={k}>{piece.text}</b> : piece.text))}
            </Fragment>
          ))}
          {copy.quote[1]}
        </p>
      )}
      {first.count > 1 && first.count > (second?.count ?? 0) && (
        <p>{copy.mostRepeated.replace("{quote}", () => quoted(first.word))}</p>
      )}
      <p className={s.heading}>{copy.example}</p>
      <p>{copy.holdFiller.replace("{quote}", () => quoted(first.word))}</p>
      {example && <p>{quoted(example)}</p>}
    </>
  );
}

/** "… una vez en clase … me tocaba" → "Una vez en clase… me tocaba". */
function silent(text: string) {
  const clean = text
    .replace(/[\s,]*…[\s,]*/g, "… ")
    .replace(/^[…\s]+/, "")
    .trim();
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}
