"use client";

import { motion } from "framer-motion";

/** Small drawings of what is trained, each one doing it once. All in a
 *  52 x 52 box. */
interface Props {
  on: boolean;
}

const spring = { type: "spring", stiffness: 210, damping: 17 } as const;

/** Between two waves, the filler leaves and a silence stays. */
function Pauses({ on }: Props) {
  return (
    <>
      {[
        [5, 12],
        [11, 24],
        [17, 16],
        [35, 16],
        [41, 26],
        [47, 10],
      ].map(([x, h]) => (
        <rect key={x} x={x - 1.75} y={26 - h / 2} width={3.5} height={h} rx={1.75} fill="currentColor" />
      ))}
      <motion.g initial={false} animate={on ? { opacity: 0, y: -13, scale: 0.7 } : { opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5, delay: 0.45 }}>
        <rect x={20.5} y={20} width={11} height={12} rx={4} fill="currentColor" opacity={0.45} />
      </motion.g>
      <motion.path
        d="M22.5 26h7"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray="0.1 6.4"
        initial={false}
        animate={{ opacity: on ? 0.55 : 0 }}
        transition={{ duration: 0.4, delay: 0.85 }}
      />
    </>
  );
}

/** Three loose pieces fall into line. */
function Order({ on }: Props) {
  return [
    { y: 9, w: 36, from: { x: 9, y: 19, rotate: 16 } },
    { y: 22, w: 28, from: { x: 12, y: -14, rotate: -20 } },
    { y: 35, w: 20, from: { x: 3, y: -8, rotate: 28 } },
  ].map(({ y, w, from }, i) => (
    <motion.g key={y} initial={false} animate={on ? { x: 0, y: 0, rotate: 0 } : from} transition={{ ...spring, delay: 0.3 + i * 0.12 }}>
      <circle cx={8} cy={y + 4} r={3.6} fill="currentColor" />
      <rect x={15} y={y} width={w - 4} height={8} rx={4} fill="currentColor" opacity={0.85 - i * 0.2} />
    </motion.g>
  ));
}

/** A metronome that finds its beat. */
function Pace({ on }: Props) {
  return (
    <>
      <path d="M18.5 7h15l8 38h-31z" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinejoin="round" />
      <path d="M12.6 35h26.8" stroke="currentColor" strokeWidth={3.2} />
      <motion.g
        style={{ transformBox: "view-box", transformOrigin: "26px 35px" }}
        initial={false}
        animate={on ? { rotate: [-34, 30, -24, 20, 16] } : { rotate: -34 }}
        transition={{ duration: 1.9, delay: 0.2, ease: "easeInOut" }}
      >
        <path d="M26 35V11" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" />
        <circle cx={26} cy={19} r={4.2} fill="currentColor" />
      </motion.g>
    </>
  );
}

/** Eyes down, and then up at you. */
function Gaze({ on }: Props) {
  return (
    <>
      <path d="M4 26C11 14.5 18.5 10 26 10s15 4.5 22 16c-7 11.5-14.5 16-22 16S11 37.5 4 26z" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinejoin="round" />
      <motion.g initial={false} animate={on ? { x: 0, y: 0 } : { x: -8, y: 6 }} transition={{ ...spring, delay: 0.5 }}>
        <circle cx={26} cy={26} r={8} fill="currentColor" />
        <circle cx={29} cy={23} r={2.4} className="fill-accent-soft" />
      </motion.g>
    </>
  );
}

export const LEARN_PICTURES = [Pauses, Order, Pace, Gaze];
