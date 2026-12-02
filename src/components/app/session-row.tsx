"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { PracticeSessionSummary } from "@/types";
import { useDict } from "@/lib/i18n";
import { scoreColor } from "@/components/app/ring";
import { formatDate, formatDuration } from "@/utils/format";

/** One past practice, as a line of a list: its score, what it was and when. */
export function SessionRow({
  session,
  children,
}: {
  session: PracticeSessionSummary;
  /** Extra action after the text (delete, in the history). */
  children?: React.ReactNode;
}) {
  const d = useDict();
  return (
    <div className="flex items-center gap-3 py-3.5">
      <Link href={`/results/${session.id}`} className="flex min-w-0 flex-1 items-center gap-3.5 active:opacity-60">
        <span
          className="w-9 shrink-0 text-center text-[22px] font-bold leading-none tabular-nums"
          style={{ color: scoreColor(session.overallScore) }}
        >
          {Math.round(session.overallScore)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15.5px] font-semibold">{session.topic}</span>
          <span className="mt-0.5 block truncate text-[13px] text-muted">
            {d.modes[session.mode]} · {formatDate(session.createdAt)} · {formatDuration(session.durationSeconds)}
          </span>
        </span>
      </Link>
      {children ?? (
        <Link href={`/results/${session.id}`} aria-label={d.history.openReport} className="text-muted/60">
          <ChevronRight className="h-5 w-5" />
        </Link>
      )}
    </div>
  );
}
