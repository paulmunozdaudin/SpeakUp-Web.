import { cn } from "@/utils/cn";

/** The small heading over a section, with an optional note on the right. */
export function SectionTitle({
  children,
  aside,
  className,
}: {
  children: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3", className)}>
      <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">{children}</h2>
      {aside && <span className="shrink-0 text-[13px] text-muted">{aside}</span>}
    </div>
  );
}

/** A few figures side by side, told apart by hairlines rather than boxes. */
export function Figures({
  items,
  className,
}: {
  items: { label: string; value: React.ReactNode; color?: string }[];
  className?: string;
}) {
  return (
    <div className={cn("flex divide-x divide-border", className)}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0 flex-1 px-3 text-center first:pl-0 last:pr-0">
          <p className="flex items-center justify-center gap-1 text-[26px] font-bold leading-none tabular-nums" style={{ color: item.color }}>
            {item.value}
          </p>
          <p className="mt-1.5 text-[12.5px] leading-tight text-muted">{item.label}</p>
        </div>
      ))}
    </div>
  );
}

/** Skills as labelled bars. */
export function SkillBars({
  items,
  className,
}: {
  items: { label: string; score: number; color: string }[];
  className?: string;
}) {
  return (
    <div className={cn("space-y-3", className)}>
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-3 text-[14px]">
          <span className="w-[136px] shrink-0 truncate">{item.label}</span>
          <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10">
            <span
              className="block h-full rounded-full"
              style={{ width: `${Math.max(3, Math.round(item.score))}%`, backgroundColor: item.color }}
            />
          </span>
          <b className="w-7 shrink-0 text-right font-semibold tabular-nums">{Math.round(item.score)}</b>
        </div>
      ))}
    </div>
  );
}
