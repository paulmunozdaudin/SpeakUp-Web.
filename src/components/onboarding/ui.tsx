"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Check, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";

/** One question: the title and the answers scroll if they don't fit, and
 *  what goes below (`footer`) is always in sight. */
export function Question({
  eyebrow,
  title,
  subtitle,
  footer,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  // A new question is read out from its title.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  return (
    <>
      <div className="-mx-5 min-h-0 flex-1 overflow-y-auto px-5 pb-8 pt-4">
        {eyebrow && <p className="mb-2 text-[13px] font-semibold text-accent dark:text-[#a5b4fc]">{eyebrow}</p>}
        <h1 ref={heading} tabIndex={-1} className="text-balance text-[27px] font-bold leading-[1.15] tracking-tight outline-none!">
          {title}
        </h1>
        {subtitle && <p className="mt-2 text-pretty text-[16px] leading-snug text-muted">{subtitle}</p>}
        <div className="mt-5 space-y-2">{children}</div>
      </div>
      {footer && (
        <div className="relative shrink-0 pt-2">
          {/* Answers that don't fit fade out: there is more below. */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-full h-8 bg-linear-to-t from-background to-transparent" />
          {footer}
        </div>
      )}
    </>
  );
}

const ROW = "flex min-h-[52px] w-full items-center gap-3 rounded-2xl border-2 px-3.5 py-2 text-left";

export function rowClass(selected: boolean): string {
  return cn(ROW, selected ? "border-accent bg-accent-soft" : "border-border bg-surface");
}

/** The round mark at the end of an answer (square when several can be). */
export function Mark({ selected, several = false }: { selected: boolean; several?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-6 w-6 shrink-0 items-center justify-center border-2",
        several ? "rounded-lg" : "rounded-full",
        selected ? "border-accent bg-accent text-white" : "border-border dark:border-white/25",
      )}
    >
      {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
    </span>
  );
}

/** A tappable answer. */
export function Option({
  icon: Icon,
  label,
  line,
  selected,
  several,
  onSelect,
}: {
  icon?: LucideIcon | ((props: { className?: string }) => ReactNode);
  label: ReactNode;
  line?: string;
  selected: boolean;
  several?: boolean;
  onSelect: () => void;
}) {
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} className={cn(rowClass(selected), "cursor-pointer")}>
      {Icon && <Icon className={cn("h-5.5 w-5.5 shrink-0", selected ? "text-accent" : "text-muted")} />}
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold leading-snug">{label}</span>
        {line && <span className="block text-[14px] leading-snug text-muted">{line}</span>}
      </span>
      <Mark selected={selected} several={several} />
    </button>
  );
}

/** What Eloq answers to the choice just made, right above the button. */
export function Reply({ children }: { children: ReactNode }) {
  return (
    <p aria-live="polite" className="mb-3 text-balance text-center text-[15px] font-medium leading-snug text-accent empty:hidden dark:text-[#a5b4fc]">
      {children}
    </p>
  );
}

export function MainButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return <Button size="lg" className={cn("h-auto min-h-14 w-full rounded-2xl py-2 text-base", className)} {...props} />;
}

export function TextButton({ children, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="mt-1 flex min-h-11 w-full cursor-pointer items-center justify-center text-[15px] font-medium text-muted disabled:opacity-50"
      {...props}
    >
      {children}
    </button>
  );
}
