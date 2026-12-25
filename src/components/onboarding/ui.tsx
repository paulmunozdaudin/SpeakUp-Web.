"use client";

import { Children, useEffect, useRef, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EloqMark } from "@/components/ui/eloq-mark";
import { cn } from "@/utils/cn";

/** The purple of the big moment, all over the screen. */
export const PURPLE = "bg-[radial-gradient(circle_at_50%_40%,#6d66f3,#4f46e5_48%,#4036c4)]";

type Icon = LucideIcon | ((props: { className?: string }) => ReactNode);

/** A text with "{name}" in it, for whoever would rather not say it too. */
export function withName(text: string, name: string): string {
  if (name) return text.replace("{name}", name);
  const rest = text.replace(/^\{name\}, |,? \{name\}/, "");
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** The title of a screen, always at the same height and of the same size. */
export function Title({ title, subtitle }: { title: ReactNode; subtitle?: ReactNode }) {
  // A new screen is read out from its title.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="text-balance text-[30px] font-bold leading-[1.18] tracking-tight outline-none!">
        {title}
      </h1>
      {subtitle && <p className="mt-2 text-pretty text-[16px] leading-snug text-muted">{subtitle}</p>}
    </>
  );
}

/** It has its place from the start and is seen once it is its turn. */
export function Shown({ when, rise = 0, delay = 0, className, children }: { when: boolean; rise?: number; delay?: number; className?: string; children: ReactNode }) {
  const still = useReducedMotion();
  return (
    <motion.span
      className={cn("block", className)}
      initial={still ? false : { opacity: 0, y: rise }}
      animate={{ opacity: when ? 1 : 0, y: when ? 0 : rise }}
      transition={when ? { duration: 0.8, delay, ease: "easeInOut" } : { duration: 0 }}
    >
      {children}
    </motion.span>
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
  top = false,
  own = false,
  fixed = false,
  children,
}: {
  title?: string;
  subtitle?: string;
  /** Instead of the title and the subtitle. */
  header?: ReactNode;
  footer?: ReactNode;
  /** False where the background changes behind it. */
  fades?: boolean;
  /** The content right under the title, not in the middle: the keyboard
   *  takes the lower half. */
  top?: boolean;
  /** Asks for the height of what is in it before what goes below gives any
   *  up (the circle of the pact). */
  own?: boolean;
  /** It never scrolls: what is in it has all the room and places itself. */
  fixed?: boolean;
  children?: ReactNode;
}) {
  return (
    <>
      <div className={cn("-mx-5 min-h-0 px-5 pt-5", fixed ? "overflow-hidden" : "overflow-y-auto pb-4", own ? "flex-[1_1_auto]" : "flex-1")}>
        <div className="flex min-h-full flex-col">
          {header ?? (title && <Title title={title} subtitle={subtitle} />)}
          <div className={cn("flex flex-col", fixed ? "relative flex-1" : "py-5", !top && !fixed && "my-auto")}>{children}</div>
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

/** What Eloq answers has to be seen: when it is left just under the button, the
 *  screen moves up to it, but never so far that what was tapped goes away. */
function useInView(text: string) {
  const still = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scroller = box.current?.closest(".overflow-y-auto");
    if (!text || !box.current || !scroller) return;
    const under = box.current.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom;
    if (under > 0 && under < 160) box.current.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
  }, [text, still]);
  return box;
}

/** What Eloq answers, said by the logo, right under the answers. `follows` is
 *  false where nothing has been tapped: the screen doesn't move to it. */
export function LogoReply({ follows = true, children }: { follows?: boolean; children: string }) {
  const still = useReducedMotion();
  const box = useInView(follows ? children : "");
  return (
    <div ref={box} aria-live="polite" className="scroll-mb-4">
      {children && (
        <motion.div
          key={children}
          className="mt-5 flex items-start gap-3"
          initial={still ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
        >
          <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-border bg-surface">
            <EloqMark size={32} />
          </span>
          <p className="min-w-0 flex-1 text-pretty rounded-2xl rounded-tl-md bg-accent-soft px-4 py-3 text-[15px] font-medium leading-snug text-accent dark:text-[#c7d2fe]">
            {children}
          </p>
        </motion.div>
      )}
    </div>
  );
}

/** Cards, or whatever is inside, that come in one by one: all of them are in
 *  their place within a second. */
export function OneByOne({ className, children }: { className?: string; children: ReactNode }) {
  const still = useReducedMotion();
  const items = Children.toArray(children);
  const gap = Math.min(0.1, 0.65 / items.length);
  return (
    <div className={cn("space-y-2.5", className)}>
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

const ROW = "flex min-h-16 w-full items-center gap-3.5 rounded-2xl border bg-surface px-3.5 py-2.5 text-left";

export function rowClass(selected: boolean): string {
  return cn(ROW, selected ? "border-accent ring-1 ring-inset ring-accent" : "border-border");
}

/** The picture of a row, in a circle. */
export function Badge({ icon: Icon, children, big = false }: { icon?: Icon; children?: ReactNode; big?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-accent-soft text-[17px] font-bold text-accent dark:text-[#a5b4fc]",
        big ? "h-11 w-11" : "h-10 w-10",
      )}
    >
      {Icon ? <Icon className="h-5 w-5" /> : children}
    </span>
  );
}

/** The round mark at the end of an answer (square when several can be). */
export function Mark({ selected, several = false }: { selected: boolean; several?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-6 w-6 shrink-0 items-center justify-center border-[1.5px]",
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
      {line && <span className="block text-pretty text-[14px] leading-snug text-muted">{line}</span>}
    </span>
  );
}

/** A tappable answer. */
export function Option({
  icon,
  label,
  line,
  selected,
  several,
  raised,
  onSelect,
}: {
  icon?: Icon;
  label: ReactNode;
  line?: string;
  selected: boolean;
  several?: boolean;
  /** A white card with a soft shadow, for the ones that go without icon. */
  raised?: "tall" | "low";
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(rowClass(selected), "cursor-pointer", raised && "px-4 shadow-[0_2px_8px_rgba(17,17,19,0.05)]", raised === "tall" && "min-h-15", raised === "low" && "min-h-13 py-2")}
    >
      {icon && <Badge icon={icon} />}
      <Texts label={label} line={line} />
      <Mark selected={selected} several={several} />
    </button>
  );
}

/** A card that tells something: the picture on the left, two lines. */
export function Card({ icon, label, line }: { icon: Icon; label: string; line?: string }) {
  return (
    <div className="flex min-h-[76px] items-center gap-3.5 rounded-2xl bg-accent-soft/60 px-4 py-3.5 dark:bg-white/[0.05]">
      <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-accent dark:text-[#a5b4fc]">
        {(() => {
          const Icon = icon;
          return <Icon className="h-5.5 w-5.5" />;
        })()}
      </span>
      <Texts label={label} line={line} />
    </div>
  );
}

export function MainButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      size="lg"
      className={cn(
        "h-auto min-h-[58px] w-full rounded-full py-2 text-[17px] font-semibold disabled:bg-[#c4c4cc] disabled:opacity-100 disabled:shadow-none dark:disabled:bg-white/15 dark:disabled:text-white/45",
        className,
      )}
      {...props}
    />
  );
}

/** Only text, for the answer that is a "no". */
export function GreyButton({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn("mt-1 flex min-h-12 w-full cursor-pointer items-center justify-center rounded-full text-[17px] font-medium", className)}
      {...props}
    />
  );
}
