"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";

/* The pieces of the Settings list, shared with the app's Privacy page. */

export function Section({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      {title && (
        <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-[0.06em] text-muted">{title}</h2>
      )}
      <div className="divide-y divide-border overflow-hidden rounded-3xl bg-surface">{children}</div>
    </section>
  );
}

export function RowIcon({ icon: Icon, color }: { icon: LucideIcon; color: string }) {
  return (
    <span
      className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] text-white"
      style={{ backgroundColor: color }}
    >
      <Icon className="h-[17px] w-[17px]" />
    </span>
  );
}

export const ROW = "flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-left text-[15.5px]";

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn(
        "relative h-7 w-[46px] shrink-0 cursor-pointer rounded-full transition-colors disabled:opacity-60",
        on ? "bg-[#34d399]" : "bg-foreground/20",
      )}
    >
      <span
        className={cn(
          "absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white transition-all",
          on ? "left-[21px]" : "left-[3px]",
        )}
      />
    </button>
  );
}
