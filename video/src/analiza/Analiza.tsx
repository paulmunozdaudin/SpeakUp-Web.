import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/fonts";

/**
 * "Eloq analiza a…": a clip of someone speaking, with what Eloq measures
 * appearing live (captions with filler words marked, pace, filler count,
 * long silences), then the result as the app shows it, then the call to
 * action. Every figure comes from props written by scripts/analyze.ts,
 * which runs the app's own analysis engine on the clip's transcript —
 * nothing in here is invented.
 */
export interface AnalizaWord {
  w: string;
  from: number;
  to: number;
  filler: boolean;
}

export interface AnalizaProps {
  /** Path under public/, e.g. "analiza/clip.mp4". */
  clip: string;
  speaker: string;
  language: "es" | "fr" | "en";
  /** Seconds of the clip. */
  duration: number;
  /** Height of the clip's frame (it is 1000 wide). 620 suits 16:9 footage;
   *  go taller for square or vertical clips — everything below moves down. */
  clipHeight?: number;
  /** Which part of the clip stays in view when it is cropped to the frame
   *  (CSS object-position), e.g. "50% 15%" to keep a face near the top. */
  clipPosition?: string;
  words: AnalizaWord[];
  /** When each long silence (2.2 s or more) begins. */
  longPauses: number[];
  result: {
    score: number;
    label: string;
    wordsPerMinute: number;
    paceVerdict: "slow" | "ideal" | "fast";
    fillerTotal: number;
    fillerPerMinute: number;
    fillerTop: { word: string; count: number }[];
    best: string;
    worst: string;
    skills: { label: string; score: number }[];
  };
  [key: string]: unknown;
}

export const ANALIZA_FPS = 30;
const RESULT_SECONDS = 6.5;
const CTA_SECONDS = 2.6;
export const analizaSeconds = (props: AnalizaProps) => props.duration + RESULT_SECONDS + CTA_SECONDS;

const font = "Inter";
for (const subset of ["latin", "latin-ext"]) {
  loadFont({ family: font, url: staticFile(`fonts/inter-${subset}.woff2`), weight: "100 900" });
}

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const BG = "#09090b";
const CARD = "#141418";
const MUTED = "#a1a1aa";
const VIOLET = "#a996fb";
const PINK = "#f472b6";
const BAR_COLORS = ["#38bdf8", "#fbbf24", "#fb923c", "#34d399", "#8b7cf8", "#f472b6"];

const COPY = {
  es: {
    analyzes: "Eloq analiza a",
    pace: "Ritmo", perMin: "palabras/min", fillers: "Muletillas", fillersUnit: "detectadas", silences: "Silencios", silencesUnit: "de más de 2 s",
    listening: "Analizando el discurso", outOf: "de 100", best: "Su punto fuerte", worst: "A mejorar",
    skills: "Sus habilidades", summary: (wpm: number, f: number) => `${wpm} palabras/min · ${f} ${f === 1 ? "muletilla" : "muletillas"}`,
    ctaTitle: "¿Y tú cómo hablas?", ctaLine: "Analízate gratis con Eloq",
    paceWord: { slow: "Lento", ideal: "Ideal", fast: "Rápido" },
  },
  fr: {
    analyzes: "Eloq analyse",
    pace: "Rythme", perMin: "mots/min", fillers: "Tics", fillersUnit: "détectés", silences: "Silences", silencesUnit: "de plus de 2 s",
    listening: "Analyse du discours", outOf: "sur 100", best: "Son point fort", worst: "À améliorer",
    skills: "Ses compétences", summary: (wpm: number, f: number) => `${wpm} mots/min · ${f} ${f === 1 ? "tic de langage" : "tics de langage"}`,
    ctaTitle: "Et toi, tu parles comment ?", ctaLine: "Analyse-toi gratuitement avec Eloq",
    paceWord: { slow: "Lent", ideal: "Idéal", fast: "Rapide" },
  },
  en: {
    analyzes: "Eloq analyses",
    pace: "Pace", perMin: "words/min", fillers: "Fillers", fillersUnit: "detected", silences: "Silences", silencesUnit: "over 2 s",
    listening: "Analysing the speech", outOf: "out of 100", best: "Strength", worst: "To improve",
    skills: "Skills", summary: (wpm: number, f: number) => `${wpm} words/min · ${f} filler ${f === 1 ? "word" : "words"}`,
    ctaTitle: "How do you speak?", ctaLine: "Analyse yourself free with Eloq",
    paceWord: { slow: "Slow", ideal: "Ideal", fast: "Fast" },
  },
} as const;

const scoreColor = (score: number) => (score >= 75 ? "#22c55e" : score >= 50 ? "#f59e0b" : "#ef4444");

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

const Backdrop: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(ellipse 120% 46% at 50% 0%, #1e1b4b 0%, ${BG} 70%)` }} />
);

const Header: React.FC<{ props: AnalizaProps; compact?: boolean }> = ({ props, compact }) => {
  const t = COPY[props.language];
  return (
    <div style={{ position: "absolute", top: compact ? 96 : 104, left: 40, right: 40, display: "flex", alignItems: "center", justifyContent: "center", gap: 26, fontFamily: font }}>
      <EloqMark size={compact ? 84 : 108} />
      <div>
        <div style={{ fontSize: compact ? 32 : 38, fontWeight: 600, color: MUTED, letterSpacing: "-0.01em" }}>{t.analyzes}</div>
        <div style={{ fontSize: compact ? 54 : 66, fontWeight: 800, color: "white", letterSpacing: "-0.035em", lineHeight: 1.05 }}>{props.speaker}</div>
      </div>
    </div>
  );
};

/** The words grouped into caption lines of a comfortable length. */
function captionLines(words: AnalizaWord[]): AnalizaWord[][] {
  const lines: AnalizaWord[][] = [];
  let line: AnalizaWord[] = [];
  let chars = 0;
  for (const word of words) {
    const gap = line.length > 0 ? word.from - line[line.length - 1].to : 0;
    // A new line when the last one is full, after a pause, or once a
    // sentence has ended.
    const ended = line.length > 0 && /[.!?…]$/.test(line[line.length - 1].w);
    if (line.length > 0 && (chars + word.w.length > 26 || gap > 0.6 || ended)) {
      lines.push(line);
      line = [];
      chars = 0;
    }
    line.push(word);
    chars += word.w.length + 1;
  }
  if (line.length) lines.push(line);
  return lines;
}

const Captions: React.FC<{ props: AnalizaProps; seconds: number; shift: number }> = ({ props, seconds, shift }) => {
  const lines = React.useMemo(() => captionLines(props.words), [props.words]);
  // The line being said, or the last one said.
  let current = lines.findIndex((line) => seconds < line[line.length - 1].to + 0.25);
  if (current === -1) current = lines.length - 1;
  const line = lines[current] ?? [];
  if (line.length === 0 || seconds < line[0].from - 0.4) return null;
  return (
    <div style={{ position: "absolute", top: 1010 + shift, left: 50, right: 50, height: 190, display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "wrap", columnGap: 16, rowGap: 6, fontFamily: font, fontSize: 60, fontWeight: 800, letterSpacing: "-0.03em", textAlign: "center" }}>
      {line.map((word, index) => {
        const said = seconds >= word.from;
        const pop = word.filler && said ? interpolate(seconds - word.from, [0, 0.12, 0.3], [1, 1.18, 1], clamp) : 1;
        return (
          <span
            key={index}
            style={{
              color: word.filler && said ? "#1a0b14" : said ? "white" : "rgba(255,255,255,0.32)",
              background: word.filler && said ? PINK : "transparent",
              borderRadius: 16,
              padding: word.filler && said ? "0 14px" : 0,
              transform: `scale(${pop})`,
              display: "inline-block",
            }}
          >
            {word.w}
          </span>
        );
      })}
    </div>
  );
};

const Meter: React.FC<{ left: number; shift: number; label: string; value: string; unit?: string; color: string; bump?: number; children?: React.ReactNode }> = ({ left, shift, label, value, unit, color, bump = 1, children }) => (
  <div style={{ position: "absolute", top: 1250 + shift, left, width: 320, height: 300, borderRadius: 40, background: CARD, padding: "30px 28px", boxSizing: "border-box", fontFamily: font }}>
    <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", color: MUTED }}>{label}</div>
    <div style={{ marginTop: 14, fontSize: 104, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1, color, transform: `scale(${bump})`, transformOrigin: "left center", fontVariantNumeric: "tabular-nums" }}>{value}</div>
    {unit && <div style={{ marginTop: 8, fontSize: 26, fontWeight: 600, color: MUTED }}>{unit}</div>}
    {children}
  </div>
);

const Live: React.FC<{ props: AnalizaProps }> = ({ props }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seconds = frame / fps;
  const t = COPY[props.language];

  const spoken = props.words.filter((word) => word.from <= seconds);
  const fillersSoFar = spoken.filter((word, index, all) => word.filler && !(all[index - 1]?.filler && word.from - all[index - 1].to < 0.05));
  const lastFiller = fillersSoFar[fillersSoFar.length - 1];
  const pausesSoFar = props.longPauses.filter((at) => at + 2.2 <= seconds);
  // Pace so far, once there is enough speech for the figure to mean something.
  const wpm = seconds >= 6 ? Math.round(spoken.length / (seconds / 60)) : null;
  const paceColor = wpm === null ? "white" : wpm < 110 || wpm > 165 ? "#fbbf24" : "#34d399";
  const marker = wpm === null ? 0.5 : interpolate(wpm, [70, 220], [0, 1], clamp);
  const bump = (at: number | undefined) => (at === undefined ? 1 : interpolate(seconds - at, [0, 0.12, 0.35], [1, 1.22, 1], clamp));
  const enter = spring({ frame, fps, config: { damping: 200 } });
  const clipHeight = props.clipHeight ?? 620;
  const shift = clipHeight - 620;

  return (
    <AbsoluteFill style={{ opacity: enter }}>
      <Header props={props} />

      <div style={{ position: "absolute", top: 330, left: 40, width: 1000, height: clipHeight, borderRadius: 44, overflow: "hidden", background: "#000", boxShadow: "0 40px 120px -40px #4f46e5" }}>
        <OffthreadVideo src={staticFile(props.clip)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: props.clipPosition ?? "50% 50%" }} />
      </div>
      {/* How far into the clip. */}
      <div style={{ position: "absolute", top: 968 + shift, left: 60, width: 960, height: 8, borderRadius: 4, background: "rgba(255,255,255,0.1)" }}>
        <div style={{ width: `${Math.min(100, (seconds / props.duration) * 100)}%`, height: "100%", borderRadius: 4, background: VIOLET }} />
      </div>

      <Captions props={props} seconds={seconds} shift={shift} />

      <Meter left={40} shift={shift} label={t.pace} value={wpm === null ? "–" : String(wpm)} unit={t.perMin} color={paceColor}>
        <div style={{ position: "absolute", left: 28, right: 28, bottom: 30, height: 10, borderRadius: 5, background: "rgba(255,255,255,0.1)" }}>
          {/* The range Eloq treats as ideal: 110–165 words a minute. */}
          <div style={{ position: "absolute", left: `${((110 - 70) / 150) * 100}%`, width: `${((165 - 110) / 150) * 100}%`, top: 0, bottom: 0, borderRadius: 5, background: "rgba(52,211,153,0.45)" }} />
          {wpm !== null && <div style={{ position: "absolute", left: `calc(${marker * 100}% - 9px)`, top: -7, width: 18, height: 24, borderRadius: 9, background: "white" }} />}
        </div>
      </Meter>
      <Meter left={380} shift={shift} label={t.fillers} value={String(fillersSoFar.length)} unit={lastFiller ? undefined : t.fillersUnit} color={fillersSoFar.length ? PINK : "white"} bump={bump(lastFiller?.from)}>
        {lastFiller && (
          <div style={{ marginTop: 8, fontSize: 28, fontWeight: 700, color: PINK, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            «{lastFiller.w.replace(/[.,;:!?¿¡]/g, "")}»
          </div>
        )}
      </Meter>
      <Meter left={720} shift={shift} label={t.silences} value={String(pausesSoFar.length)} unit={t.silencesUnit} color={pausesSoFar.length ? "#fb923c" : "white"} bump={bump(pausesSoFar.length ? pausesSoFar[pausesSoFar.length - 1] + 2.2 : undefined)} />

      <div style={{ position: "absolute", top: 1640 + shift, left: 0, right: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 22, fontFamily: font, fontSize: 34, fontWeight: 600, color: MUTED }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, height: 50 }}>
          {Array.from({ length: 7 }, (_, index) => (
            <div key={index} style={{ width: 8, borderRadius: 4, background: VIOLET, height: 14 + 34 * Math.abs(Math.sin(frame / 5 + index * 1.3)) }} />
          ))}
        </div>
        {t.listening}
      </div>
    </AbsoluteFill>
  );
};

const Result: React.FC<{ props: AnalizaProps }> = ({ props }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = COPY[props.language];
  const r = props.result;
  const color = scoreColor(r.score);
  const fade = interpolate(frame, [0, 10], [0, 1], clamp);
  const fill = interpolate(frame, [8, 8 + 1.3 * fps], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const SIZE = 440;
  const STROKE = 32;
  const radius = (SIZE - STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const appear = (at: number) => spring({ frame: frame - at * fps, fps, config: { damping: 18, stiffness: 140 } });

  return (
    <AbsoluteFill style={{ opacity: fade }}>
      <Backdrop />
      <Header props={props} compact />

      <div style={{ position: "absolute", top: 300, left: (1080 - SIZE) / 2, width: SIZE, height: SIZE, borderRadius: "50%", boxShadow: `0 0 160px -20px ${color}90` }}>
        <svg width={SIZE} height={SIZE} style={{ transform: "rotate(-90deg)" }}>
          <circle cx={SIZE / 2} cy={SIZE / 2} r={radius} fill="none" stroke="#1f1f25" strokeWidth={STROKE} />
          <circle cx={SIZE / 2} cy={SIZE / 2} r={radius} fill="none" stroke={color} strokeWidth={STROKE} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - (r.score / 100) * fill)} />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: font }}>
          <div style={{ fontSize: 170, fontWeight: 800, letterSpacing: "-0.05em", lineHeight: 1, color, fontVariantNumeric: "tabular-nums" }}>{Math.round(r.score * fill)}</div>
          <div style={{ fontSize: 30, fontWeight: 600, color: MUTED }}>{t.outOf}</div>
        </div>
      </div>

      <div style={{ position: "absolute", top: 780, left: 40, right: 40, textAlign: "center", fontFamily: font, opacity: appear(1.3), transform: `translateY(${(1 - appear(1.3)) * 20}px)` }}>
        <div style={{ fontSize: 76, fontWeight: 800, letterSpacing: "-0.035em", color: "white" }}>{r.label}</div>
        <div style={{ marginTop: 6, fontSize: 34, fontWeight: 600, color: MUTED }}>{t.summary(r.wordsPerMinute, r.fillerTotal)}</div>
      </div>

      {[
        { title: t.best, value: r.best, tint: "34,197,94", text: "#4ade80", left: 40 },
        { title: t.worst, value: r.worst, tint: "245,158,11", text: "#fbbf24", left: 550 },
      ].map((card, index) => {
        const p = appear(1.9 + index * 0.18);
        return (
          <div key={card.title} style={{ position: "absolute", top: 960, left: card.left, width: 490, height: 170, borderRadius: 40, background: `rgba(${card.tint},0.13)`, padding: "28px 32px", boxSizing: "border-box", fontFamily: font, opacity: p, transform: `scale(${0.9 + 0.1 * p})` }}>
            <div style={{ fontSize: 26, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em", color: card.text }}>{card.title}</div>
            <div style={{ marginTop: 10, fontSize: 42, fontWeight: 800, letterSpacing: "-0.02em", color: "white", lineHeight: 1.1 }}>{card.value}</div>
          </div>
        );
      })}

      <div style={{ position: "absolute", top: 1160, left: 40, width: 1000, borderRadius: 40, background: CARD, padding: "34px 36px", boxSizing: "border-box", fontFamily: font, opacity: appear(2.4) }}>
        <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: MUTED, marginBottom: 22 }}>{t.skills}</div>
        {r.skills.map((skill, index) => {
          const grow = interpolate(frame, [(2.5 + index * 0.12) * fps, (3.2 + index * 0.12) * fps], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
          return (
            <div key={skill.label} style={{ display: "flex", alignItems: "center", gap: 22, margin: "19px 0", fontSize: 32, fontWeight: 600, color: "white" }}>
              <div style={{ width: 340, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{skill.label}</div>
              <div style={{ flex: 1, height: 18, borderRadius: 9, background: "#27272a", overflow: "hidden" }}>
                <div style={{ width: `${Math.max(3, skill.score) * grow}%`, height: "100%", borderRadius: 9, background: BAR_COLORS[index % BAR_COLORS.length] }} />
              </div>
              <div style={{ width: 70, textAlign: "right", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{Math.round(skill.score * grow)}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Cta: React.FC<{ props: AnalizaProps }> = ({ props }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = COPY[props.language];
  const p = spring({ frame, fps, config: { damping: 16, stiffness: 150 } });
  return (
    <AbsoluteFill style={{ opacity: interpolate(frame, [0, 8], [0, 1], clamp) }}>
      <Backdrop />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", fontFamily: font, textAlign: "center" }}>
        <div style={{ transform: `scale(${0.8 + 0.2 * p})` }}>
          <EloqMark size={220} />
        </div>
        <div style={{ marginTop: 50, fontSize: 92, fontWeight: 800, letterSpacing: "-0.04em", color: "white", lineHeight: 1.05, padding: "0 60px" }}>{t.ctaTitle}</div>
        <div style={{ marginTop: 26, fontSize: 46, fontWeight: 700, color: VIOLET }}>{t.ctaLine}</div>
        <div style={{ marginTop: 60, fontSize: 40, fontWeight: 700, color: "#0f0a1f", background: "white", borderRadius: 999, padding: "20px 46px" }}>eloq-oral.com</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Analiza: React.FC<AnalizaProps> = (props) => {
  const { fps } = useVideoConfig();
  const clipFrames = Math.round(props.duration * fps);
  const resultFrames = Math.round(RESULT_SECONDS * fps);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Backdrop />
      <Sequence durationInFrames={clipFrames + 10}>
        <Live props={props} />
      </Sequence>
      <Sequence from={clipFrames} durationInFrames={resultFrames + 10}>
        <Result props={props} />
      </Sequence>
      <Sequence from={clipFrames + resultFrames}>
        <Cta props={props} />
      </Sequence>
    </AbsoluteFill>
  );
};
