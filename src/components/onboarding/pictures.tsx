import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Smile } from "lucide-react";
import { EloqMark } from "@/components/ui/eloq-mark";
import { useDict } from "@/lib/i18n";
import { cn } from "@/utils/cn";

/* What can be got with a good voice, in 64 x 64. */

const Pay = (
  <>
    <rect x={3} y={14} width={52} height={32} rx={6} fill="#10b981" />
    <rect x={8} y={19} width={42} height={22} rx={3} fill="none" stroke="#6ee7b7" strokeWidth={2.500} />
    <circle cx={29} cy={30} r={7} fill="#d1fae5" />
    <circle cx={47} cy={44} r={14} fill="#f59e0b" />
    <circle cx={47} cy={44} r={10} fill="#fbbf24" />
    <path d="M47 50V39M42.500 43l4.500-4.500 4.500 4.500" fill="none" stroke="#92400e" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
  </>
);

const Mic = (
  <>
    <path d="M14 27v3a18 18 0 0 0 36 0v-3M32 48v9M21 59h22" fill="none" stroke="#a1a1aa" strokeWidth={4.500} strokeLinecap="round" />
    <rect x={21} y={3} width={22} height={38} rx={11} fill="#6366f1" />
    <path d="M27 13h10M27 20h10M27 27h10" stroke="#c7d2fe" strokeWidth={3} strokeLinecap="round" />
  </>
);

const Heart = (
  <>
    <path d="M32 58C15 45.500 5 35.500 5 24 5 14.800 11.800 8 20.200 8c5 0 9.300 2.500 11.800 6.700C34.500 10.500 38.800 8 43.800 8 52.200 8 59 14.800 59 24c0 11.500-10 21.500-27 34Z" fill="#f43f5e" />
    <path d="M13 24c0-4.800 3-8.200 7.200-8.200" fill="none" stroke="#fecdd3" strokeWidth={4} strokeLinecap="round" />
  </>
);

export const GAINS: ReactNode[] = [Pay, Mic, Heart];

/** The crack, from top to bottom, and each side of it. */
const HALVES = [
  { side: "polygon(0 0, 54% 0, 43% 26%, 58% 48%, 42% 74%, 52% 100%, 0 100%)", x: -4, rotate: -9 },
  { side: "polygon(100% 0, 54% 0, 43% 26%, 58% 48%, 42% 74%, 52% 100%, 100% 100%)", x: 4, rotate: 9 },
];

/** A picture that breaks in two and goes out. It is whole until then: with
 *  the two halves together, the crack shows. */
export function Breakable({ picture, broken }: { picture: ReactNode; broken: boolean }) {
  return (
    <span aria-hidden className="relative block h-[68px] w-[68px] shrink-0">
      {broken ? (
        HALVES.map(({ side, x, rotate }) => (
          <motion.svg
            key={rotate}
            viewBox="0 0 64 64"
            className="absolute inset-0 h-full w-full"
            style={{ clipPath: side, transformOrigin: "50% 100%" }}
            initial={{ x: 0, rotate: 0, opacity: 1, filter: "grayscale(0)" }}
            animate={{ x, rotate, opacity: 0.5, filter: "grayscale(1)" }}
            transition={{ duration: 0.9, ease: [0.45, 0, 0.2, 1] }}
          >
            {picture}
          </motion.svg>
        ))
      ) : (
        <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full">
          {picture}
        </svg>
      )}
    </span>
  );
}

/** A picture on its tile: it comes in as it was left, in two and grey, joins
 *  up, gets its colour back and is ticked. */
function MendedTile({ picture, delay, size, className, tick }: { picture: ReactNode; delay: number; size: number; className: string; tick: string }) {
  const still = useReducedMotion() ?? false;
  const [whole, setWhole] = useState(still);
  return (
    <div className={cn("absolute", className)} style={{ width: size, height: size }}>
      <motion.div
        className="flex h-full w-full items-center justify-center rounded-[30%] bg-white shadow-[0_14px_34px_-8px_rgba(67,56,202,0.32),0_2px_6px_rgba(67,56,202,0.08)]"
        initial={still ? false : { scale: 0.9 }}
        animate={{ scale: whole ? 1 : 0.9 }}
        transition={{ type: "spring", stiffness: 260, damping: 14 }}
      >
        <span className="relative block h-[62%] w-[62%]">
          {whole ? (
            <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full">
              {picture}
            </svg>
          ) : (
            HALVES.map(({ side, x, rotate }) => (
              <motion.svg
                key={rotate}
                viewBox="0 0 64 64"
                className="absolute inset-0 h-full w-full"
                style={{ clipPath: side, transformOrigin: "50% 100%" }}
                initial={{ x, rotate, opacity: 0.5, filter: "grayscale(1)" }}
                animate={{ x: 0, rotate: 0, opacity: 1, filter: "grayscale(0)" }}
                transition={{ duration: 0.3, delay, ease: "easeInOut" }}
                onAnimationComplete={() => setWhole(true)}
              >
                {picture}
              </motion.svg>
            ))
          )}
        </span>
      </motion.div>
      <motion.span
        className={cn("absolute -top-1.5 flex h-8 w-8 items-center justify-center rounded-full border-[3px] border-white bg-[#16a34a] text-white", tick)}
        initial={still ? false : { scale: 0 }}
        animate={{ scale: whole ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 15, delay: 0.08 }}
      >
        <Check className="h-4 w-4" strokeWidth={3.6} />
      </motion.span>
    </div>
  );
}

/** Left, top, size and colour. */
const DOTS = [
  [18, 40, 9, "#a5b4fc"],
  [292, 30, 11, "#fcd34d"],
  [6, 168, 7, "#f9a8d4"],
  [316, 176, 8, "#6ee7b7"],
  [64, 6, 6, "#fda4af"],
  [250, 2, 6, "#a5b4fc"],
] as const;

/** The round light behind the big pictures. */
function Stage({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden className="relative mx-auto h-[270px] w-[330px] shrink-0">
      <div className="absolute left-[30px] top-0 h-[270px] w-[270px] rounded-full bg-[linear-gradient(135deg,#c7c3fb,#e6eaff_48%,#fbe2ff)] dark:bg-[linear-gradient(135deg,#4f46e5,#312e81_50%,#6d28d9)]" />
      {DOTS.map(([left, top, size, color]) => (
        <span key={left} className="absolute rounded-full" style={{ left, top, width: size, height: size, background: color }} />
      ))}
      {children}
    </div>
  );
}

export function MendedPictures() {
  const [first, second, third] = GAINS;
  return (
    <Stage>
      <MendedTile picture={first} delay={0.2} size={106} className="left-[14px] top-[112px] -rotate-[9deg]" tick="-left-1.5" />
      <MendedTile picture={third} delay={0.7} size={106} className="right-[14px] top-[112px] rotate-[9deg]" tick="-right-1.5" />
      <MendedTile picture={second} delay={0.45} size={132} className="left-[99px] top-[38px]" tick="-right-1.5" />
    </Stage>
  );
}

const TILE = "absolute flex items-center justify-center shadow-[0_14px_34px_-8px_rgba(67,56,202,0.32),0_2px_6px_rgba(67,56,202,0.08)]";

/** They (their initial, or a smile) and Eloq come from each side, and a heart
 *  comes out where they meet. */
export function TogetherPicture({ name }: { name: string }) {
  const still = useReducedMotion() ?? false;
  const meet = { type: "spring", stiffness: 210, damping: 16, delay: 0.1 } as const;
  return (
    <Stage>
      <motion.div
        className={cn(TILE, "left-[16px] top-[44px] h-[152px] w-[152px] rounded-[46px] bg-[linear-gradient(145deg,#fb8b9b,#f43f5e)] text-white")}
        initial={still ? false : { opacity: 0, x: -60, rotate: -20 }}
        animate={{ opacity: 1, x: 0, rotate: -8 }}
        transition={meet}
      >
        {name ? <span className="text-[84px] font-bold leading-none tracking-tight">{[...name][0].toUpperCase()}</span> : <Smile className="h-20 w-20" strokeWidth={2} />}
      </motion.div>
      <motion.div
        className={cn(TILE, "right-[16px] top-[44px] h-[152px] w-[152px] rounded-[46px] bg-white")}
        initial={still ? false : { opacity: 0, x: 60, rotate: 20 }}
        animate={{ opacity: 1, x: 0, rotate: 8 }}
        transition={meet}
      >
        <EloqMark size={106} />
      </motion.div>
      <motion.div
        className={cn(TILE, "left-[129px] top-[166px] h-[72px] w-[72px] rounded-full bg-white")}
        initial={still ? false : { scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 12, delay: 0.55 }}
      >
        <svg viewBox="0 0 64 64" className="h-10 w-10">
          <path d="M32 58C15 45.500 5 35.500 5 24 5 14.800 11.800 8 20.200 8c5 0 9.300 2.500 11.800 6.700C34.500 10.500 38.800 8 43.800 8 52.200 8 59 14.800 59 24c0 11.500-10 21.500-27 34Z" fill="#f43f5e" />
        </svg>
      </motion.div>
    </Stage>
  );
}

/** A percentage in a ring that fills up to it. The number sets the size of
 *  the ring: with a big text it grows, and never touches the line. */
export function Dial({ percent, scarce = false, delay }: { percent: number; scarce?: boolean; delay: number }) {
  const still = useReducedMotion();
  return (
    <span className="relative flex aspect-square min-w-[clamp(4.75rem,10.4dvh,5.5rem)] shrink-0 items-center justify-center p-4">
      <svg aria-hidden viewBox="0 0 88 88" className="absolute inset-0 h-full w-full -rotate-90 fill-none" strokeWidth={9}>
        <circle cx={44} cy={44} r={38} className="stroke-accent-soft" />
        <motion.circle
          cx={44}
          cy={44}
          r={38}
          strokeLinecap="round"
          className={scarce ? "stroke-[#f97316]" : "stroke-accent"}
          initial={still ? false : { pathLength: 0 }}
          animate={{ pathLength: percent / 100 }}
          transition={{ duration: 0.9, delay, ease: "easeOut" }}
        />
      </svg>
      <span className="relative whitespace-nowrap text-[23px] font-bold leading-none tabular-nums tracking-tight">
        {percent}
        <span className="text-[14px]">&nbsp;%</span>
      </span>
    </span>
  );
}

/** What each language fills the gaps with. */
function Um() {
  const { um } = useDict().onboarding.habits;
  return (
    <text x={32} y={34.5} textAnchor="middle" fontSize={um.length > 3 ? 18 : 22} fontWeight={800} fill="#fff" fontFamily="inherit">
      {um}
    </text>
  );
}

/** What each of the quick questions, 12 to 18, turns into: calm, confidence,
 *  courage, ease, respect and fluency. In 64 x 64. */
const TOPICS = {
  // Speaking at ease, at the lectern.
  fear: (
    <>
      <path d="M13 42c0-9 8-13 19-13s19 4 19 13Z" fill="#a5b4fc" />
      <circle cx={32} cy={17.5} r={13.5} fill="#fbbf24" />
      <circle cx={27} cy={16} r={2} fill="#78350f" />
      <circle cx={37} cy={16} r={2} fill="#78350f" />
      <path d="M25.5 21.5c3 4.5 10 4.5 13 0" fill="none" stroke="#78350f" strokeWidth={2.8} strokeLinecap="round" />
      <path d="M12 43h40l-4.5 17a2.5 2.5 0 0 1-2.4 1.9H18.9a2.5 2.5 0 0 1-2.4-1.9Z" fill="#4338ca" />
      <rect x={6} y={38.5} width={52} height={7.5} rx={3.75} fill="#6366f1" />
    </>
  ),
  // An eye that shines.
  gaze: (
    <>
      <path d="M2 35C10 21.5 20 15 32 15s22 6.5 30 20c-8 13.5-18 20-30 20S10 48.5 2 35Z" fill="#c7d2fe" />
      <circle cx={32} cy={35} r={14.5} fill="#4f46e5" />
      <circle cx={32} cy={35} r={6.8} fill="#1e1b4b" />
      <circle cx={37.3} cy={29.7} r={3.9} fill="#fff" />
      <path d="M52 3l2.2 5.3 5.3 2.2-5.3 2.2L52 18l-2.2-5.3-5.3-2.2 5.3-2.2Z" fill="#f59e0b" />
    </>
  ),
  // Said out loud, from the heart.
  express: (
    <>
      <path d="M13 5h38a9 9 0 0 1 9 9v25a9 9 0 0 1-9 9H33L19 60V48h-6a9 9 0 0 1-9-9V14a9 9 0 0 1 9-9Z" fill="#8b5cf6" />
      <path d="M32 40.5c-9.5-6.8-14.5-12-14.5-18.3 0-4.7 3.5-8.2 7.9-8.2 2.7 0 5.1 1.4 6.6 3.6 1.5-2.2 3.9-3.6 6.6-3.6 4.4 0 7.9 3.5 7.9 8.2 0 6.3-5 11.5-14.5 18.3Z" fill="#fff" />
    </>
  ),
  // Words that fly.
  vocabulary: (
    <>
      <path d="M61 5 3 27.5l17.5 8Z" fill="#38bdf8" />
      <path d="M61 5 20.5 35.5 23 57l10-14.5Z" fill="#0369a1" />
      <path d="M61 5 29.5 40 49 53.5Z" fill="#0ea5e9" />
      <path d="M4 47c4 0 7-1.5 9-4.5M7 60c4-.5 7-2 9-5" fill="none" stroke="#bae6fd" strokeWidth={3.4} strokeLinecap="round" />
    </>
  ),
  // What is earned.
  interrupted: (
    <>
      <path d="M15 2h13l9 20-10 6Z" fill="#fb7185" />
      <path d="M49 2H36l-9 20 10 6Z" fill="#e11d48" />
      <circle cx={32} cy={41.5} r={20.5} fill="#f59e0b" />
      <circle cx={32} cy={41.5} r={15} fill="#fbbf24" />
      <path d="M32.0 31.9L34.5 38.1L41.1 38.5L36.0 42.8L37.6 49.3L32.0 45.7L26.4 49.3L28.0 42.8L22.9 38.5L29.5 38.1Z" fill="#fff" stroke="#fff" strokeWidth={2} strokeLinejoin="round" />
    </>
  ),
  // No more «eh…».
  fillerWords: (
    <>
      <path d="M13 5h38a9 9 0 0 1 9 9v25a9 9 0 0 1-9 9H33L19 60V48h-6a9 9 0 0 1-9-9V14a9 9 0 0 1 9-9Z" fill="#fbbf24" />
      <Um />
      <path d="M10 41 54 12" stroke="#fff" strokeWidth={7.5} strokeLinecap="round" />
      <path d="M10 41 54 12" stroke="#ef4444" strokeWidth={4.2} strokeLinecap="round" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type Topic = keyof typeof TOPICS;

/** The six things they have just told, that light up one by one. */
export function TopicsPicture({ labels }: { labels: Record<Topic, string> }) {
  const still = useReducedMotion();
  return (
    <div className="relative mx-auto w-full max-w-[21rem]">
      <div
        aria-hidden
        className="absolute left-1/2 top-1/2 h-[17rem] w-[17rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[linear-gradient(135deg,#c7c3fb,#e6eaff_48%,#fbe2ff)] dark:bg-[linear-gradient(135deg,#4f46e5,#312e81_50%,#6d28d9)]"
      />
      <span aria-hidden className="absolute left-[2%] top-[-5%] h-3 w-3 rounded-full bg-[#f59e0b]" />
      <span aria-hidden className="absolute right-[24%] top-[-11%] h-4 w-4 rounded-full bg-[#fb7185]" />
      <span aria-hidden className="absolute bottom-[-6%] right-[8%] h-2.5 w-2.5 rounded-full bg-[#10b981]" />
      {/* Each column is as wide as its longest name: with a big text they
          don't run into each other. */}
      <ul className="relative grid grid-cols-[auto_auto_auto] justify-between gap-x-2 gap-y-4 px-2">
        {(Object.keys(TOPICS) as Topic[]).map((id, i) => (
          <li key={id} className="flex flex-col items-center">
            <motion.span
              aria-hidden
              className="relative flex h-[clamp(4.25rem,10.4dvh,5.5rem)] w-[clamp(4.25rem,10.4dvh,5.5rem)] items-center justify-center rounded-[26%] bg-white shadow-[0_14px_34px_-8px_rgba(67,56,202,0.32),0_2px_6px_rgba(67,56,202,0.08)]"
              initial={still ? false : { filter: "grayscale(1)", opacity: 0.55, scale: 0.92 }}
              animate={{ filter: "grayscale(0)", opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: 0.5 + i * 0.22 }}
            >
              <svg viewBox="0 0 64 64" className="h-[62%] w-[62%]">
                {TOPICS[id]}
              </svg>
              <motion.span
                className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#10b981] text-white ring-[3px] ring-white"
                initial={still ? false : { scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 18, delay: 0.62 + i * 0.22 }}
              >
                <Check className="h-3.5 w-3.5" strokeWidth={3.6} />
              </motion.span>
            </motion.span>
            <span className="mt-2 max-w-[5.5rem] text-balance text-center text-[13px] font-semibold leading-tight text-[#3f3a78] dark:text-white">{labels[id]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
