"use client";

import { Children, useEffect, useRef, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";

type Icon = LucideIcon | ((props: { className?: string }) => ReactNode);

/** A text with "{name}" in it, for whoever would rather not say it too. */
export function withName(text: string, name: string): string {
  if (name) return text.replace("{name}", name);
  const rest = text.replace(/^\{name\}, |,? \{name\}/, "");
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** The title of a screen, always at the same height and of the same size. */
export function Title({ title, subtitle }: { title: string; subtitle?: string }) {
  // A new screen is read out from its title.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="text-balance text-[28px] font-bold leading-[1.15] tracking-tight outline-none!">
        {title}
      </h1>
      {subtitle && <p className="mt-2 text-pretty text-[16px] leading-snug text-muted">{subtitle}</p>}
    </>
  );
}

/** The mould of every screen: the title, what goes with it (it scrolls if it
 *  doesn't fit) and the button (`footer`), always in sight. */
export function Screen({
  title,
  subtitle,
  header,
  footer,
  fades = true,
  children,
}: {
  title?: string;
  subtitle?: string;
  /** Instead of the title and the subtitle. */
  header?: ReactNode;
  footer?: ReactNode;
  /** False where the background changes behind it. */
  fades?: boolean;
  children?: ReactNode;
}) {
  return (
    <>
      <div className="-mx-5 min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-4">
        <div className="flex min-h-full flex-col">
          {header ?? <Title title={title!} subtitle={subtitle} />}
          {children}
        </div>
      </div>
      {footer && (
        <div className="relative shrink-0 pt-2">
          {/* What doesn't fit fades out: there is more below. */}
          {fades && (
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-full h-6 bg-linear-to-t from-background to-transparent" />
          )}
          {footer}
        </div>
      )}
    </>
  );
}

/** Cards, or whatever is inside, that come in one by one: all of them are in
 *  their place within a second. */
export function OneByOne({ className, children }: { className?: string; children: ReactNode }) {
  const still = useReducedMotion();
  const items = Children.toArray(children);
  const gap = Math.min(0.1, 0.65 / items.length);
  return (
    <div className={cn("mt-5 space-y-2", className)}>
      {items.map((item, i) => (
        <motion.div
          key={i}
          initial={still ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: i * gap, ease: "easeOut" }}
        >
          {item}
        </motion.div>
      ))}
    </div>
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

function Texts({ label, line }: { label: ReactNode; line?: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block text-[17px] font-semibold leading-snug">{label}</span>
      {line && <span className="block text-pretty text-[15px] leading-snug text-muted">{line}</span>}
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
  icon?: Icon;
  label: ReactNode;
  line?: string;
  selected: boolean;
  several?: boolean;
  onSelect: () => void;
}) {
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} className={cn(rowClass(selected), "cursor-pointer")}>
      {Icon && <Icon className={cn("h-5.5 w-5.5 shrink-0", selected ? "text-accent dark:text-[#a5b4fc]" : "text-muted")} />}
      <Texts label={label} line={line} />
      <Mark selected={selected} several={several} />
    </button>
  );
}

/** A card that tells something: the picture on the left, two lines. */
export function Card({ icon: Icon, label, line }: { icon: Icon; label: string; line?: string }) {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-surface px-3.5 py-3">
      <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent dark:text-[#a5b4fc]">
        <Icon className="h-5.5 w-5.5" />
      </span>
      <Texts label={label} line={line} />
    </div>
  );
}

export function MainButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return <Button size="lg" className={cn("h-auto min-h-14 w-full rounded-2xl py-2 text-base", className)} {...props} />;
}

/** The same room as the main one, for the answer that is a "no". */
export function GreyButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return <MainButton type="button" variant="secondary" className={cn("mt-2 border-transparent bg-surface-muted shadow-none", className)} {...props} />;
}
