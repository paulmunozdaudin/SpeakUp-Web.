"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useDict } from "@/lib/i18n";
import { RADAR_KEYS, type Radar } from "@/lib/radar";
import { cn } from "@/utils/cn";

/** From what costs the most to what already goes well: the colour of the
 *  drawing and, darker, the one of its number. */
const TONES: [upTo: number, fill: string, ink: string][] = [
  [40, "#f97316", "text-[#ea580c] dark:text-[#fb923c]"],
  [52, "#eab308", "text-[#a16207] dark:text-[#facc15]"],
  [64, "#84cc16", "text-[#4d7c0f] dark:text-[#a3e635]"],
  [100, "#22c55e", "text-[#15803d] dark:text-[#4ade80]"],
];
const toneOf = (value: number) => TONES.find(([upTo]) => value <= upTo) ?? TONES[3];

/** Where a value of a point falls, in a 200 x 200 box. */
function spot(index: number, value: number): [number, number] {
  const angle = ((index * 72 - 90) * Math.PI) / 180;
  return [100 + 0.94 * value * Math.cos(angle), 100 + 0.94 * value * Math.sin(angle)];
}
const outline = (values: number[]) => values.map((value, i) => spot(i, value).map((n) => n.toFixed(1)).join(",")).join(" ");

/** The names go outside each corner: over the three at the top and under
 *  the two at the bottom. */
const NAME_PLACE = [
  "bottom-full left-1/2 -translate-x-1/2 pb-1.5",
  "bottom-[69%] left-[101%] -translate-x-1/2 pb-2",
  "top-[91%] left-[82%] -translate-x-1/2 pt-2",
  "top-[91%] left-[18%] -translate-x-1/2 pt-2",
  "bottom-[69%] left-[-1%] -translate-x-1/2 pb-2",
];

/** The estimated starting point: a pentagon that opens from its centre, each
 *  corner with its colour. */
export function StartRadar({ radar }: { radar: Radar }) {
  const names = useDict().challenges.radar.points;
  const still = useReducedMotion();
  const id = useId();
  const values = RADAR_KEYS.map((key) => radar[key]);
  return (
    <div className="relative mx-auto mb-[3.7rem] mt-[3.1rem] aspect-square w-[clamp(8.5rem,25dvh,14.5rem)]">
      <svg viewBox="0 0 200 200" aria-hidden className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <clipPath id={`${id}-shape`}>
            <polygon points={outline(values)} />
          </clipPath>
          {values.map((value, i) => (
            <radialGradient key={i} id={`${id}-${i}`}>
              <stop offset="0" stopColor={toneOf(value)[1]} stopOpacity={0.75} />
              <stop offset="1" stopColor={toneOf(value)[1]} stopOpacity={0} />
            </radialGradient>
          ))}
        </defs>
        {[100, 75, 50, 25].map((value) => (
          <polygon
            key={value}
            points={outline(RADAR_KEYS.map(() => value))}
            className="fill-none stroke-foreground/12"
            strokeWidth={value === 100 ? 1.4 : 0.9}
            strokeLinejoin="round"
          />
        ))}
        {RADAR_KEYS.map((key, i) => {
          const [x, y] = spot(i, 100);
          return <line key={key} x1={100} y1={100} x2={x} y2={y} className="stroke-foreground/10" strokeWidth={0.9} />;
        })}
        <motion.g
          style={{ transformBox: "view-box", transformOrigin: "50% 50%" }}
          initial={still ? false : { scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 70, damping: 12, opacity: { duration: 0.2 } }}
        >
          <g clipPath={`url(#${id}-shape)`}>
            <rect width={200} height={200} fill="#fde68a" opacity={0.45} />
            {values.map((value, i) => {
              const [cx, cy] = spot(i, value);
              return <circle key={i} cx={cx} cy={cy} r={52} fill={`url(#${id}-${i})`} />;
            })}
          </g>
          {values.map((value, i) => {
            const after = values[(i + 1) % 5];
            const [x1, y1] = spot(i, value);
            const [x2, y2] = spot((i + 1) % 5, after);
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={toneOf(Math.min(value, after))[1]} strokeWidth={2.4} strokeLinecap="round" />;
          })}
          {values.map((value, i) => {
            const [cx, cy] = spot(i, value);
            return <circle key={i} cx={cx} cy={cy} r={4} fill={toneOf(value)[1]} />;
          })}
        </motion.g>
      </svg>
      <ul>
        {RADAR_KEYS.map((key, i) => (
          <li key={key} className={cn("absolute whitespace-nowrap text-center text-[16px] font-semibold leading-tight", NAME_PLACE[i])}>
            {names[key]}
            <span className={cn("block text-[19px] font-bold tabular-nums", toneOf(radar[key])[2])}>{Math.round(radar[key])}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
