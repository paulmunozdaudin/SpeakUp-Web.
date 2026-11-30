import React from "react";
import { AbsoluteFill, Audio, Easing, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/fonts";
import { DATO, FILLER_TIERS, LEVELS, PACE, type DatoKind } from "./scripts";

/**
 * "Dato" shorts for TikTok: a question, simple figures and one number that
 * answers it, captioned word by word. One composition per topic (`kind`).
 */
export interface DatoProps {
  kind: DatoKind;
  music: boolean;
  [key: string]: unknown;
}

const font = "Inter";
for (const subset of ["latin", "latin-ext"]) {
  loadFont({ family: font, url: staticFile(`fonts/inter-${subset}.woff2`), weight: "100 900" });
}

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const YELLOW = "#ffd43b";
const INK = "#16132b";
const VIOLET = "#a996fb";

const SKIES: Record<DatoKind, [string, string, string]> = {
  ritmo: ["#1b1464", "#5b3fd6", "#f0629a"],
  muletillas: ["#2a0f5c", "#7b2ff7", "#ff7a59"],
  niveles: ["#0f1b5c", "#3b5bdb", "#b06ef3"],
};

function useClock() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const ramp = (from: number, to: number, a = 0, b = 1) =>
    interpolate(t, [from, to], [a, b], { ...clamp, easing: Easing.bezier(0.22, 1, 0.36, 1) });
  const pop = (at: number, damping = 11, stiffness = 190) =>
    spring({ frame: frame - at * fps, fps, config: { damping, stiffness, mass: 0.7 } });
  return { t, ramp, pop };
}

// ── Shared pieces ───────────────────────────────────────────────────────────
const Sky: React.FC<{ kind: DatoKind }> = ({ kind }) => {
  const { t } = useClock();
  const [top, mid, bottom] = SKIES[kind];
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${top} 0%, ${mid} 58%, ${bottom} 100%)`, overflow: "hidden" }}>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            width: 620 - i * 120,
            height: 620 - i * 120,
            borderRadius: "50%",
            left: [-180, 640, 260][i] + Math.sin(t * 0.5 + i * 2) * 40,
            top: [120, 380, 1080][i] + Math.cos(t * 0.4 + i) * 40,
            background: "rgba(255,255,255,0.07)",
          }}
        />
      ))}
      {/* Floor */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1500, bottom: 0, background: "linear-gradient(180deg, rgba(20,12,60,0.55), rgba(20,12,60,0.85))" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 1500, height: 6, background: "rgba(255,255,255,0.35)" }} />
    </AbsoluteFill>
  );
};

/** The current word of the narration, like a karaoke line at the top. */
const TopCaption: React.FC<{ kind: DatoKind }> = ({ kind }) => {
  const { t } = useClock();
  const phrase = DATO[kind].phrases.find((p) => t >= p.from && t < p.to + 0.15);
  if (!phrase) return null;
  const words = phrase.text.split(" ");
  const index = Math.min(words.length - 1, Math.floor(((t - phrase.from) / (phrase.to - phrase.from)) * words.length));
  return (
    <div style={{ position: "absolute", top: 205, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
      <span
        style={{
          fontFamily: font,
          fontWeight: 800,
          fontSize: 58,
          color: "white",
          letterSpacing: "-0.02em",
          textShadow: "0 4px 0 rgba(0,0,0,0.35), 0 0 24px rgba(0,0,0,0.35)",
        }}
      >
        {words[Math.max(0, index)]}
      </span>
    </div>
  );
};

const Headline: React.FC<{ lines: string[]; at: number; until: number; size?: number; accent?: string }> = ({
  lines,
  at,
  until,
  size = 104,
  accent,
}) => {
  const { t, pop, ramp } = useClock();
  if (t < at - 0.05 || t > until + 0.3) return null;
  const out = ramp(until - 0.15, until + 0.2);
  return (
    <div style={{ position: "absolute", top: 330, left: 60, right: 60, textAlign: "center", opacity: 1 - out, transform: `translateY(${-50 * out}px)` }}>
      {lines.map((line, i) => {
        const p = pop(at + i * 0.12);
        return (
          <div
            key={line}
            style={{
              fontFamily: font,
              fontWeight: 900,
              fontSize: size,
              lineHeight: 1.06,
              letterSpacing: "-0.035em",
              color: line === accent ? YELLOW : "white",
              textShadow: "0 6px 0 rgba(0,0,0,0.28)",
              transform: `scale(${0.6 + 0.4 * p}) rotate(${(1 - p) * -4}deg)`,
              opacity: Math.min(1, p * 1.5),
            }}
          >
            {line}
          </div>
        );
      })}
    </div>
  );
};

/** A simple rounded figure; (x, y) is where its feet stand. */
const Figure: React.FC<{ x: number; y: number; color: string; scale?: number; appear?: number; shake?: number; hop?: number; mouth?: number }> = ({
  x,
  y,
  color,
  scale = 1,
  appear = 1,
  shake = 0,
  hop = 0,
  mouth = 0,
}) => {
  const { t } = useClock();
  const jitter = shake ? Math.sin(t * 60) * 5 * shake : 0;
  const breathe = 1 + Math.sin(t * 3 + x) * 0.012;
  return (
    <div
      style={{
        position: "absolute",
        left: x - 90,
        top: y - 400 - hop,
        width: 180,
        height: 400,
        transformOrigin: "50% 100%",
        transform: `translateX(${jitter}px) scale(${scale * appear}, ${scale * appear * breathe})`,
      }}
    >
      <svg viewBox="0 0 180 400" width="180" height="400" style={{ overflow: "visible" }}>
        <ellipse cx="90" cy="396" rx="74" ry="10" fill="rgba(0,0,0,0.28)" />
        <rect x="24" y="128" width="132" height="266" rx="62" fill={color} />
        <rect x="24" y="128" width="132" height="266" rx="62" fill="url(#shade)" opacity="0.35" />
        <circle cx="90" cy="68" r="62" fill={color} />
        <circle cx="68" cy="62" r="8" fill={INK} />
        <circle cx="112" cy="62" r="8" fill={INK} />
        <ellipse cx="90" cy="92" rx={12 + mouth * 4} ry={3 + mouth * 9} fill={INK} />
        <defs>
          <linearGradient id="shade" x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
            <stop offset="1" stopColor="#000" stopOpacity="0.5" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
};

const Tag: React.FC<{ x: number; y: number; children: React.ReactNode; scale?: number; background?: string; color?: string; size?: number }> = ({
  x,
  y,
  children,
  scale = 1,
  background = YELLOW,
  color = INK,
  size = 58,
}) => (
  <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%, -50%) scale(${scale})` }}>
    <div
      style={{
        fontFamily: font,
        fontWeight: 900,
        fontSize: size,
        letterSpacing: "-0.03em",
        color,
        background,
        padding: "8px 26px 10px",
        borderRadius: 22,
        border: `5px solid ${INK}`,
        boxShadow: `0 8px 0 ${INK}`,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </div>
  </div>
);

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

const Cta: React.FC<{ kind: DatoKind }> = ({ kind }) => {
  const { t, pop, ramp } = useClock();
  const at = DATO[kind].cta;
  if (t < at - 0.05) return null;
  const cover = ramp(at, at + 0.45);
  const logo = pop(at + 0.2, 12, 160);
  const line = pop(at + 0.5, 12, 170);
  const pill = pop(at + 0.95, 11, 190);
  return (
    <AbsoluteFill style={{ background: `rgba(9,9,20,${0.94 * cover})` }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 38%, rgba(99,102,241,${0.5 * cover}), transparent 62%)` }} />
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 470 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 30, transform: `scale(${logo})`, opacity: Math.min(1, logo * 1.4) }}>
          <EloqMark size={170} />
          <div style={{ fontFamily: font, fontWeight: 900, fontSize: 150, letterSpacing: "-0.045em", color: "white" }}>Eloq</div>
        </div>
        <div
          style={{
            marginTop: 110,
            fontFamily: font,
            fontWeight: 900,
            fontSize: 96,
            lineHeight: 1.05,
            letterSpacing: "-0.035em",
            color: "white",
            textAlign: "center",
            padding: "0 70px",
            transform: `scale(${0.7 + 0.3 * line})`,
            opacity: Math.min(1, line * 1.4),
          }}
        >
          {DATO[kind].ctaLine}
        </div>
        <div style={{ marginTop: 90, transform: `scale(${pill})` }}>
          <div
            style={{
              fontFamily: font,
              fontWeight: 900,
              fontSize: 62,
              color: INK,
              background: YELLOW,
              padding: "22px 54px 26px",
              borderRadius: 999,
              border: `5px solid ${INK}`,
              boxShadow: `0 10px 0 ${INK}`,
            }}
          >
            eloq-oral.com
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ── 1. Pace ─────────────────────────────────────────────────────────────────
const RULER = { x: 800, top: 600, bottom: 1450 };
const paceY = (v: number) => RULER.bottom - ((v - PACE.min) / (PACE.max - PACE.min)) * (RULER.bottom - RULER.top);

const Ritmo: React.FC = () => {
  const { t, pop, ramp } = useClock();
  const ruler = pop(2.6, 14, 150);
  const eased = { ...clamp, easing: Easing.inOut(Easing.cubic) };
  // 140 (ideal) → 95 (slow) → 195 (too fast) → creeping up with nerves.
  const value =
    140 +
    interpolate(t, [7.5, 8.1], [0, -45], eased) +
    interpolate(t, [9.7, 10.4], [0, 100], eased) +
    interpolate(t, [12.6, 13.0], [0, -40], eased) +
    interpolate(t, [13.0, 15.0], [0, 48], clamp);
  const state = value < PACE.idealFrom ? "slow" : value > PACE.idealTo ? "fast" : "ideal";
  const stateStyle = {
    slow: { label: "Lento", color: "#38bdf8" },
    ideal: { label: "Ideal", color: "#34d399" },
    fast: { label: "Muy rápido", color: "#f87171" },
  }[state];
  const y = paceY(value);
  const nervous = ramp(12.6, 13.2) * (t < 15.2 ? 1 : 0);
  const talk = Math.abs(Math.sin(t * (4 + value / 14)));
  const zones = [
    { from: PACE.min, to: PACE.idealFrom, color: "#38bdf8", label: "Lento" },
    { from: PACE.idealFrom, to: PACE.idealTo, color: "#34d399", label: "Ideal" },
    { from: PACE.idealTo, to: PACE.max, color: "#f87171", label: "Rápido" },
  ];
  return (
    <>
      <Headline lines={["¿Hablas", "demasiado", "rápido?"]} at={0.1} until={2.5} accent="rápido?" />
      <Figure x={330} y={1500} color="#ffd9a8" scale={1.25} shake={state === "fast" ? 0.6 + nervous * 0.6 : 0} mouth={talk} />

      {/* Speech lines streaming out, faster the faster the pace */}
      {t > 0.2 &&
        [0, 1, 2].map((i) => {
          const speed = t < 2.6 ? 3.2 : value / 60;
          const phase = (t * speed + i / 3) % 1;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: 430 + phase * 150,
                top: 1090 - phase * 60 - i * 6,
                width: 46 + i * 14,
                height: 14,
                borderRadius: 7,
                background: "white",
                opacity: (1 - phase) * 0.9,
              }}
            />
          );
        })}

      {/* Ruler: words per minute */}
      <div style={{ opacity: ruler, transform: `translateX(${(1 - ruler) * 200}px)` }}>
        {zones.map((zone) => (
          <div
            key={zone.label}
            style={{
              position: "absolute",
              left: RULER.x - 28,
              top: paceY(zone.to),
              width: 56,
              height: paceY(zone.from) - paceY(zone.to),
              background: zone.color,
              opacity: zone.label === stateStyle.label || (state === "fast" && zone.label === "Rápido") ? 1 : 0.45,
              borderRadius: zone.to === PACE.max ? "28px 28px 0 0" : zone.from === PACE.min ? "0 0 28px 28px" : 0,
            }}
          />
        ))}
        {Array.from({ length: (PACE.max - PACE.min) / 10 + 1 }).map((_, i) => {
          const v = PACE.min + i * 10;
          const major = v % 20 === 0;
          return (
            <React.Fragment key={v}>
              <div style={{ position: "absolute", left: RULER.x + 40, top: paceY(v) - 2, width: major ? 34 : 18, height: 4, background: "rgba(255,255,255,0.8)" }} />
              {major && (
                <div style={{ position: "absolute", left: RULER.x + 86, top: paceY(v) - 22, fontFamily: font, fontWeight: 700, fontSize: 34, color: "rgba(255,255,255,0.9)" }}>
                  {v}
                </div>
              )}
            </React.Fragment>
          );
        })}
        <div
          style={{
            position: "absolute",
            left: RULER.x - 150,
            top: RULER.top - 96,
            width: 400,
            textAlign: "center",
            fontFamily: font,
            fontWeight: 800,
            fontSize: 34,
            color: "white",
          }}
        >
          palabras / min
        </div>
        {/* Reading line from the figure to the ruler */}
        <div style={{ position: "absolute", left: 420, top: y - 3, width: RULER.x - 448, height: 0, borderTop: "6px dashed rgba(255,255,255,0.85)" }} />
        <div
          style={{
            position: "absolute",
            left: RULER.x - 62,
            top: y - 22,
            width: 0,
            height: 0,
            borderTop: "22px solid transparent",
            borderBottom: "22px solid transparent",
            borderLeft: "34px solid white",
          }}
        />
        <Tag x={500} y={y - 70} scale={ruler}>
          {Math.round(value)}
        </Tag>
        <Tag x={500} y={y + 62} scale={ruler} background={stateStyle.color} size={40}>
          {stateStyle.label}
        </Tag>
      </div>
    </>
  );
};

// ── 2. Filler words ─────────────────────────────────────────────────────────
const Muletillas: React.FC = () => {
  const { t, pop } = useClock();
  const xs = [165, 415, 665, 915];
  const ask = pop(13.2, 10, 200);
  return (
    <>
      <Headline lines={["¿Cuántas", "muletillas", "por minuto?"]} at={0.1} until={2.7} size={100} accent="muletillas" />
      {t >= 13.1 && t < DATO.muletillas.cta + 0.4 && (
        <div
          style={{
            position: "absolute",
            top: 400,
            left: 0,
            right: 0,
            textAlign: "center",
            fontFamily: font,
            fontWeight: 900,
            fontSize: 124,
            letterSpacing: "-0.035em",
            color: YELLOW,
            textShadow: "0 7px 0 rgba(0,0,0,0.3)",
            transform: `scale(${ask})`,
          }}
        >
          ¿Cuál eres tú?
        </div>
      )}
      {FILLER_TIERS.map((tier, i) => {
        if (t < tier.at - 0.05) return null;
        const p = pop(tier.at, 10, 200);
        const wave = t >= 13.2 ? Math.max(0, Math.sin((t - 13.2) * 7 - i * 0.9)) * 46 : 0;
        const active = t >= tier.at && (i === FILLER_TIERS.length - 1 || t < FILLER_TIERS[i + 1].at) && t < 13.2;
        return (
          <React.Fragment key={tier.range}>
            <Figure x={xs[i]} y={1500} color={tier.color} scale={1.1} appear={p} hop={wave} shake={i === 3 && active ? 0.5 : 0} mouth={active ? Math.abs(Math.sin(t * 9)) : 0.15} />
            <Tag x={xs[i]} y={1500 - 400 * 1.1 - 78 - wave} scale={p * (active ? 1.12 : 1)} size={56}>
              {tier.range}
            </Tag>
            <div style={{ position: "absolute", left: xs[i] - 120, top: 1528, width: 240, textAlign: "center", opacity: p, fontFamily: font }}>
              <div style={{ fontWeight: 800, fontSize: 38, color: "white" }}>{tier.label}</div>
              <div style={{ marginTop: 10, display: "inline-block", fontWeight: 800, fontSize: 30, color: INK, background: tier.color, borderRadius: 14, padding: "4px 16px" }}>
                Nota {tier.score}
              </div>
            </div>
            {/* The filler words it says, popping out of its head */}
            {tier.fillers.map((word, j) => {
              const b = pop(tier.at + 0.35 + j * 0.3, 9, 220);
              if (t < tier.at + 0.35 + j * 0.3 || t >= 13.1) return null;
              return (
                <div
                  key={word}
                  style={{
                    position: "absolute",
                    left: xs[i] - 105 + (j % 2) * 40,
                    top: 1500 - 400 * 1.1 - 190 - j * 84 + Math.sin(t * 3 + j) * 6,
                    transform: `scale(${b}) rotate(${j % 2 ? 5 : -5}deg)`,
                    fontFamily: font,
                    fontWeight: 800,
                    fontSize: 36,
                    color: INK,
                    background: "white",
                    borderRadius: 20,
                    padding: "8px 18px",
                    whiteSpace: "nowrap",
                    boxShadow: "0 6px 0 rgba(0,0,0,0.25)",
                  }}
                >
                  {word}
                </div>
              );
            })}
          </React.Fragment>
        );
      })}
    </>
  );
};

// ── 3. Levels ───────────────────────────────────────────────────────────────
const STEP = { left: 66, width: 136, rise: 96, base: 1500 };
const stepTop = (i: number) => STEP.base - (i + 1) * STEP.rise;
const stepX = (i: number) => STEP.left + i * STEP.width + STEP.width / 2;

const Niveles: React.FC = () => {
  const { t, pop } = useClock();
  const stairs = pop(2.9, 14, 140);
  // Which step the figure stands on, and the jump towards it.
  let index = -1;
  LEVELS.forEach((level, i) => {
    if (t >= level.at) index = i;
  });
  const current = Math.max(0, index);
  const jump = index >= 1 ? interpolate(t, [LEVELS[index].at, LEVELS[index].at + 0.32], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) }) : 1;
  const fromI = index >= 1 ? index - 1 : current;
  const x = interpolate(jump, [0, 1], [stepX(fromI), stepX(current)]);
  const yBase = interpolate(jump, [0, 1], [stepTop(fromI), stepTop(current)]);
  const arc = Math.sin(jump * Math.PI) * 130;
  const xpAt = 13.0;
  return (
    <>
      <Headline lines={["Los 7 niveles", "de la oratoria"]} at={0.1} until={2.8} size={98} accent="de la oratoria" />
      <Headline lines={["¿En cuál", "estás tú?"]} at={2.9} until={4.5} size={112} accent="estás tú?" />

      {/* Level reached */}
      {index >= 0 && t < DATO.niveles.cta + 0.4 && (
        <div key={index} style={{ position: "absolute", top: 350, left: 40, right: 40, textAlign: "center", fontFamily: font, transform: `scale(${pop(LEVELS[index].at, 10, 210)})` }}>
          <div style={{ fontWeight: 800, fontSize: 44, color: "rgba(255,255,255,0.85)", letterSpacing: "0.06em" }}>NIVEL {index + 1}</div>
          <div style={{ marginTop: 6, fontWeight: 900, fontSize: index === 6 ? 96 : 112, lineHeight: 1.02, letterSpacing: "-0.035em", color: index === 6 ? YELLOW : "white", textShadow: "0 6px 0 rgba(0,0,0,0.28)" }}>
            {LEVELS[index].name}
          </div>
          <div style={{ marginTop: 22, display: "inline-block", fontWeight: 900, fontSize: 46, color: INK, background: YELLOW, border: `5px solid ${INK}`, boxShadow: `0 8px 0 ${INK}`, borderRadius: 20, padding: "6px 24px 8px" }}>
            {LEVELS[index].xp.toLocaleString("es-ES")} XP
          </div>
        </div>
      )}

      {/* Staircase */}
      {t >= 2.9 && LEVELS.map((level, i) => {
        const rise = interpolate(stairs, [0, 1], [0, 1]) * Math.min(1, Math.max(0, (t - 2.9 - i * 0.06) * 6));
        const reached = i <= index;
        return (
          <div
            key={level.name}
            style={{
              position: "absolute",
              left: STEP.left + i * STEP.width,
              top: STEP.base - (i + 1) * STEP.rise * rise,
              width: STEP.width - 6,
              height: (i + 1) * STEP.rise * rise,
              borderRadius: "18px 18px 0 0",
              background: reached ? `linear-gradient(180deg, ${i === 6 ? YELLOW : "#c4b5fd"}, #7c5cf6)` : "rgba(255,255,255,0.22)",
              border: "4px solid rgba(22,19,43,0.55)",
              borderBottom: "none",
              display: "flex",
              justifyContent: "center",
              paddingTop: 12,
              fontFamily: font,
              fontWeight: 900,
              fontSize: 44,
              color: reached ? INK : "rgba(255,255,255,0.75)",
            }}
          >
            {rise > 0.6 ? i + 1 : ""}
          </div>
        );
      })}
      {t >= 2.9 && <Figure x={x} y={yBase} hop={arc} color="#ffd9a8" scale={0.52} appear={pop(3.2)} mouth={0.2} />}
      {index === 6 && (
        <svg
          viewBox="0 0 100 70"
          width="96"
          height="68"
          style={{ position: "absolute", left: x - 48, top: yBase - 400 * 0.52 - 62 - arc, transform: `scale(${pop(LEVELS[6].at + 0.3, 8, 220)})`, overflow: "visible" }}
        >
          <path d="M6 62 L0 14 L28 36 L50 2 L72 36 L100 14 L94 62 Z" fill={YELLOW} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        </svg>
      )}

      {/* "+XP" for every challenge */}
      {t >= xpAt &&
        t < DATO.niveles.cta &&
        [0, 1, 2, 3].map((i) => {
          const life = ((t - xpAt) * 0.9 + i * 0.25) % 1;
          return (
            <div key={i} style={{ position: "absolute", left: 180 + i * 190, top: 1180 - life * 260, opacity: 1 - life, fontFamily: font, fontWeight: 900, fontSize: 60, color: YELLOW, textShadow: `0 5px 0 ${INK}` }}>
              +XP
            </div>
          );
        })}
    </>
  );
};

export const Dato: React.FC<DatoProps> = ({ kind, music }) => (
  <AbsoluteFill style={{ backgroundColor: "#0b0a1d" }}>
    <Sky kind={kind} />
    {kind === "ritmo" && <Ritmo />}
    {kind === "muletillas" && <Muletillas />}
    {kind === "niveles" && <Niveles />}
    <Cta kind={kind} />
    <TopCaption kind={kind} />
    {music && <Audio src={staticFile(`dato/${kind}-music.wav`)} volume={0.55} />}
    <Audio src={staticFile(`dato/${kind}-sfx.wav`)} volume={0.8} />
  </AbsoluteFill>
);
