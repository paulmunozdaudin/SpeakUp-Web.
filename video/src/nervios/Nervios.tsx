import React from "react";
import { AbsoluteFill, Audio, Easing, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/fonts";

/**
 * "Nervios": one character on a stage. He gets nervous speaking in public,
 * then the worst happens (a puddle), then the point — nerves go away by
 * practising — and Eloq. Every line is on screen as a caption and read by
 * the narration, which comes cut into phrases (scripts/cut-nervios-voice.py)
 * so each one sits on its scene. Sounds: scripts/make-nervios-audio.py (its
 * cue times mirror T below).
 */
export interface NerviosProps {
  music: boolean;
  /** The narration. Off = captions, music and sounds only. */
  voice: boolean;
  [key: string]: unknown;
}

export const NERVIOS_FPS = 30;
/** When each beat of the story starts, in seconds. */
export const T = {
  nervous: 2.85, // "…y te has puesto muy nervioso?"
  hands: 5.2, // "Te sudan las manos."
  voice: 6.95, // "Te tiembla la voz."
  blank: 9.1, // "Te quedas en blanco."
  then: 10.8, // "Y entonces…" — the music stops
  puddle: 12.0, // it happens
  this: 13.5, // "…pasa ESTO."
  okay: 16.8, // "Vale, igual a ti no te ha pasado exactamente esto."
  but: 20.1, // "Pero los nervios…"
  yes: 21.85, // "…esos sí."
  turn: 22.9, // away from the stage: "Los nervios no se quitan solos."
  practise: 25.1, // "Se quitan practicando."
  back: 27.3, // on stage again, calm: "Practica antes con Eloq."
  cta: 29.2,
  end: 32.4,
};
/** The narration, phrase by phrase: the file in public/nervios/voz and when
 *  it starts. Each file has about a tenth of a second of air before the voice. */
const VOICE: [string, number][] = [
  ["01", 0.25], // ¿Cuántas veces has ido a hablar en público…
  ["02", T.nervous], // …y te has puesto muy nervioso?
  ["03", T.hands], // Te sudan las manos.
  ["04", T.voice], // Te tiembla la voz.
  ["05", T.blank], // Te quedas en blanco.
  ["06", T.then + 0.05], // Y entonces…
  ["07", T.this], // …pasa esto.
  ["08", T.okay], // Vale, igual a ti no te ha pasado exactamente esto.
  ["09", T.but], // Pero los nervios…
  ["10", T.yes], // …esos sí.
  ["11", T.turn + 0.1], // Los nervios no se quitan solos.
  ["12", T.practise + 0.05], // Se quitan practicando.
  ["13", T.back + 0.1], // Practica antes con Eloq.
  ["14", T.cta + 0.55], // Que no te pase a ti.
];
export const NERVIOS_SECONDS = T.end;

const font = "Inter";
for (const subset of ["latin", "latin-ext"]) {
  loadFont({ family: font, url: staticFile(`fonts/inter-${subset}.woff2`), weight: "100 900" });
}

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const YELLOW = "#ffd43b";
const INK = "#16132b";
const VIOLET = "#a996fb";
const SKIN = "#ffd3a1";
const SKIN_SHADE = "#f2b782";
const SHIRT = "#7c6cf9";
const SHIRT_SHADE = "#5b4be0";
const TROUSERS = "#e6ebf7";
const TROUSERS_SHADE = "#c3cde6";
const WET = "#93a3c9";
const PEE = "#ffd84d";

/** Where the stage floor is, and where the character stands on it. */
const FLOOR_TOP = 1392;
const FLOOR_BOTTOM = 1590;
const STAND_Y = 1486;
const STAGE_X = 500;
/** How big the character is drawn. */
const SIZE = 1.3;

function useClock() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const ramp = (from: number, to: number, a = 0, b = 1) =>
    interpolate(t, [from, to], [a, b], { ...clamp, easing: Easing.bezier(0.22, 1, 0.36, 1) });
  const linear = (from: number, to: number, a = 0, b = 1) => interpolate(t, [from, to], [a, b], clamp);
  const pop = (at: number, damping = 11, stiffness = 190) =>
    spring({ frame: frame - at * fps, fps, config: { damping, stiffness, mass: 0.7 } });
  return { t, frame, ramp, linear, pop };
}

// ── The stage ───────────────────────────────────────────────────────────────
const CURTAIN = "repeating-linear-gradient(90deg, #8f1326 0px, #c21f3a 26px, #e0314d 44px, #a6182f 70px, #7a0f20 96px)";

const Stage: React.FC<{ light: number; spotX: number }> = ({ light, spotX }) => {
  const { t, ramp } = useClock();
  // The curtain is already opening on the first frame.
  const open = ramp(0, 0.7, 0.72, 1);
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#0d0a1f" }}>
      {/* Back wall */}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #171033 0%, #261a52 46%, #1b1238 100%)" }} />
      {/* The spotlight: a cone and the pool of light it leaves on the floor. */}
      <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, opacity: light }}>
        <defs>
          <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff6d6" stopOpacity="0.02" />
            <stop offset="1" stopColor="#fff6d6" stopOpacity="0.26" />
          </linearGradient>
          <radialGradient id="pool">
            <stop offset="0" stopColor="#fff3c4" stopOpacity="0.5" />
            <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
          </radialGradient>
        </defs>
        <polygon points={`${spotX - 30},-40 ${spotX + 90},-40 ${spotX + 330},${STAND_Y} ${spotX - 330},${STAND_Y}`} fill="url(#cone)" />
      </svg>
      {/* The boards */}
      <div style={{ position: "absolute", left: 0, right: 0, top: FLOOR_TOP, height: FLOOR_BOTTOM - FLOOR_TOP, background: "linear-gradient(180deg, #6b4124 0%, #8a5630 30%, #70421f 100%)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: FLOOR_TOP, height: FLOOR_BOTTOM - FLOOR_TOP, opacity: 0.35, background: "repeating-linear-gradient(90deg, transparent 0px, transparent 132px, rgba(40,20,8,0.9) 132px, rgba(40,20,8,0.9) 136px)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: FLOOR_TOP, height: 5, background: "rgba(255,225,180,0.35)" }} />
      <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, opacity: light }}>
        <ellipse cx={spotX} cy={STAND_Y} rx="340" ry="74" fill="url(#pool)" />
      </svg>
      {/* The front of the stage */}
      <div style={{ position: "absolute", left: 0, right: 0, top: FLOOR_BOTTOM, height: 46, background: "linear-gradient(180deg, #3c2212, #24130a)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: FLOOR_BOTTOM + 46, bottom: 0, background: "linear-gradient(180deg, #120d24, #07050f)" }} />

      {/* Curtains: two halves that part, and stay as drapes at the sides. */}
      {[-1, 1].map((side) => (
        <div
          key={side}
          style={{
            position: "absolute",
            top: 0,
            height: FLOOR_TOP + 40,
            width: 540,
            left: side === -1 ? 0 : 540,
            background: CURTAIN,
            transform: `translateX(${side * open * 436}px) skewX(${side * Math.sin(t * 1.3) * 0.4}deg)`,
            boxShadow: "inset 0 -60px 60px rgba(0,0,0,0.45), 0 0 50px rgba(0,0,0,0.6)",
            borderBottomLeftRadius: side === 1 ? 60 : 0,
            borderBottomRightRadius: side === -1 ? 60 : 0,
          }}
        />
      ))}
      {/* The pelmet across the top */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 150, background: CURTAIN, boxShadow: "0 24px 40px rgba(0,0,0,0.55)" }} />
      <svg width="1080" height="64" viewBox="0 0 1080 64" style={{ position: "absolute", top: 149, left: 0 }}>
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M ${i * 120} 0 Q ${i * 120 + 60} 74 ${i * 120 + 120} 0 Z`} fill={i % 2 ? "#a6182f" : "#c21f3a"} />
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <path key={`g${i}`} d={`M ${i * 120} 0 Q ${i * 120 + 60} 74 ${i * 120 + 120} 0`} fill="none" stroke="#f3c64b" strokeWidth="5" />
        ))}
      </svg>
    </AbsoluteFill>
  );
};

/** The audience, seen from behind. `phone`: someone starts filming.
 *  `clap`: hands go up and clap. */
const Audience: React.FC<{ opacity: number; lean: number; phone: number; clap: number }> = ({ opacity, lean, phone, clap }) => {
  const { t } = useClock();
  const rows = [
    { y: 1700, r: 58, xs: [70, 230, 400, 560, 720, 880, 1030], fill: "#1d1742" },
    { y: 1830, r: 78, xs: [-10, 200, 420, 650, 870, 1090], fill: "#110d29" },
  ];
  return (
    <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, opacity }}>
      {rows.map((row, r) =>
        row.xs.map((x, i) => {
          const bob = Math.sin(t * 1.4 + i * 1.7 + r) * 4;
          // Neighbours lean towards each other to whisper.
          const tilt = lean * (i % 2 ? -1 : 1) * 9;
          const hands = clap > 0 && (i + r) % 2 === 0;
          const beat = Math.abs(Math.sin(t * 13 + i));
          return (
            <g key={`${r}-${i}`} transform={`translate(${x} ${row.y + bob}) rotate(${tilt} 0 ${row.r * 2})`}>
              <ellipse cx="0" cy={row.r * 2.5} rx={row.r * 1.75} ry={row.r * 1.5} fill={row.fill} />
              <circle cx="0" cy="0" r={row.r} fill={row.fill} />
              <path d={`M ${-row.r * 0.86} ${-row.r * 0.5} A ${row.r} ${row.r} 0 0 1 ${row.r * 0.86} ${-row.r * 0.5}`} fill="none" stroke="rgba(255,236,190,0.4)" strokeWidth="5" strokeLinecap="round" />
              {hands && (
                <g opacity={clap} transform={`translate(0 ${(1 - clap) * 120})`}>
                  <ellipse cx={-row.r * 0.9 + beat * 16} cy={-row.r * 1.5} rx="20" ry="30" fill="#3a2f66" transform={`rotate(-16 ${-row.r * 0.9} ${-row.r * 1.5})`} />
                  <ellipse cx={row.r * 0.9 - beat * 16} cy={-row.r * 1.5} rx="20" ry="30" fill="#3a2f66" transform={`rotate(16 ${row.r * 0.9} ${-row.r * 1.5})`} />
                </g>
              )}
            </g>
          );
        }),
      )}
      {/* The one who films it. */}
      {phone > 0 && (
        <g transform={`translate(742 ${1700 - 190 * phone + 110})`} opacity={Math.min(1, phone * 2)}>
          <rect x="-6" y="40" width="26" height="150" rx="13" fill="#1d1742" />
          <rect x="-34" y="-58" width="78" height="118" rx="12" fill="#07050f" stroke="#2a2148" strokeWidth="4" />
          <rect x="-27" y="-50" width="64" height="102" rx="6" fill="#3b3470" />
          <circle cx="5" cy="-4" r="13" fill={SKIN} opacity="0.9" />
          <rect x="-7" y="10" width="24" height="30" rx="8" fill={SHIRT} opacity="0.9" />
          <circle cx="-17" cy="-40" r="5" fill="#ef4444" opacity={0.4 + 0.6 * Math.abs(Math.sin(t * 5))} />
        </g>
      )}
    </svg>
  );
};

// ── The character ───────────────────────────────────────────────────────────
type Mouth = "smile" | "wavy" | "talk" | "o" | "flat" | "crooked" | "grin";

interface Pose {
  x: number;
  y: number;
  scale?: number;
  /** 0–1.5: how much he trembles. */
  shake: number;
  mouth: Mouth;
  /** 0–1 for "talk". */
  talk?: number;
  /** 1 = normal, bigger = startled. */
  eyes: number;
  lookX?: number;
  lookY?: number;
  /** Positive = worried eyebrows. */
  brow: number;
  blush: number;
  sweat: number;
  /** Arm angles in degrees: 0 hangs down, 180 points up. */
  armLeft: number;
  armRight: number;
  /** What the left hand holds. */
  holds: "cards" | "phone" | "nothing";
  /** 0–1: knees together. */
  knock: number;
  /** 0–1: the wet patch. */
  wet: number;
  hop?: number;
  /** Raised eyebrows, in pixels. */
  lift?: number;
}

const Character: React.FC<{ pose: Pose }> = ({ pose }) => {
  const { t } = useClock();
  const s = (pose.scale ?? 1) * SIZE;
  const jitter = pose.shake ? Math.sin(t * 58) * 4 * pose.shake + Math.sin(t * 37) * 2 * pose.shake : 0;
  const knee = pose.shake ? Math.sin(t * 46) * 5 * pose.shake : 0;
  const breathe = 1 + Math.sin(t * 2.6) * 0.008;
  const blink = pose.eyes <= 1.05 && Math.sin(t * 1.9) > 0.985;
  const pupil = pose.eyes > 1.1 ? 6.5 : 9.5;
  const lookX = (pose.lookX ?? 0) * 8;
  const lookY = (pose.lookY ?? 0) * 9;
  const armL = pose.armLeft + (pose.shake ? Math.sin(t * 50) * 3 * pose.shake : 0);
  const armR = pose.armRight + (pose.shake ? Math.sin(t * 43 + 1) * 3 * pose.shake : 0);
  const headTilt = pose.shake ? Math.sin(t * 31) * 1.2 * pose.shake : Math.sin(t * 1.7) * 1;

  const mouth = (() => {
    const y = -468;
    switch (pose.mouth) {
      case "smile":
        return <path d={`M -26 ${y - 4} Q 0 ${y + 22} 26 ${y - 4}`} fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />;
      case "grin":
        return (
          <>
            <path d={`M -34 ${y - 8} Q 0 ${y + 44} 34 ${y - 8} Z`} fill={INK} />
            <path d={`M -27 ${y - 5} Q 0 ${y + 8} 27 ${y - 5} Z`} fill="white" />
            <path d={`M -16 ${y + 18} Q 0 ${y + 8} 16 ${y + 18} Q 0 ${y + 34} -16 ${y + 18} Z`} fill="#ff7d8f" />
          </>
        );
      case "talk": {
        const open = pose.talk ?? 0.5;
        return <ellipse cx="0" cy={y + 4} rx={15 + open * 5} ry={4 + open * 15} fill={INK} />;
      }
      case "o":
        return <ellipse cx="0" cy={y + 4} rx="11" ry="13" fill={INK} />;
      case "flat":
        return <path d={`M -22 ${y + 4} L 22 ${y + 4}`} stroke={INK} strokeWidth="7" strokeLinecap="round" />;
      case "crooked":
        return <path d={`M -26 ${y + 6} Q -4 ${y + 16} 8 ${y + 4} Q 18 ${y - 6} 28 ${y - 10}`} fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />;
      case "wavy": {
        const phase = t * 26;
        const points = Array.from({ length: 9 }, (_, i) => `${-28 + i * 7},${y + 4 + Math.sin(phase + i * 1.5) * 5}`).join(" ");
        return <polyline points={points} fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />;
      }
    }
  })();

  const arm = (side: -1 | 1, angle: number) => (
    <g transform={`translate(${side * 84} -388) rotate(${side * -angle})`}>
      <rect x="-21" y="-8" width="42" height="168" rx="21" fill={SKIN} />
      <rect x="-21" y="-8" width="42" height="168" rx="21" fill={SKIN_SHADE} opacity={side === 1 ? 0.45 : 0.15} />
      <rect x="-25" y="-14" width="50" height="78" rx="24" fill={side === 1 ? SHIRT_SHADE : SHIRT} />
      <circle cx="0" cy="150" r="25" fill={SKIN} />
      {side === -1 && pose.holds === "cards" && (
        <g transform="translate(-4 160) rotate(-8)">
          <rect x="-42" y="-34" width="84" height="62" rx="7" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="3" />
          {[0, 1, 2].map((i) => (
            <rect key={i} x="-30" y={-22 + i * 15} width={i === 2 ? 36 : 60} height="6" rx="3" fill="#94a3b8" />
          ))}
        </g>
      )}
      {side === -1 && pose.holds === "phone" && (
        <g transform="translate(-2 170) rotate(6)">
          <rect x="-27" y="-48" width="54" height="94" rx="10" fill="#0f0a1f" stroke="#3b3470" strokeWidth="3" />
          <rect x="-21" y="-40" width="42" height="78" rx="5" fill="#2a2360" />
          <circle cx="0" cy="-4" r="13" fill="none" stroke={VIOLET} strokeWidth="4" />
        </g>
      )}
    </g>
  );

  return (
    <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      <g transform={`translate(${pose.x + jitter} ${pose.y - (pose.hop ?? 0)}) scale(${s})`}>
        <ellipse cx="0" cy="4" rx="150" ry="20" fill="rgba(0,0,0,0.32)" />
        {/* Legs: they tremble, and at the worst moment the knees meet. */}
        {([-1, 1] as const).map((side) => (
          <g key={side} transform={`translate(${side * (44 - pose.knock * 6) + side * knee * 0.5} 0) rotate(${side * (pose.knock * 9) + knee * 0.6} 0 -150)`}>
            <rect x="-27" y="-168" width="54" height="160" rx="24" fill={TROUSERS} />
            <rect x="-27" y="-168" width="54" height="160" rx="24" fill={TROUSERS_SHADE} opacity={side === 1 ? 0.6 : 0.2} />
            {/* The wet runs down the inside of each leg. */}
            <rect x={side === -1 ? 1 : -27} y="-168" width="26" height={160 * pose.wet} rx="12" fill={WET} opacity={Math.min(1, pose.wet * 2.5)} />
            <ellipse cx={side * 10} cy="-6" rx="46" ry="19" fill="#1b1b2e" />
            <ellipse cx={side * 18} cy="-12" rx="20" ry="7" fill="rgba(255,255,255,0.14)" />
          </g>
        ))}
        <g transform={`scale(1 ${breathe})`}>
          {/* Hips */}
          <rect x="-88" y="-252" width="176" height="110" rx="40" fill={TROUSERS} />
          <rect x="6" y="-252" width="82" height="110" rx="40" fill={TROUSERS_SHADE} opacity="0.5" />
          <path d={`M ${-58 * pose.wet} -222 Q 0 ${-246} ${58 * pose.wet} -222 L ${44 * pose.wet} -146 L ${-44 * pose.wet} -146 Z`} fill={WET} opacity={Math.min(1, pose.wet * 3)} />
          {/* Shirt */}
          <rect x="-96" y="-432" width="192" height="216" rx="62" fill={SHIRT} />
          <rect x="10" y="-432" width="86" height="216" rx="62" fill={SHIRT_SHADE} opacity="0.55" />
          <rect x="-88" y="-236" width="176" height="20" rx="10" fill="#2a2148" />
          <rect x="-16" y="-240" width="32" height="28" rx="6" fill="#f3c64b" />
          {arm(1, armR)}
          {arm(-1, armL)}
          {/* Head */}
          <g transform={`rotate(${headTilt} 0 -430)`}>
            <rect x="-22" y="-450" width="44" height="40" rx="14" fill={SKIN_SHADE} />
            <circle cx="-98" cy="-512" r="17" fill={SKIN} />
            <circle cx="98" cy="-512" r="17" fill={SKIN_SHADE} />
            <circle cx="0" cy="-520" r="100" fill={SKIN} />
            <path d="M 30 -615 A 100 100 0 0 1 86 -470 A 150 150 0 0 0 30 -615 Z" fill={SKIN_SHADE} opacity="0.5" />
            {/* Hair */}
            <path d="M -100 -536 Q -108 -640 -4 -634 Q 104 -640 100 -534 Q 76 -590 22 -592 Q -30 -574 -62 -592 Q -92 -574 -100 -536 Z" fill="#3a2418" />
            <path d="M -18 -628 Q -4 -676 30 -650 Q 12 -646 14 -624 Z" fill="#3a2418" />
            {/* Blush */}
            <ellipse cx="-58" cy="-486" rx="24" ry="15" fill="#ff5d7a" opacity={0.75 * pose.blush} />
            <ellipse cx="58" cy="-486" rx="24" ry="15" fill="#ff5d7a" opacity={0.75 * pose.blush} />
            {/* Eyes */}
            {([-1, 1] as const).map((side) => (
              <g key={side} transform={`translate(${side * 36} -526)`}>
                {blink ? (
                  <path d="M -17 0 Q 0 9 17 0" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
                ) : (
                  <>
                    <ellipse cx="0" cy="0" rx={19 * pose.eyes} ry={21 * pose.eyes} fill="white" />
                    <circle cx={lookX} cy={lookY} r={pupil} fill={INK} />
                    <circle cx={lookX + 3} cy={lookY - 3} r="2.6" fill="white" />
                  </>
                )}
                <path
                  d={`M ${-20} ${-34 * pose.eyes - 4} L ${20} ${-34 * pose.eyes - 4}`}
                  stroke="#3a2418"
                  strokeWidth="8"
                  strokeLinecap="round"
                  transform={`rotate(${side * pose.brow * 20} 0 ${-34 * pose.eyes - 4}) translate(0 ${-pose.brow * 3 - (pose.lift ?? 0)})`}
                />
              </g>
            ))}
            {mouth}
            {/* Sweat */}
            {Array.from({ length: 6 }, (_, i) => {
              const phase = (t * 1.25 + i * 0.37) % 1;
              const side = i % 2 ? 1 : -1;
              const x = side * (74 + phase * 46 + (i % 3) * 10);
              const y = -590 + (i % 3) * 26 + phase * phase * 190;
              return (
                <path key={i} d={`M ${x} ${y - 16} Q ${x + 12} ${y + 2} ${x} ${y + 8} Q ${x - 12} ${y + 2} ${x} ${y - 16} Z`} fill="#8fd3ff" stroke="#4aa8e8" strokeWidth="2" opacity={pose.sweat * (1 - phase) * 0.95} />
              );
            })}
          </g>
        </g>
      </g>
    </svg>
  );
};

/** The microphone on its stand. */
const Mic: React.FC<{ x: number; opacity: number }> = ({ x, opacity }) => (
  <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, opacity }}>
    <ellipse cx={x} cy={STAND_Y + 6} rx="62" ry="13" fill="#17132b" />
    <rect x={x - 5} y={STAND_Y - 590} width="10" height="596" rx="5" fill="#3d3860" />
    <rect x={x - 5} y={STAND_Y - 590} width="4" height="596" rx="2" fill="#6f69a3" />
    <g transform={`translate(${x} ${STAND_Y - 590}) rotate(-24) scale(1.2)`}>
      <rect x="-9" y="-70" width="18" height="76" rx="8" fill="#26223f" />
      <rect x="-19" y="-116" width="38" height="56" rx="19" fill="#9aa3b8" />
      <path d="M -19 -92 H 19 M -17 -104 H 17 M -17 -80 H 17" stroke="#5c6377" strokeWidth="3" />
    </g>
  </svg>
);

/** The puddle and the drops that feed it. */
const Puddle: React.FC<{ x: number; size: number; dripping: number }> = ({ x, size, dripping }) => {
  const { t } = useClock();
  if (size <= 0 && dripping <= 0) return null;
  return (
    <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
      <ellipse cx={x + 6} cy={STAND_Y + 8} rx={268 * size} ry={46 * size} fill="#d9a514" opacity="0.9" />
      <ellipse cx={x + 6} cy={STAND_Y + 4} rx={260 * size} ry={42 * size} fill={PEE} />
      <ellipse cx={x - 60 * size} cy={STAND_Y - 8 * size} rx={104 * size} ry={11 * size} fill="#fff6c2" opacity="0.8" />
      <ellipse cx={x + 200 * size} cy={STAND_Y + 36 * size} rx={34 * size} ry={11 * size} fill={PEE} />
      <ellipse cx={x - 250 * size} cy={STAND_Y + 26 * size} rx={22 * size} ry={8 * size} fill={PEE} />
      {Array.from({ length: 5 }, (_, i) => {
        const phase = (t * 2.6 + i * 0.23) % 1;
        const dx = (i - 2) * 9;
        const y = STAND_Y - 196 + phase * 196;
        return <ellipse key={i} cx={x + dx} cy={y} rx="6" ry={10 + phase * 6} fill={PEE} opacity={dripping * (0.95 - phase * 0.3)} />;
      })}
    </svg>
  );
};

// ── Bubbles and props for the three symptoms ────────────────────────────────
const Bubble: React.FC<{ x: number; y: number; scale: number; tail: "left" | "right"; children: React.ReactNode }> = ({ x, y, scale, tail, children }) => (
  <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%, -50%) scale(${scale})`, transformOrigin: tail === "left" ? "0% 100%" : "100% 100%" }}>
    <div style={{ position: "relative", background: "white", borderRadius: 44, padding: "24px 38px 28px", border: `6px solid ${INK}`, boxShadow: `0 10px 0 ${INK}`, fontFamily: font, fontWeight: 900, fontSize: 48, letterSpacing: "-0.03em", color: INK, whiteSpace: "nowrap" }}>
      {children}
      <svg width="60" height="54" viewBox="0 0 60 54" style={{ position: "absolute", bottom: -46, [tail]: 54 } as React.CSSProperties}>
        <path d={tail === "left" ? "M 8 0 L 4 48 L 50 0 Z" : "M 52 0 L 56 48 L 10 0 Z"} fill="white" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <rect x="6" y="-6" width="48" height="10" fill="white" />
      </svg>
    </div>
  </div>
);

/** A thought cloud with nothing in it. */
const BlankCloud: React.FC<{ x: number; y: number; scale: number }> = ({ x, y, scale }) => {
  const { t } = useClock();
  return (
    <svg width="1080" height="1920" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      <g transform={`translate(${x} ${y}) scale(${scale})`}>
        <circle cx="-118" cy="150" r="13" fill="white" stroke={INK} strokeWidth="6" />
        <circle cx="-86" cy="112" r="21" fill="white" stroke={INK} strokeWidth="6" />
        <g stroke={INK} strokeWidth="12" fill={INK}>
          <circle cx="-92" cy="16" r="62" />
          <circle cx="-22" cy="-34" r="76" />
          <circle cx="70" cy="-14" r="70" />
          <circle cx="116" cy="34" r="50" />
          <circle cx="26" cy="46" r="62" />
        </g>
        <g fill="white">
          <circle cx="-92" cy="16" r="62" />
          <circle cx="-22" cy="-34" r="76" />
          <circle cx="70" cy="-14" r="70" />
          <circle cx="116" cy="34" r="50" />
          <circle cx="26" cy="46" r="62" />
        </g>
        {[0, 1, 2].map((i) => (
          <circle key={i} cx={-36 + i * 44} cy="10" r="13" fill="#b6bdcc" opacity={0.35 + 0.65 * Math.max(0, Math.sin(t * 5 - i * 0.9))} />
        ))}
      </g>
    </svg>
  );
};

/** Sweat flying off both hands. */
const HandSweat: React.FC<{ x: number; amount: number }> = ({ x, amount }) => {
  const { t } = useClock();
  if (amount <= 0) return null;
  const hands = [
    { hx: x - 262, hy: STAND_Y - 388, side: -1 },
    { hx: x + 166, hy: STAND_Y - 318, side: 1 },
  ];
  return (
    <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
      {hands.flatMap((hand, h) =>
        [0, 1, 2, 3].map((i) => {
          const phase = (t * 1.7 + i * 0.25 + h * 0.13) % 1;
          const dx = hand.hx + hand.side * (26 + phase * 74) + (i - 1.5) * 12;
          const dy = hand.hy - 36 + i * 10 - Math.sin(phase * Math.PI) * 46 + phase * 96;
          return (
            <path
              key={`${h}-${i}`}
              d={`M ${dx} ${dy - 22} Q ${dx + 16} ${dy + 2} ${dx} ${dy + 11} Q ${dx - 16} ${dy + 2} ${dx} ${dy - 22} Z`}
              fill="#8fd3ff"
              stroke="#4aa8e8"
              strokeWidth="3"
              opacity={amount * Math.sin(phase * Math.PI) * 0.95}
            />
          );
        }),
      )}
    </svg>
  );
};

/** The cue cards, dropped. */
const FallingCards: React.FC<{ x: number; at: number }> = ({ x, at }) => {
  const { t } = useClock();
  const p = interpolate(t, [at, at + 0.9], [0, 1], clamp);
  if (p <= 0) return null;
  return (
    <svg width="1080" height="1920" style={{ position: "absolute", inset: 0 }}>
      {[0, 1, 2].map((i) => {
        const fall = Math.min(1, p * (1.15 - i * 0.12));
        const y = STAND_Y - 372 + fall * fall * (366 + i * 5);
        const dx = -238 - (i - 1) * 60 * fall + Math.sin(fall * 6 + i) * 26 * (1 - fall);
        const spin = (1 - fall) * (120 + i * 70) + (i - 1) * 16;
        return (
          <g key={i} transform={`translate(${x + dx} ${y}) rotate(${spin})`}>
            <rect x="-42" y="-30" width="84" height="60" rx="7" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="3" />
            {[0, 1, 2].map((k) => (
              <rect key={k} x="-30" y={-18 + k * 15} width={k === 2 ? 36 : 60} height="6" rx="3" fill="#94a3b8" />
            ))}
          </g>
        );
      })}
    </svg>
  );
};

// ── Captions ────────────────────────────────────────────────────────────────
const Headline: React.FC<{ lines: string[]; at: number; until: number; size?: number; accent?: string; lastAt?: number }> = ({ lines, at, until, size = 98, accent, lastAt }) => {
  const { t, pop, ramp } = useClock();
  if (t < at - 0.05 || t > until + 0.3) return null;
  const out = ramp(until - 0.12, until + 0.2);
  return (
    <div style={{ position: "absolute", top: 262, left: 50, right: 50, textAlign: "center", opacity: 1 - out, transform: `translateY(${-40 * out}px)` }}>
      {lines.map((line, i) => {
        // The last line can wait for the voice to say it.
        const p = pop(lastAt !== undefined && i === lines.length - 1 ? lastAt : at + i * 0.13);
        return (
          <div
            key={line}
            style={{
              fontFamily: font,
              fontWeight: 900,
              fontSize: size,
              lineHeight: 1.07,
              letterSpacing: "-0.035em",
              color: line === accent ? YELLOW : "white",
              textShadow: `0 6px 0 ${INK}, 0 0 34px rgba(0,0,0,0.75)`,
              WebkitTextStroke: `3px ${INK}`,
              paintOrder: "stroke fill",
              transform: `scale(${0.6 + 0.4 * p}) rotate(${(1 - p) * -4}deg)`,
              opacity: Math.min(1, p * 1.6),
            }}
          >
            {line}
          </div>
        );
      })}
    </div>
  );
};

// ── Away from the stage: practising with the phone ──────────────────────────
const EloqMark: React.FC<{ size: number }> = ({ size }) => (
  <svg viewBox="0 0 24 24" width={size} height={size}>
    <rect width="24" height="24" rx="7.3" fill="#0f0a1f" />
    {[10.5, 8, 5.3].map((r) => (
      <circle key={r} cx="12" cy="12" r={r} fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.1" />
    ))}
    <circle cx="12" cy="12" r="2.6" fill="none" stroke={VIOLET} strokeWidth="1.3" />
    <circle cx="12" cy="12" r="1" fill={VIOLET} />
  </svg>
);

const Room: React.FC<{ opacity: number }> = ({ opacity }) => (
  <AbsoluteFill style={{ opacity, background: "linear-gradient(180deg, #2a1f6b 0%, #4c3bc4 55%, #7c6cf9 100%)", overflow: "hidden" }}>
    <div style={{ position: "absolute", width: 760, height: 760, borderRadius: "50%", left: -220, top: 180, background: "rgba(255,255,255,0.06)" }} />
    <div style={{ position: "absolute", width: 520, height: 520, borderRadius: "50%", left: 680, top: 520, background: "rgba(255,255,255,0.06)" }} />
    <div style={{ position: "absolute", left: 0, right: 0, top: STAND_Y - 40, bottom: 0, background: "linear-gradient(180deg, rgba(20,12,60,0.5), rgba(20,12,60,0.86))" }} />
    <div style={{ position: "absolute", left: 0, right: 0, top: STAND_Y - 40, height: 6, background: "rgba(255,255,255,0.3)" }} />
  </AbsoluteFill>
);

/** The app on a phone: the score ring filling up and three skills. */
const Phone: React.FC<{ appear: number; fill: number; listening: boolean }> = ({ appear, fill, listening }) => {
  const { t } = useClock();
  const SCORE = 82;
  const r = 104;
  const c = 2 * Math.PI * r;
  const bars = [
    { label: "Claridad", value: 0.86, color: "#38bdf8" },
    { label: "Ritmo", value: 0.74, color: "#fbbf24" },
    { label: "Confianza", value: 0.8, color: "#34d399" },
  ];
  return (
    <div style={{ position: "absolute", left: 590, top: 690, width: 400, height: 760, transformOrigin: "50% 100%", transform: `translateY(${(1 - appear) * 900}px) rotate(${(1 - appear) * 10 + 3}deg)` }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: 62, background: "#0b0916", border: "8px solid #2a2450", boxShadow: "0 40px 90px rgba(10,5,40,0.6)" }} />
      <div style={{ position: "absolute", inset: 22, borderRadius: 44, background: "radial-gradient(ellipse 120% 50% at 50% 0%, #1e1b4b 0%, #09090b 72%)", overflow: "hidden", fontFamily: font }}>
        <div style={{ position: "absolute", top: 16, left: "50%", width: 110, height: 28, marginLeft: -55, borderRadius: 14, background: "#000" }} />
        <div style={{ position: "absolute", top: 70, left: 0, right: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 12 }}>
          <EloqMark size={40} />
          <div style={{ fontSize: 34, fontWeight: 800, color: "white", letterSpacing: "-0.03em" }}>Eloq</div>
        </div>
        {listening ? (
          <>
            <div style={{ position: "absolute", top: 150, left: 0, right: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 12, fontSize: 26, fontWeight: 700, color: "#fca5a5" }}>
              <div style={{ width: 16, height: 16, borderRadius: 8, background: "#ef4444", opacity: 0.4 + 0.6 * Math.abs(Math.sin(t * 5)) }} />
              Escuchando…
            </div>
            <div style={{ position: "absolute", top: 250, left: 0, right: 0, height: 190, display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
              {Array.from({ length: 11 }, (_, i) => (
                <div key={i} style={{ width: 14, borderRadius: 7, background: VIOLET, height: 26 + 150 * Math.abs(Math.sin(t * 9 + i * 1.1)) * (0.45 + 0.55 * Math.abs(Math.sin(i * 2.3))) }} />
              ))}
            </div>
            <div style={{ position: "absolute", top: 500, left: "50%", width: 124, height: 124, marginLeft: -62, borderRadius: 62, background: "#ef4444", boxShadow: `0 0 0 ${10 + 8 * Math.abs(Math.sin(t * 5))}px rgba(239,68,68,0.25)`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 40, height: 40, borderRadius: 8, background: "white" }} />
            </div>
          </>
        ) : (
          <>
        <div style={{ position: "absolute", top: 138, left: 0, right: 0, textAlign: "center", fontSize: 24, fontWeight: 700, letterSpacing: "0.08em", color: "#a1a1aa" }}>TU NOTA</div>
        <svg width="356" height="250" style={{ position: "absolute", top: 172, left: 0 }}>
          <g transform="rotate(-90 178 125)">
            <circle cx="178" cy="125" r={r} fill="none" stroke="#1f1f25" strokeWidth="22" />
            <circle cx="178" cy="125" r={r} fill="none" stroke="#22c55e" strokeWidth="22" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - (SCORE / 100) * fill)} />
          </g>
        </svg>
        <div style={{ position: "absolute", top: 238, left: 0, right: 0, textAlign: "center", fontSize: 104, fontWeight: 800, letterSpacing: "-0.05em", color: "#22c55e", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{Math.round(SCORE * fill)}</div>
        {bars.map((bar, i) => (
          <div key={bar.label} style={{ position: "absolute", left: 30, right: 30, top: 452 + i * 76 }}>
            <div style={{ fontSize: 25, fontWeight: 700, color: "white" }}>{bar.label}</div>
            <div style={{ marginTop: 9, height: 14, borderRadius: 7, background: "#27272a", overflow: "hidden" }}>
              <div style={{ width: `${bar.value * 100 * Math.min(1, Math.max(0, fill * 1.4 - i * 0.2))}%`, height: "100%", borderRadius: 7, background: bar.color }} />
            </div>
          </div>
        ))}
          </>
        )}
      </div>
    </div>
  );
};

// ── The ending ──────────────────────────────────────────────────────────────
const Cta: React.FC = () => {
  const { t, pop, ramp } = useClock();
  if (t < T.cta - 0.05) return null;
  const cover = ramp(T.cta, T.cta + 0.45);
  const logo = pop(T.cta + 0.2, 12, 160);
  const line = pop(T.cta + 0.55, 12, 170);
  const sub = pop(T.cta + 0.95, 13, 170);
  const pill = pop(T.cta + 1.3, 11, 190);
  return (
    <AbsoluteFill style={{ background: `rgba(9,9,20,${0.96 * cover})` }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 38%, rgba(99,102,241,${0.5 * cover}), transparent 62%)` }} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 430, fontFamily: font }}>
        <div style={{ display: "flex", alignItems: "center", gap: 30, transform: `scale(${logo})`, opacity: Math.min(1, logo * 1.4) }}>
          <EloqMark size={170} />
          <div style={{ fontWeight: 900, fontSize: 150, letterSpacing: "-0.045em", color: "white" }}>Eloq</div>
        </div>
        <div style={{ marginTop: 100, fontWeight: 900, fontSize: 108, lineHeight: 1.04, letterSpacing: "-0.04em", color: "white", textAlign: "center", padding: "0 60px", transform: `scale(${0.7 + 0.3 * line})`, opacity: Math.min(1, line * 1.4) }}>
          Que no te pase
          <br />
          <span style={{ color: YELLOW }}>a ti.</span>
        </div>
        <div style={{ marginTop: 44, fontWeight: 700, fontSize: 50, letterSpacing: "-0.02em", color: VIOLET, textAlign: "center", opacity: Math.min(1, sub * 1.4), transform: `translateY(${(1 - sub) * 24}px)` }}>
          Practica gratis antes de hablar
        </div>
        <div style={{ marginTop: 80, transform: `scale(${pill})` }}>
          <div style={{ fontWeight: 900, fontSize: 62, color: INK, background: YELLOW, padding: "22px 54px 26px", borderRadius: 999, border: `5px solid ${INK}`, boxShadow: `0 10px 0 ${INK}` }}>eloq-oral.com</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ── The story ───────────────────────────────────────────────────────────────
export const Nervios: React.FC<NerviosProps> = ({ music, voice }) => {
  const { t, ramp, linear, pop } = useClock();
  const { fps } = useVideoConfig();

  // The two changes of place are hard cuts under a quick flash, so the
  // character is never seen in one place wearing the pose of the other.
  const onStageAgain = t >= T.back;
  const inRoom = t >= T.turn && !onStageAgain;
  const away = inRoom ? 1 : 0;
  const flash = Math.max(interpolate(t, [T.turn, T.turn + 0.3], [0.85, 0], clamp) * (t >= T.turn ? 1 : 0), interpolate(t, [T.back, T.back + 0.3], [0.85, 0], clamp) * (t >= T.back ? 1 : 0));

  // How nervous he is, beat by beat.
  const shake =
    t < T.nervous
      ? 0
      : t < T.then
        ? linear(T.nervous, T.nervous + 1.2, 0, 0.9) + linear(T.hands, T.then, 0, 0.45)
        : t < T.puddle
          ? 1.5
          : t < T.okay
            ? linear(T.puddle, T.puddle + 0.25, 1.5, 0)
            : t < T.but
              ? 0.12
              : t < T.turn
                ? linear(T.but + 0.6, T.but + 1.0, 0.12, 0.8)
                : 0;
  const wet = t >= T.turn ? 0 : linear(T.puddle + 0.1, T.puddle + 1.5);
  const puddle = t >= T.turn ? 0 : interpolate(t, [T.puddle + 0.35, T.puddle + 2.3], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const dripping = t >= T.puddle && t < T.puddle + 1.9 ? linear(T.puddle, T.puddle + 0.2) * (1 - linear(T.puddle + 1.45, T.puddle + 1.9)) : 0;
  const talkWobble = 0.2 + 0.8 * Math.abs(Math.sin(t * 17));

  let pose: Pose;
  if (onStageAgain) {
    const up = pop(T.back + 0.1, 10, 170);
    pose = { x: STAGE_X, y: STAND_Y, shake: 0, mouth: "grin", eyes: 1, brow: 0, lift: 9, blush: 0, sweat: 0, armLeft: 20 + up * 128, armRight: 20 + up * 128, holds: "nothing", knock: 0, wet: 0, hop: Math.abs(Math.sin((t - T.back) * 7)) * 22 * up };
  } else if (inRoom) {
    // He rehearses out loud, waits for the verdict, and likes it.
    const talking = t >= T.turn + 0.9 && t < T.practise + 0.1;
    const waiting = t >= T.practise + 0.1 && t < T.practise + 1.5;
    const happy = t >= T.practise + 1.5;
    const cheer = happy ? pop(T.practise + 1.5, 10, 170) : 0;
    const gesture = talking ? 40 + Math.sin(t * 5) * 16 : happy ? 14 + cheer * 130 : 14;
    pose = { x: 300, y: STAND_Y, shake: 0, mouth: talking ? "talk" : waiting ? "o" : happy ? "grin" : "smile", talk: talkWobble, eyes: waiting ? 1.15 : 1, lookX: talking ? 0.5 : 1, brow: 0, lift: happy ? 9 : 4, blush: 0, sweat: 0, armLeft: 14 + (talking ? Math.sin(t * 5 + 2) * 6 : 0), armRight: gesture, holds: "nothing", knock: 0, wet: 0, hop: Math.abs(Math.sin((t - T.practise - 1.5) * 8)) * 18 * cheer * (t < T.practise + 2.3 ? 1 : 0) };
  } else {
    const startled = t >= T.nervous;
    const frozen = t >= T.puddle && t < T.okay;
    const lookDown = frozen ? ramp(T.puddle + 0.7, T.puddle + 1.0) * (1 - ramp(T.this + 0.9, T.this + 1.15)) : 0;
    const mouth: Mouth =
      t < T.nervous ? (t > 0.45 && t < 1.05 ? "talk" : "smile") : t < T.voice + 1.0 ? "wavy" : t < T.blank ? "talk" : t < T.then ? "o" : t < T.puddle ? "flat" : t < T.this ? "o" : t < T.okay ? "wavy" : t < T.but ? "crooked" : "wavy";
    const wave = t >= T.okay + 0.3 && t < T.but ? 118 + Math.sin(t * 9) * 16 : 0;
    pose = {
      x: STAGE_X,
      y: STAND_Y,
      shake,
      mouth,
      talk: t < T.nervous ? 0.6 : talkWobble,
      eyes: !startled ? 1 : frozen ? 1.5 : t < T.then ? 1.22 + linear(T.hands, T.then, 0, 0.12) : t < T.puddle ? 1.45 : 1.25,
      lookX: lookDown ? 0 : t >= T.nervous && t < T.then ? Math.sin(t * 3.1) * 0.9 : 0,
      lookY: lookDown * 1.3,
      brow: !startled ? 0 : t < T.okay ? 0.8 + linear(T.hands, T.then, 0, 0.3) : t < T.but ? 0.45 : 0.9,
      blush: t < T.puddle ? linear(T.nervous + 0.4, T.hands, 0, 0.3) : Math.max(0.3, linear(T.puddle + 0.6, T.puddle + 1.5)),
      sweat: !startled ? 0 : t < T.puddle ? linear(T.nervous + 0.3, T.nervous + 1.2, 0, 0.75) + linear(T.hands, T.hands + 0.4, 0, 0.25) : t < T.but ? 0.25 : 0.8,
      // He taps the microphone at the very start, then clutches his cards.
      armLeft: t < T.blank ? 46 : frozen ? 6 : 12,
      armRight: t < 1.15 ? 127 + Math.sin(t * 22) * 5 : t < 1.5 ? 127 - (t - 1.15) * 317 : wave ? wave : frozen ? 6 : 16,
      holds: t < T.blank + 0.05 ? "cards" : "nothing",
      knock: t >= T.puddle ? linear(T.puddle, T.puddle + 0.3) * (1 - linear(T.okay, T.okay + 0.4, 0, 0.5)) : 0,
      wet,
    };
  }

  const stageHidden = away > 0.5;
  return (
    <AbsoluteFill style={{ background: "#07050f" }}>
      <Stage light={onStageAgain ? 1 : interpolate(t, [0, 0.5, T.then, T.then + 0.2], [0.5, 1, 1, 0.82], clamp)} spotX={STAGE_X} />
      <Room opacity={away} />

      {!stageHidden && <Mic x={STAGE_X + 262} opacity={1} />}
      {!stageHidden && <Puddle x={STAGE_X} size={puddle} dripping={dripping} />}
      {!stageHidden && !onStageAgain && <FallingCards x={STAGE_X} at={T.blank + 0.05} />}
      {stageHidden && <Phone listening={t < T.practise + 0.12} appear={pop(T.turn + 0.45, 14, 120)} fill={interpolate(t, [T.practise + 0.3, T.practise + 1.5], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) })} />}

      <Character pose={pose} />

      {!stageHidden && <HandSweat x={STAGE_X} amount={t >= T.hands && t < T.voice + 0.2 ? ramp(T.hands, T.hands + 0.3) * (1 - ramp(T.voice - 0.1, T.voice + 0.2)) : 0} />}

      {/* What he manages to say, and what is left in his head. */}
      {t >= T.voice + 0.9 && t < T.blank && (
        <Bubble x={822} y={656} scale={pop(T.voice + 0.95) * (1 - ramp(T.blank - 0.2, T.blank))} tail="left">
          <span style={{ display: "inline-block", transform: `translate(${Math.sin(t * 40) * 3}px, ${Math.cos(t * 33) * 3}px)` }}>Bu-bu-buenas…</span>
        </Bubble>
      )}
      {t >= T.blank && t < T.puddle && <BlankCloud x={806} y={648} scale={1.05 * pop(T.blank + 0.1) * (1 - ramp(T.puddle - 0.25, T.puddle))} />}

      <Audience
        opacity={1 - away}
        lean={onStageAgain ? 0 : ramp(T.puddle + 1.0, T.puddle + 1.5) * (1 - ramp(T.but, T.but + 0.5))}
        phone={onStageAgain ? 0 : pop(T.puddle + 0.9, 13, 150) * (1 - ramp(T.turn - 0.3, T.turn))}
        clap={onStageAgain ? ramp(T.back + 0.1, T.back + 0.45) : 0}
      />

      <Headline lines={["¿Cuántas veces", "has ido a hablar", "en público…"]} accent="en público…" at={0.25} until={T.nervous - 0.15} />
      <Headline lines={["…y te has puesto", "MUY NERVIOSO?"]} accent="MUY NERVIOSO?" at={T.nervous} until={T.hands - 0.2} size={108} />
      <Headline lines={["Te sudan", "las manos."]} at={T.hands} until={T.voice - 0.15} size={112} />
      <Headline lines={["Te tiembla", "la voz."]} at={T.voice} until={T.blank - 0.15} size={112} />
      <Headline lines={["Te quedas", "en blanco."]} at={T.blank} until={T.then - 0.15} size={112} />
      <Headline lines={["Y entonces…"]} at={T.then} until={T.puddle + 0.5} size={120} />
      <Headline lines={["…pasa", "ESTO."]} accent="ESTO." at={T.this + 0.05} until={T.okay - 0.2} size={150} />
      <Headline lines={["Vale, igual a ti", "no te ha pasado", "exactamente esto."]} at={T.okay} until={T.but - 0.15} size={92} />
      <Headline lines={["Pero los nervios…", "esos SÍ."]} accent="esos SÍ." at={T.but} lastAt={T.yes + 0.08} until={T.turn - 0.15} size={108} />
      <Headline lines={["Los nervios", "no se quitan solos."]} at={T.turn + 0.1} until={T.practise - 0.15} size={100} />
      <Headline lines={["Se quitan", "PRACTICANDO."]} accent="PRACTICANDO." at={T.practise} until={T.back - 0.15} size={116} />
      <Headline lines={["Practica antes", "con Eloq."]} accent="con Eloq." at={T.back + 0.1} until={T.cta - 0.1} size={116} />

      <AbsoluteFill style={{ background: "white", opacity: flash }} />
      <Cta />

      {music && <Audio src={staticFile("nervios/music.wav")} volume={voice ? 0.28 : 0.5} />}
      <Audio src={staticFile("nervios/sfx.wav")} volume={voice ? 0.62 : 0.8} />
      {voice &&
        VOICE.map(([file, at]) => (
          <Sequence key={file} from={Math.round(at * fps)}>
            <Audio src={staticFile(`nervios/voz/${file}.wav`)} volume={0.92} />
          </Sequence>
        ))}
    </AbsoluteFill>
  );
};
