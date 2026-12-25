"use client";

import Link from "next/link";
import { Briefcase, ChevronRight, Lock, Presentation } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useDict } from "@/lib/i18n";
import { useFreeQuota } from "@/hooks/use-free-quota";
import { paywallHref } from "@/lib/paywall-entry";
import { cn } from "@/utils/cn";

export type PracticeKind = "presentation" | "interview" | "exam" | "reading" | "challenges";

/** One line of a plain list: an icon, what it is, a hint, and a way in.
 *  No box of its own — the rows are told apart by a hairline. */
export function ListRow({
  href,
  onClick,
  icon: Icon,
  title,
  hint,
  tag,
  trailing,
  className,
}: {
  /** Where it leads — or `onClick`, for a row that acts in place. */
  href?: string;
  onClick?: () => void;
  icon?: LucideIcon;
  title: React.ReactNode;
  hint?: React.ReactNode;
  /** A word next to the title, e.g. "For you". */
  tag?: string;
  trailing?: React.ReactNode;
  className?: string;
}) {
  const body = (
    <>
      {Icon && <Icon className="h-[22px] w-[22px] shrink-0 text-muted" strokeWidth={1.8} />}
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-[16px] font-semibold leading-tight">{title}</span>
          {tag && <span className="shrink-0 text-[12px] font-semibold text-accent">{tag}</span>}
        </span>
        {hint && <span className="mt-0.5 block text-[13px] leading-snug text-muted">{hint}</span>}
      </span>
      {trailing ?? <ChevronRight className="h-5 w-5 shrink-0 text-muted/60" />}
    </>
  );
  const rowClass = cn("flex w-full items-center gap-3.5 py-3.5 text-left active:opacity-60", className);
  return href ? (
    <Link href={href} className={rowClass}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cn(rowClass, "cursor-pointer")}>
      {body}
    </button>
  );
}

/**
 * The longer ways of practising (something specific to get ready for), as
 * a list that says what each one is. The 1-minute challenges live in their
 * own tab, so they are not repeated here. The ones that fit the user's
 * goals go first, in the order they marked them, with "For you".
 */
export function PracticeList({
  recommended = [],
  onPresentation,
  className,
}: {
  recommended?: string[];
  /** On the practice page itself, a presentation is set up in place. */
  onPresentation?: () => void;
  className?: string;
}) {
  const h = useDict().appHome;
  // After the first practice, without Premium: both lead to Premium.
  const locked = useFreeQuota()?.left === 0;
  const rows: { id: PracticeKind; href: string; icon: LucideIcon; title: string; hint: string }[] = [
    { id: "presentation", href: "/practice?section=presentation", icon: Presentation, title: h.rowPresentation, hint: h.rowPresentationHint },
    { id: "interview", href: "/interview", icon: Briefcase, title: h.rowInterview, hint: h.rowInterviewHint },
  ];
  const place = (id: string) => (recommended.includes(id) ? recommended.indexOf(id) : recommended.length);
  rows.sort((x, y) => place(x.id) - place(y.id));

  return (
    <div className={cn("divide-y divide-border", className)}>
      {rows.map((row) => (
        <ListRow
          key={row.id}
          href={locked ? paywallHref("practice") : row.id === "presentation" && onPresentation ? undefined : row.href}
          onClick={!locked && row.id === "presentation" ? onPresentation : undefined}
          trailing={locked ? <Lock className="h-[18px] w-[18px] shrink-0 text-[#eab308]" /> : undefined}
          icon={row.icon}
          title={row.title}
          hint={row.hint}
          tag={recommended.includes(row.id) ? h.forYou : undefined}
        />
      ))}
    </div>
  );
}
