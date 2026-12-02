"use client";

import { Check } from "lucide-react";
import type { WeekDay } from "@/lib/app-progress";
import { useDict } from "@/lib/i18n";
import { cn } from "@/utils/cn";

/** Monday to Sunday at a glance: the days with a practice are filled in,
 *  today is outlined until it is done. */
export function WeekStrip({ days, className }: { days: WeekDay[]; className?: string }) {
  const d = useDict();
  return (
    <div className={cn("flex items-center justify-between text-center", className)}>
      {days.map((day, index) => (
        <div key={index} className="flex flex-col items-center gap-1.5">
          <span
            className={cn(
              "text-[11.5px] font-semibold",
              day.today ? "text-foreground" : "text-muted",
            )}
          >
            {d.appUi.weekdays[index]}
          </span>
          <span
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-full",
              day.done
                ? "bg-[#f97316] text-white"
                : day.today
                  ? "border-2 border-accent text-accent"
                  : "bg-foreground/[0.06] text-transparent",
            )}
          >
            {day.done ? (
              <Check className="h-4.5 w-4.5" strokeWidth={3} />
            ) : (
              <span className={cn("h-2 w-2 rounded-full", day.today && "bg-current")} />
            )}
          </span>
        </div>
      ))}
    </div>
  );
}
