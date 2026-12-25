"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useDict } from "@/lib/i18n";
import { RADAR_KEYS, type Radar, type RadarKey } from "@/lib/radar";
import { cn } from "@/utils/cn";

const CENTER = 100;
const RADIUS = 92;

/** Where a value of a point falls, in a 200 x 200 box. */
function spot(index: number, value: number): [number, number] {
  const angle = ((index * 72 - 90) * Math.PI) / 180;
  const far = (RADIUS * Math.min(100, Math.max(0, value))) / 100;
  return [CENTER + far * Math.cos(angle), CENTER + far * Math.sin(angle)];
}

const outline = (values: number[]) => values.map((value, i) => spot(i, value).map((n) => n.toFixed(1)).join(",")).join(" ");
const ring = (value: number) => outline(RADAR_KEYS.map(() => value));

/** The names go outside each corner: over the three at the top and under
 *  the two at the bottom. */
const NAME_PLACE = [
  "bottom-full left-1/2 -translate-x-1/2 pb-1.5",
  "bottom-[69%] left-[97%] -translate-x-1/2 pb-2.5",
  "top-[90.5%] left-[80%] -translate-x-1/2 pt-1.5",
  "top-[90.5%] left-[20%] -translate-x-1/2 pt-1.5",
  "bottom-[69%] left-[3%] -translate-x-1/2 pb-2.5",
];

/**
 * The five points of a way of speaking, as a pentagon that opens from its
 * centre. `estimated` (dashed when the real one is there too) comes from
 * the first questions; `real`, from a practice, and its numbers are the ones
 * shown when there are both.
 */
export function RadarChart({
  estimated,
  real,
  highest,
  lowest,
  className,
}: {
  estimated?: Radar | null;
  real?: Radar;
  /** The points whose number goes in green and in orange. */
  highest?: RadarKey;
  lowest?: RadarKey;
  /** With its width: the height follows. */
  className?: string;
}) {
  const names = useDict().challenges.radar.points;
  const still = useReducedMotion();
  const numbers = real ?? estimated;
  const shapes = [
    ...(estimated ? [{ id: "estimated", radar: estimated, dashed: !!real }] : []),
    ...(real ? [{ id: "real", radar: real, dashed: false }] : []),
  ];

  return (
    <div className={cn("relative mx-auto mb-[4em] mt-[3.6em] aspect-square text-[14px]", className)}>
      <svg viewBox="0 0 200 200" aria-hidden className="absolute inset-0 h-full w-full overflow-visible">
        {[100, 75, 50, 25].map((value) => (
          <polygon
            key={value}
            points={ring(value)}
            className={cn("stroke-foreground/12", value === 100 ? "fill-foreground/[0.025]" : "fill-none")}
            strokeWidth={value === 100 ? 1.4 : 0.9}
            strokeLinejoin="round"
          />
        ))}
        {RADAR_KEYS.map((key, i) => {
          const [x, y] = spot(i, 100);
          return <line key={key} x1={CENTER} y1={CENTER} x2={x} y2={y} className="stroke-foreground/10" strokeWidth={0.9} />;
        })}
        {shapes.map(({ id, radar, dashed }, order) => (
          <motion.g
            key={id}
            style={{ transformBox: "view-box", transformOrigin: "50% 50%" }}
            initial={still ? false : { scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={still ? { duration: 0 } : { type: "spring", stiffness: 70, damping: 12, delay: order * 0.45, opacity: { duration: 0.2, delay: order * 0.45 } }}
          >
            <polygon
              points={outline(RADAR_KEYS.map((key) => radar[key]))}
              className={dashed ? "fill-none stroke-muted" : "fill-accent/22 stroke-accent dark:fill-[#818cf8]/28 dark:stroke-[#a5b4fc]"}
              strokeWidth={dashed ? 1.6 : 2.6}
              strokeDasharray={dashed ? "4.5 4" : undefined}
              strokeLinejoin="round"
            />
            {!dashed &&
              RADAR_KEYS.map((key, i) => {
                const [cx, cy] = spot(i, radar[key]);
                return <circle key={key} cx={cx} cy={cy} r={3.8} className="fill-accent dark:fill-[#a5b4fc]" />;
              })}
          </motion.g>
        ))}
      </svg>
      <ul>
        {RADAR_KEYS.map((key, i) => (
          <li
            key={key}
            className={cn(
              "absolute whitespace-nowrap text-center font-semibold leading-tight",
              NAME_PLACE[i],
            )}
          >
            {names[key]}
            {numbers && (
              <span
                className={cn(
                  "block text-[17px] font-bold tabular-nums",
                  real ? "text-accent dark:text-[#a5b4fc]" : key === highest ? "text-success" : key === lowest ? "text-warning" : "text-muted",
                )}
              >
                {Math.round(numbers[key])}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
