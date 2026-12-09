"use client";

import { Briefcase, Check, GraduationCap, TrendingUp, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLocale } from "@/lib/i18n";
import { CHARACTER_COPY, CHARACTER_IDS, CHARACTER_LOOKS, type CharacterId } from "@/lib/hologram-characters";
import { hapticTap } from "@/lib/native";
import { cn } from "@/utils/cn";

const ICONS: Record<CharacterId, LucideIcon> = {
  audience: Users,
  examiner: GraduationCap,
  investor: TrendingUp,
  recruiter: Briefcase,
};

/** "Who do you want to convince?": one row per character — its colour,
 *  name and what it does — as a single choice. */
export function CharacterPicker({
  value,
  onChange,
  className,
}: {
  value: CharacterId;
  onChange: (id: CharacterId) => void;
  className?: string;
}) {
  const { locale } = useLocale();
  const copy = CHARACTER_COPY[locale];

  return (
    <div className={className}>
      <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-[0.06em] text-muted">{copy.pickTitle}</p>
      <div role="radiogroup" aria-label={copy.pickTitle} className="divide-y divide-border overflow-hidden rounded-3xl bg-surface">
        {CHARACTER_IDS.map((id) => {
          const Icon = ICONS[id];
          const active = id === value;
          const color = `hsl(${CHARACTER_LOOKS[id].hue}, 85%, 62%)`;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                void hapticTap();
                onChange(id);
              }}
              className={cn("flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left", active && "bg-accent-soft")}
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
                style={{ backgroundColor: `color-mix(in srgb, ${color} 20%, transparent)`, color }}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15.5px] font-semibold leading-tight">{copy[id].name}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-muted">{copy[id].tagline}</span>
              </span>
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                  active ? "border-accent bg-accent text-white" : "border-border",
                )}
              >
                {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
