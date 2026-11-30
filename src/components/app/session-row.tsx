"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { PracticeSessionSummary } from "@/types";
import { useDict } from "@/lib/i18n";
import { Ring, scoreColor } from "@/components/app/ring";
import { formatDate, formatDuration } from "@/utils/format";

/** One past practice in the app's lists: its score as a ring, what it was
 *  and when. */
export function SessionRow({
  session,
  children,
}: {
  session: PracticeSessionSummary;
  /** Extra action after the text (delete, in the history). */
  children?: React.ReactNode;
}) {
  const d = useDict();
  const color = scoreColor(session.overallScore);
  return (
    <div className="flex items-center gap-3 rounded-3xl bg-surface p-3.5">
      <Link href={`/results/${session.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Ring value={session.overallScore} size={46} thickness={4.5} color={color} animate={false}>
          <span className="text-sm font-extrabold tabular-nums" style={{ color }}>
            {Math.round(session.overallScore)}
          </span>
        </Ring>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{session.topic}</span>
          <span className="mt-0.5 block truncate text-xs text-muted">
            {d.modes[session.mode]} · {formatDate(session.createdAt)} · {formatDuration(session.durationSeconds)}
          </span>
        </span>
      </Link>
      {children ?? (
        <Link href={`/results/${session.id}`} aria-label={d.history.openReport} className="text-muted">
          <ChevronRight className="h-5 w-5" />
        </Link>
      )}
    </div>
  );
}
