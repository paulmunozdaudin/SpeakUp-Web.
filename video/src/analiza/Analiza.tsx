import React from "react";
import {
  AbsoluteFill,
  Audio,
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
  /** The language of the video's own words (labels, the character's line),
   *  when it is not the language of the clip — a speech in English shown to
   *  a Spanish audience. */
  ui?: "es" | "fr" | "en";
  /** Seconds of the clip. */
  duration: number;
  /** Height of the clip's frame (it is 1000 wide). 620 suits 16:9 footage;
   *  go taller for square or vertical clips — everything below moves down. */
  clipHeight?: number;
  /** Which part of the clip stays in view when it is cropped to the frame
   *  (CSS object-position), e.g. "50% 15%" to keep a face near the top. */
  clipPosition?: string;
  /** What the clip is — it changes the wording ("el discurso de…" or "la
   *  entrevista de…"). A speech unless said otherwise. */
  piece?: "speech" | "interview";
  /** The little character that pops up under the clip while it is already
   *  playing, to say whose speech is being analysed. On unless set to false. */
  intro?: boolean;
  /** How long the character stays (3.2 s if not given); the live figures
   *  take its place when it leaves. */
  introSeconds?: number;
  /** A recorded voice saying the line, as a path under public/. It plays
   *  over the clip, so it is optional: the line is written in the bubble. */
  introVoice?: string;
  /** Every silence the voice detector found: when it starts, how long. */
  pauses?: { at: number; seconds: number }[];
  /** How loud the voice is, 0–1, twenty values a second. */
  levels?: number[];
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
const INTRO_SECONDS = 3.2;
const LEVELS_PER_SECOND = 20;
const introSeconds = (props: AnalizaProps) => (props.intro === false ? 0 : props.introSeconds ?? INTRO_SECONDS);
// The video opens straight on the speech: the clip is the hook.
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
    introLines: { speech: ["Analizando con Eloq", "el discurso de"], interview: ["Analizando con Eloq", "la entrevista de"] },
    live: "Analizando", wordsSaid: "Palabras", longestPause: "Pausa más larga", talking: "Tiempo hablando",
    pace: "Ritmo", perMin: "palabras/min", fillers: "Muletillas", fillersUnit: "detectadas", silences: "Silencios", silencesUnit: "de más de 2 s",
    listening: { speech: "Analizando el discurso", interview: "Analizando la entrevista" }, outOf: "de 100", best: "Su punto fuerte", worst: "A mejorar",
    skills: "Sus habilidades", summary: (wpm: number, f: number) => `${wpm} palabras/min · ${f} ${f === 1 ? "muletilla" : "muletillas"}`,
    ctaTitle: "¿Y tú cómo hablas?", ctaLine: "Analízate gratis con Eloq",
    paceWord: { slow: "Lento", ideal: "Ideal", fast: "Rápido" },
  },
  fr: {
    analyzes: "Eloq analyse",
    introLines: { speech: ["On analyse avec Eloq", "le discours de"], interview: ["On analyse avec Eloq", "l'interview de"] },
    live: "Analyse en cours", wordsSaid: "Mots", longestPause: "Plus longue pause", talking: "Temps de parole",
    pace: "Rythme", perMin: "mots/min", fillers: "Tics", fillersUnit: "détectés", silences: "Silences", silencesUnit: "de plus de 2 s",
    listening: { speech: "Analyse du discours", interview: "Analyse de l'interview" }, outOf: "sur 100", best: "Son point fort", worst: "À améliorer",
    skills: "Ses compétences", summary: (wpm: number, f: number) => `${wpm} mots/min · ${f} ${f === 1 ? "tic de langage" : "tics de langage"}`,
    ctaTitle: "Et toi, tu parles comment ?", ctaLine: "Analyse-toi gratuitement avec Eloq",
    paceWord: { slow: "Lent", ideal: "Idéal", fast: "Rapide" },
  },
  en: {
    analyzes: "Eloq analyses",
    introLines: { speech: ["Analysing with Eloq", "the speech by"], interview: ["Analysing with Eloq", "the interview with"] },
    live: "Analysing", wordsSaid: "Words", longestPause: "Longest pause", talking: "Time speaking",
    pace: "Pace", perMin: "words/min", fillers: "Fillers", fillersUnit: "detected", silences: "Silences", silencesUnit: "over 2 s",
    listening: { speech: "Analysing the speech", interview: "Analysing the interview" }, outOf: "out of 100", best: "Strength", worst: "To improve",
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
  const t = COPY[props.ui ?? props.language];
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
    <div style={{ position: "absolute", top: 905 + shift, left: 50, right: 50, height: 150, display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "wrap", columnGap: 15, rowGap: 4, fontFamily: font, fontSize: 56, fontWeight: 800, letterSpacing: "-0.03em", textAlign: "center" }}>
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

const Meter: React.FC<{ left: number; top: number; label: string; value: string; unit?: string; color: string; bump?: number; enter: number; children?: React.ReactNode }> = ({ left, top, label, value, unit, color, bump = 1, enter, children }) => (
  <div style={{ position: "absolute", top, left, width: 320, height: 230, borderRadius: 36, background: CARD, padding: "24px 26px", boxSizing: "border-box", fontFamily: font, opacity: enter, transform: `translateY(${(1 - enter) * 40}px)` }}>
    <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", color: MUTED }}>{label}</div>
    <div style={{ marginTop: 8, fontSize: 88, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1, color, transform: `scale(${bump})`, transformOrigin: "left center", fontVariantNumeric: "tabular-nums" }}>{value}</div>
    {unit && <div style={{ marginTop: 6, fontSize: 24, fontWeight: 600, color: MUTED }}>{unit}</div>}
    {children}
  </div>
);

const SmallMeter: React.FC<{ left: number; top: number; label: string; value: string; unit?: string; color?: string; enter: number }> = ({ left, top, label, value, unit, color = "white", enter }) => (
  <div style={{ position: "absolute", top, left, width: 320, height: 140, borderRadius: 32, background: CARD, padding: "20px 26px", boxSizing: "border-box", fontFamily: font, opacity: enter, transform: `translateY(${(1 - enter) * 40}px)` }}>
    <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: MUTED, whiteSpace: "nowrap" }}>{label}</div>
    <div style={{ marginTop: 6, display: "flex", alignItems: "baseline", gap: 10 }}>
      <div style={{ fontSize: 62, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1, color, fontVariantNumeric: "tabular-nums" }}>{value}</div>
      {unit && <div style={{ fontSize: 30, fontWeight: 700, color: MUTED }}>{unit}</div>}
    </div>
  </div>
);

/** The clip's voice as bars: what has been heard is lit, the bar being said
 *  is white. Doubles as the progress bar. Falls back to a plain bar when the
 *  props carry no loudness. */
const Voice: React.FC<{ props: AnalizaProps; seconds: number; top: number }> = ({ props, seconds, top }) => {
  const BARS = 80;
  const levels = props.levels;
  const progress = Math.min(1, seconds / props.duration);
  if (!levels || levels.length === 0) {
    return (
      <div style={{ position: "absolute", top: top + 24, left: 60, width: 960, height: 8, borderRadius: 4, background: "rgba(255,255,255,0.1)" }}>
        <div style={{ width: `${progress * 100}%`, height: "100%", borderRadius: 4, background: VIOLET }} />
      </div>
    );
  }
  const per = levels.length / BARS;
  return (
    <div style={{ position: "absolute", top, left: 60, width: 960, height: 56, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      {Array.from({ length: BARS }, (_, index) => {
        const slice = levels.slice(Math.floor(index * per), Math.max(Math.floor(index * per) + 1, Math.floor((index + 1) * per)));
        const level = Math.max(...slice);
        const position = (index + 0.5) / BARS;
        const now = Math.abs(position - progress) < 0.5 / BARS;
        const heard = position <= progress;
        return <div key={index} style={{ width: 7, height: 6 + 50 * level, borderRadius: 4, background: now ? "white" : heard ? VIOLET : "rgba(255,255,255,0.14)" }} />;
      })}
    </div>
  );
};

// ── The character that says what is going on ────────────────────────────────
const INK = "#16132b";
const BODY = "#a996fb";

/** Eloq's little analyst: a rounded figure wearing headphones, with the
 *  logo on its chest. (x, y) is where its feet stand; `mouth` 0–1 opens it. */
const Mascot: React.FC<{ x: number; y: number; scale: number; mouth: number; blink: boolean; tilt: number; wave: number }> = ({ x, y, scale, mouth, blink, tilt, wave }) => (
  <div style={{ position: "absolute", left: x - 90, top: y - 400, width: 180, height: 400, transformOrigin: "50% 100%", transform: `scale(${scale}) rotate(${tilt}deg)` }}>
    <svg viewBox="0 0 180 400" width="180" height="400" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="mascot-shade" x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#1e1b4b" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <ellipse cx="90" cy="396" rx="78" ry="10" fill="rgba(0,0,0,0.4)" />
      {/* The arms, behind the body: one rests, the other waves. */}
      <g transform="rotate(14 30 196)">
        <rect x="10" y="180" width="34" height="120" rx="17" fill={BODY} />
        <rect x="10" y="180" width="34" height="120" rx="17" fill="url(#mascot-shade)" opacity="0.35" />
      </g>
      <g transform={`rotate(${34 + wave * 30} 152 204)`}>
        <rect x="135" y="72" width="34" height="140" rx="17" fill={BODY} />
        <rect x="135" y="72" width="34" height="140" rx="17" fill="url(#mascot-shade)" opacity="0.35" />
      </g>
      <rect x="24" y="128" width="132" height="266" rx="62" fill={BODY} />
      <rect x="24" y="128" width="132" height="266" rx="62" fill="url(#mascot-shade)" opacity="0.35" />
      {/* Eloq's mark on the chest. */}
      <g transform="translate(62 222)">
        <rect width="56" height="56" rx="17" fill="#0f0a1f" />
        {[19, 12.5].map((r) => (
          <circle key={r} cx="28" cy="28" r={r} fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="2.4" />
        ))}
        <circle cx="28" cy="28" r="5.5" fill="none" stroke={BODY} strokeWidth="3" />
      </g>
      <circle cx="90" cy="68" r="62" fill={BODY} />
      <circle cx="90" cy="68" r="62" fill="url(#mascot-shade)" opacity="0.2" />
      {/* Headphones: it is listening. */}
      <path d="M 22 66 A 68 68 0 0 1 158 66" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
      <rect x="6" y="48" width="28" height="50" rx="13" fill={INK} />
      <rect x="146" y="48" width="28" height="50" rx="13" fill={INK} />
      {blink ? (
        <>
          <rect x="59" y="60" width="18" height="5" rx="2.5" fill={INK} />
          <rect x="103" y="60" width="18" height="5" rx="2.5" fill={INK} />
        </>
      ) : (
        <>
          <circle cx="68" cy="62" r="8.5" fill={INK} />
          <circle cx="112" cy="62" r="8.5" fill={INK} />
          <circle cx="71" cy="59" r="2.6" fill="#fff" />
          <circle cx="115" cy="59" r="2.6" fill="#fff" />
        </>
      )}
      <ellipse cx="90" cy="93" rx={11 + mouth * 5} ry={3 + mouth * 10} fill={INK} />
    </svg>
  </div>
);

/** Under the clip, while it already plays: the character pops up and says
 *  whose speech this is, then makes room for the live figures. */
const Intro: React.FC<{ props: AnalizaProps; seconds: number; top: number }> = ({ props, seconds: total, top }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const copy = COPY[props.ui ?? props.language];
  // The line is timed for 3.2 s; a longer stay stretches the talking.
  const stretch = Math.max(0.6, (total - 1.4) / (INTRO_SECONDS - 1.4));
  const at = (base: number) => 0.4 + (base - 0.4) * stretch;
  const pop = (when: number, damping = 11, stiffness = 190) => spring({ frame: frame - when * fps, fps, config: { damping, stiffness, mass: 0.7 } });

  const lines = copy.introLines[props.piece ?? "speech"].map((line) => line.split(" "));
  const count = lines.flat().length;
  const wordAt = (index: number) => at(0.5 + (index / count) * 1.1);
  const nameAt = at(1.75);
  const talking = (t >= at(0.5) && t < at(1.65)) || (t >= nameAt && t < nameAt + 0.5 * stretch);
  const mouth = talking ? 0.25 + 0.75 * Math.abs(Math.sin(t * 15)) : 0.12;
  const name = props.speaker.toUpperCase();
  const nameSize = Math.round(Math.min(124, 860 / Math.max(1, name.length)));
  const namePop = pop(nameAt, 9, 220);
  const hop = Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - nameAt) / 0.4)) * Math.PI)) * 34;
  const arrive = pop(0.1, 12, 150);
  const bubble = pop(0.36, 12, 170);
  const leave = interpolate(t, [total - 0.32, total], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const blink = t > 0.95 && t < 1.05;
  if (t >= total) return null;

  let seen = 0;
  return (
    <div style={{ position: "absolute", top, left: 0, width: 1080, height: 600, fontFamily: font, opacity: 1 - leave }}>
      <div style={{ position: "absolute", left: -40, top: 470, width: 480, height: 150, borderRadius: "50%", background: "radial-gradient(closest-side, rgba(139,124,248,0.4), rgba(139,124,248,0))", opacity: Math.max(0, Math.min(1, arrive)) }} />

      <div style={{ position: "absolute", left: 372, top: 36, width: 668, transformOrigin: "0% 40%", transform: `scale(${bubble * (1 - leave * 0.3)})`, opacity: Math.min(1, bubble * 1.4) }}>
        {/* The tail, pointing at the character. */}
        <div style={{ position: "absolute", left: -40, top: 96, width: 0, height: 0, borderTop: "30px solid transparent", borderBottom: "30px solid transparent", borderRight: "44px solid white" }} />
        <div style={{ background: "white", borderRadius: 52, padding: "38px 26px 40px", textAlign: "center", boxShadow: "0 40px 120px -30px rgba(79,70,229,0.9)" }}>
          {lines.map((line, row) => (
            <div key={row} style={{ fontSize: 54, fontWeight: 800, letterSpacing: "-0.035em", lineHeight: 1.18, color: INK }}>
              {line.map((word) => {
                const index = seen++;
                const p = pop(wordAt(index), 14, 220);
                return (
                  <span key={index} style={{ display: "inline-block", margin: "0 7px", opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 22}px)`, color: word === "Eloq" ? "#6d5df6" : INK }}>
                    {word}
                  </span>
                );
              })}
            </div>
          ))}
          <div style={{ marginTop: 18, height: nameSize * 1.24, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ fontSize: nameSize, fontWeight: 900, letterSpacing: "-0.045em", lineHeight: 1, whiteSpace: "nowrap", color: "white", background: "linear-gradient(120deg, #7c6cf9, #4f46e5)", borderRadius: 30, padding: "10px 32px 14px", opacity: Math.min(1, namePop * 2), transform: `scale(${0.4 + 0.6 * namePop}) rotate(${(1 - namePop) * -5}deg)` }}>
              {name}
            </div>
          </div>
        </div>
      </div>

      <Mascot x={196} y={580 - hop + (1 - arrive) * 900 + leave * 800} scale={1.3 * (1 + Math.sin(t * 3) * 0.008)} mouth={mouth} blink={blink} tilt={Math.sin(t * 2.2) * 1.6} wave={talking ? 0.5 + 0.5 * Math.sin(t * 9) : interpolate(namePop, [0, 1], [0, 0.3])} />
    </div>
  );
};

const Live: React.FC<{ props: AnalizaProps }> = ({ props }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seconds = frame / fps;
  const t = COPY[props.ui ?? props.language];
  const intro = introSeconds(props);

  const spoken = props.words.filter((word) => word.from <= seconds);
  const fillersSoFar = spoken.filter((word, index, all) => word.filler && !(all[index - 1]?.filler && word.from - all[index - 1].to < 0.05));
  const lastFiller = fillersSoFar[fillersSoFar.length - 1];
  const pausesSoFar = props.longPauses.filter((at) => at + 2.2 <= seconds);
  // Pace so far, once there is enough speech for the figure to mean something.
  const wpm = seconds >= 5 ? Math.round(spoken.length / (seconds / 60)) : null;
  const paceColor = wpm === null ? "white" : wpm < 110 || wpm > 165 ? "#fbbf24" : "#34d399";
  const marker = wpm === null ? 0.5 : interpolate(wpm, [70, 220], [0, 1], clamp);
  const bump = (at: number | undefined) => (at === undefined ? 1 : interpolate(seconds - at, [0, 0.12, 0.35], [1, 1.22, 1], clamp));

  // Silences as they happen: the detector's own when the props carry them,
  // otherwise the gaps between words.
  const silences = React.useMemo(
    () =>
      props.pauses ??
      props.words.slice(1).flatMap((word, index) => (word.from - props.words[index].to > 0.35 ? [{ at: props.words[index].to, seconds: word.from - props.words[index].to }] : [])),
    [props.pauses, props.words],
  );
  const heard = silences.filter((pause) => pause.at < seconds).map((pause) => Math.min(pause.seconds, seconds - pause.at));
  const longest = heard.length ? Math.max(...heard) : 0;
  const lead = Math.min(seconds, props.words[0]?.from ?? 0);
  const quiet = lead + heard.reduce((sum, value) => sum + value, 0);
  const talkShare = seconds >= 2 ? Math.round(((seconds - quiet) / seconds) * 100) : null;
  const decimal = (value: number) => value.toFixed(1).replace(".", (props.ui ?? props.language) === "en" ? "." : ",");

  const clipHeight = props.clipHeight ?? 620;
  const shift = clipHeight - 620;
  const ROW1 = 1065 + shift;
  const ROW2 = ROW1 + 245;
  const STATUS = ROW2 + 162;
  const CHIPS = STATUS + 56;
  // The figures come in when the character leaves (at once if there is none).
  const enter = (index: number) => (intro === 0 ? 1 : spring({ frame: frame - (intro - 0.12 + index * 0.06) * fps, fps, config: { damping: 16, stiffness: 150 } }));
  const progress = Math.min(1, seconds / props.duration);

  return (
    <AbsoluteFill>
      {/* One line of branding: the clip is what opens the video. */}
      <div style={{ position: "absolute", top: 118, left: 44, right: 44, height: 70, display: "flex", alignItems: "center", gap: 18, fontFamily: font }}>
        <EloqMark size={66} />
        <div style={{ flex: 1, minWidth: 0, fontSize: 36, fontWeight: 600, color: MUTED, letterSpacing: "-0.02em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {t.analyzes} <span style={{ color: "white", fontWeight: 800, fontSize: 44 }}>{props.speaker}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 22px", borderRadius: 999, background: "rgba(239,68,68,0.16)", color: "#fca5a5", fontSize: 26, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase" }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, background: "#ef4444", opacity: 0.45 + 0.55 * Math.abs(Math.sin(frame / 9)) }} />
          {t.live}
        </div>
      </div>

      <div style={{ position: "absolute", top: 205, left: 40, width: 1000, height: clipHeight, borderRadius: 44, overflow: "hidden", background: "#000", boxShadow: "0 40px 120px -40px #4f46e5" }}>
        <OffthreadVideo src={staticFile(props.clip)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: props.clipPosition ?? "50% 50%" }} />
      </div>

      <Voice props={props} seconds={seconds} top={842 + shift} />
      <Captions props={props} seconds={seconds} shift={shift} />

      {intro > 0 && <Intro props={props} seconds={intro} top={ROW1} />}

      <Meter left={40} top={ROW1} enter={enter(0)} label={t.pace} value={wpm === null ? "–" : String(wpm)} unit={t.perMin} color={paceColor}>
        <div style={{ position: "absolute", left: 26, right: 26, bottom: 24, height: 10, borderRadius: 5, background: "rgba(255,255,255,0.1)" }}>
          {/* The range Eloq treats as ideal: 110–165 words a minute. */}
          <div style={{ position: "absolute", left: `${((110 - 70) / 150) * 100}%`, width: `${((165 - 110) / 150) * 100}%`, top: 0, bottom: 0, borderRadius: 5, background: "rgba(52,211,153,0.45)" }} />
          {wpm !== null && <div style={{ position: "absolute", left: `calc(${marker * 100}% - 9px)`, top: -7, width: 18, height: 24, borderRadius: 9, background: "white" }} />}
        </div>
      </Meter>
      <Meter left={380} top={ROW1} enter={enter(1)} label={t.fillers} value={String(fillersSoFar.length)} unit={lastFiller ? undefined : t.fillersUnit} color={fillersSoFar.length ? PINK : "white"} bump={bump(lastFiller?.from)}>
        {lastFiller && (
          <div style={{ marginTop: 6, fontSize: 28, fontWeight: 700, color: PINK, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            «{lastFiller.w.replace(/[.,;:!?¿¡]/g, "")}»
          </div>
        )}
      </Meter>
      <Meter left={720} top={ROW1} enter={enter(2)} label={t.silences} value={String(pausesSoFar.length)} unit={t.silencesUnit} color={pausesSoFar.length ? "#fb923c" : "white"} bump={bump(pausesSoFar.length ? pausesSoFar[pausesSoFar.length - 1] + 2.2 : undefined)} />

      <SmallMeter left={40} top={ROW2} enter={enter(3)} label={t.wordsSaid} value={String(spoken.length)} color="#38bdf8" />
      <SmallMeter left={380} top={ROW2} enter={enter(4)} label={t.longestPause} value={decimal(longest)} unit="s" color={longest >= 2.2 ? "#fb923c" : "white"} />
      <SmallMeter left={720} top={ROW2} enter={enter(5)} label={t.talking} value={talkShare === null ? "–" : String(talkShare)} unit="%" color="#34d399" />

      {/* What the score will be made of, filling up as the speech goes on. */}
      <div style={{ opacity: enter(6) }}>
        <div style={{ position: "absolute", top: STATUS, left: 44, right: 44, height: 44, display: "flex", alignItems: "center", gap: 16, fontFamily: font, fontSize: 28, fontWeight: 700, color: MUTED }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, height: 40 }}>
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} style={{ width: 7, borderRadius: 4, background: VIOLET, height: 10 + 28 * Math.abs(Math.sin(frame / 5 + index * 1.3)) }} />
            ))}
          </div>
          <div style={{ flex: 1 }}>{t.listening[props.piece ?? "speech"]}</div>
          <div style={{ color: "white", fontVariantNumeric: "tabular-nums" }}>{Math.round(progress * 100)} %</div>
        </div>
        {props.result.skills.slice(0, 6).map((skill, index) => {
          const SIZE = 34;
          const r = 13;
          const c = 2 * Math.PI * r;
          return (
            <div key={skill.label} style={{ position: "absolute", top: CHIPS + Math.floor(index / 3) * 68, left: 40 + (index % 3) * 340, width: 320, height: 58, borderRadius: 29, background: CARD, display: "flex", alignItems: "center", gap: 12, padding: "0 16px", boxSizing: "border-box", fontFamily: font }}>
              <svg width={SIZE} height={SIZE} style={{ transform: "rotate(-90deg)", flex: "none" }}>
                <circle cx={SIZE / 2} cy={SIZE / 2} r={r} fill="none" stroke="#2a2a31" strokeWidth="5" />
                <circle cx={SIZE / 2} cy={SIZE / 2} r={r} fill="none" stroke={BAR_COLORS[index % BAR_COLORS.length]} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - progress)} />
              </svg>
              <div style={{ fontSize: skill.label.length > 16 ? 21 : 25, fontWeight: 700, color: "white", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{skill.label}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Result: React.FC<{ props: AnalizaProps }> = ({ props }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = COPY[props.ui ?? props.language];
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
  const t = COPY[props.ui ?? props.language];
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
        {introSeconds(props) > 0 && <Audio src={staticFile("sfx/analiza-intro.wav")} volume={0.5} />}
        {introSeconds(props) > 0 && props.introVoice && <Audio src={staticFile(props.introVoice)} />}
      </Sequence>
      <Sequence from={clipFrames} durationInFrames={resultFrames + 10}>
        <Result props={props} />
      </Sequence>
      {/* The score counting up and landing, the cards, the bars, the ending. */}
      <Sequence from={clipFrames}>
        <Audio src={staticFile("sfx/analiza-result.wav")} volume={0.85} />
      </Sequence>
      <Sequence from={clipFrames + resultFrames}>
        <Cta props={props} />
      </Sequence>
    </AbsoluteFill>
  );
};
