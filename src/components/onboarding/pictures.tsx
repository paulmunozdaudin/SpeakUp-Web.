import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

/* What can be got with a good voice, in 64 x 64. */

const Briefcase = (
  <>
    <path d="M23 18v-5a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v5" fill="none" stroke="#92400e" strokeWidth={4} />
    <rect x={6} y={17} width={52} height={38} rx={7} fill="#f59e0b" />
    <path d="M6 24a7 7 0 0 1 7-7h38a7 7 0 0 1 7 7v7c-8 5-17 7-26 7S14 36 6 31Z" fill="#d97706" />
    <rect x={27} y={33} width={10} height={9} rx={2.5} fill="#fef3c7" />
  </>
);

const Bulb = (
  <>
    <g stroke="#fbbf24" strokeWidth={3.5} strokeLinecap="round">
      <path d="M32 3v4M9.5 12.5l3 3M54.5 12.5l-3 3M3 33h4M57 33h4" />
    </g>
    <path d="M32 11a19 19 0 0 0-11 34.5c2 1.5 3 3.5 3 5.5h16c0-2 1-4 3-5.5A19 19 0 0 0 32 11Z" fill="#fde047" />
    <path d="M26 33l6 5 6-5M32 38v12" fill="none" stroke="#ca8a04" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M25 53h14M27.5 58.5h9" stroke="#71717a" strokeWidth={4} strokeLinecap="round" />
  </>
);

const Bubbles = (
  <>
    <path d="M12 8h26a8 8 0 0 1 8 8v12a8 8 0 0 1-8 8H21l-9 8v-8a8 8 0 0 1-8-8V16a8 8 0 0 1 8-8Z" fill="#6366f1" />
    <path d="M30 26h22a8 8 0 0 1 8 8v11a8 8 0 0 1-8 8v8l-9-8H30a8 8 0 0 1-8-8V34a8 8 0 0 1 8-8Z" fill="#10b981" />
    <g fill="#fff">
      <circle cx={33} cy={39.5} r={2.6} />
      <circle cx={41} cy={39.5} r={2.6} />
      <circle cx={49} cy={39.5} r={2.6} />
    </g>
  </>
);

export const GAINS: ReactNode[] = [Briefcase, Bulb, Bubbles];

/** The crack, from top to bottom, and each side of it. */
const HALVES = [
  { side: "polygon(0 0, 54% 0, 43% 26%, 58% 48%, 42% 74%, 52% 100%, 0 100%)", x: -4, rotate: -9 },
  { side: "polygon(100% 0, 54% 0, 43% 26%, 58% 48%, 42% 74%, 52% 100%, 100% 100%)", x: 4, rotate: 9 },
];

/** A picture that breaks in two and goes out. */
export function Breakable({ picture, broken }: { picture: ReactNode; broken: boolean }) {
  return (
    <span aria-hidden className={cn("relative block h-[68px] w-[68px]", broken && "grayscale")}>
      {HALVES.map(({ side, x, rotate }) => (
        <motion.svg
          key={rotate}
          viewBox="0 0 64 64"
          className="absolute inset-0 h-full w-full"
          style={{ clipPath: side, transformOrigin: "50% 100%" }}
          initial={false}
          animate={broken ? { x, rotate, opacity: 0.5 } : { x: 0, rotate: 0, opacity: 1 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        >
          {picture}
        </motion.svg>
      ))}
    </span>
  );
}
