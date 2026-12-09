"use client";

import { useEffect, useRef } from "react";

/**
 * The "Look at me" hologram: a face made of points of light, drawn on a
 * canvas in pseudo-3D. It breathes, blinks and turns its head towards the
 * speaker; with their attention it glows, without it it dims and glitches.
 * Deliberately abstract — a hologram, not a person.
 */

interface Point {
  x: number;
  y: number;
  z: number;
  /** Extra brightness for features (eyes, brows, lips). */
  b: number;
  row: number;
  /** Hue shift (hair and clothes read apart from the skin) and opacity. */
  h: number;
  a: number;
}

/** What makes each character's hologram its own: the shape of the face,
 *  the hair, facial hair and what they wear. */
export interface HologramShape {
  /** Head width and height (1 = average). */
  width: number;
  height: number;
  /** How much the jaw narrows towards the chin (0 square … 1 pointed). */
  jaw: number;
  nose: number;
  hair: "none" | "receding" | "bob" | "short" | "curly" | "long";
  beard: boolean;
  /** Bigger, rounder eyes (friendlier) vs. narrower ones (stern). */
  eyeOpen: number;
  clothes: "cardigan" | "blazer" | "tee" | "sweater";
}

export const DEFAULT_SHAPE: HologramShape = {
  width: 1,
  height: 1,
  jaw: 0.5,
  nose: 1,
  hair: "short",
  beard: false,
  eyeOpen: 1,
  clothes: "sweater",
};

const gauss = (dx: number, dy: number, sx: number, sy: number) => Math.exp(-((dx * dx) / sx + (dy * dy) / sy));
/** Deterministic noise, so the hair has the same texture every frame. */
const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const rowOf = (y: number) => Math.round(((1.1 - y) / 3.1) * 80);

/** Built once: the head, hair, neck and shoulders as points. */
function buildFace(shape: HologramShape): { surface: Point[]; eyes: { x: number; y: number; z: number }[] } {
  const surface: Point[] = [];
  const W = 0.74 * shape.width;
  const Hh = 1.1 * shape.height;
  /** Head half-width at height y (and its depth factor). */
  const headWidth = (y: number) => {
    let w = W * Math.sqrt(Math.max(0, 1 - (y / Hh) ** 2));
    const chinStart = -0.35 * shape.height;
    if (y < chinStart) {
      const k = Math.max(0, (y - -Hh) / (chinStart - -Hh));
      w *= 1 - shape.jaw * 0.55 * (1 - k);
    }
    return w;
  };

  // Face and skull.
  const ROWS = 58;
  for (let r = 0; r < ROWS; r++) {
    const y = (Hh - 0.02) - (r / (ROWS - 1)) * (2 * Hh - 0.04);
    const w = headWidth(y);
    if (w < 0.04) continue;
    const cols = Math.max(6, Math.round(w * 62));
    for (let c = 0; c <= cols; c++) {
      const theta = (-0.62 + (c / cols) * 1.24) * Math.PI; // ±112°
      const x = Math.sin(theta) * w;
      let z = Math.cos(theta) * w * 0.86;
      let b = 0;
      if (z > 0) {
        z += 0.21 * shape.nose * gauss(x, y + 0.06, 0.006 * shape.nose, 0.05) * (y > -0.3 && y < 0.2 ? 1 : 0.3);
        z -= 0.07 * gauss(Math.abs(x) - 0.27, y - 0.13, 0.014, 0.007);
        const brow = gauss(Math.abs(x) - 0.27, y - 0.27, 0.02, 0.0012);
        z += 0.035 * brow;
        b += brow * 0.9;
        const lips = gauss(x, y + 0.44, 0.022, 0.0016);
        z += 0.05 * lips;
        b += lips * 0.7;
        z += 0.03 * gauss(Math.abs(x) - 0.38, y + 0.12, 0.02, 0.02);
        z += 0.04 * gauss(x, y + 0.82 * shape.height, 0.03, 0.01);
      }
      surface.push({ x, y, z, b, row: rowOf(y), h: 0, a: 1 });
    }
  }

  // Ears.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const y = 0.05 + Math.sin(a) * 0.17;
      const x = side * (headWidth(0.05) + 0.03 + Math.max(0, Math.cos(a)) * 0.05);
      surface.push({ x, y, z: -0.02 + Math.cos(a) * 0.05, b: 0.3, row: rowOf(y), h: 0, a: 0.9 });
    }
  }

  // Hair: points on a shell just outside the skull, where the style says.
  const hairAt = (x: number, y: number, z: number): boolean => {
    const front = z > 0.15;
    switch (shape.hair) {
      case "none":
        return false;
      case "receding": // sides and back only, above the ears
        return y > -0.05 && y < 0.62 && (Math.abs(x) > 0.5 || z < -0.1);
      case "short":
        return y > 0.5 || (!front && y > 0.05);
      case "bob":
        return y > 0.42 || (!front && y > -0.62) || (Math.abs(x) > 0.55 && y > -0.62);
      case "long":
        return y > 0.45 || (!front && y > -1.3) || (Math.abs(x) > 0.58 && y > -1.3);
      case "curly":
        return y > 0.4 || (!front && y > 0.0);
    }
  };
  if (shape.hair !== "none") {
    // Scattered (not on a grid) so it reads as hair, not stripes.
    const N = shape.hair === "long" ? 6000 : shape.hair === "bob" ? 5200 : 3400;
    for (let i = 0; i < N; i++) {
      const y = Hh + 0.14 - hash(i * 2 + 1) * (shape.hair === "long" ? 2.45 : 1.9);
      const theta = hash(i * 5 + 3) * Math.PI * 2;
      const base = Math.max(headWidth(Math.min(y, Hh - 0.02)), y < -0.3 ? 0.6 : 0.2);
      const n = hash(i * 7 + 11);
      const volume =
        shape.hair === "curly"
          ? 0.09 + 0.14 * Math.abs(Math.sin(theta * 6 + y * 10)) * n
          : shape.hair === "short"
            ? 0.04 + n * 0.06
            : 0.06 + n * 0.06;
      // Above the ears the hair follows the round skull, a little out.
      const top = Hh + volume;
      const r = y > 0 ? (W + volume) * Math.sqrt(Math.max(0, 1 - (y / top) ** 2)) : base + volume;
      if (y > top) continue;
      const x = Math.sin(theta) * r;
      const z = Math.cos(theta) * r * 0.9;
      if (!hairAt(x, y, z)) continue;
      // Hair below the chin falls behind the shoulders, not over the face.
      if (y < -0.4 && Math.abs(x) < 0.52 && z > -0.1) continue;
      surface.push({ x, y, z, b: 0.1, row: rowOf(y), h: 28, a: 0.8 });
    }
    if (shape.hair === "bob") {
      // A side-swept fringe across the forehead: a band, not a line.
      for (let i = 0; i < 520; i++) {
        const u = hash(i * 3 + 7);
        const x = -0.6 + u * 1.0;
        const y = 0.76 - u * 0.26 + (hash(i * 13) - 0.5) * 0.14;
        const zf = Math.sqrt(Math.max(0, headWidth(y) ** 2 - x * x)) * 0.86;
        surface.push({ x, y, z: zf + 0.05 + hash(i * 17) * 0.05, b: 0.15, row: rowOf(y), h: 28, a: 0.85 });
      }
    }
    if (shape.hair === "short") {
      // A quiff at the front.
      for (let i = 0; i < 260; i++) {
        const x = (hash(i * 3) - 0.5) * 0.85;
        const y = 0.74 + hash(i * 7) * 0.26;
        const zf = Math.sqrt(Math.max(0, headWidth(Math.min(y, Hh - 0.05)) ** 2 - x * x)) * 0.86;
        surface.push({ x, y, z: zf + 0.06 + hash(i * 11) * 0.1, b: 0.2, row: rowOf(y), h: 28, a: 0.9 });
      }
    }
  }

  // Beard: points just off the jaw and around the mouth.
  if (shape.beard) {
    for (let i = 0; i < 900; i++) {
      const y = -0.25 - hash(i * 5) * (Hh - 0.25);
      const w = headWidth(y);
      const theta = (hash(i * 13) - 0.5) * 1.5;
      const x = Math.sin(theta) * w;
      if (Math.abs(x) < 0.17 && y > -0.52 && y < -0.38) continue; // keep the mouth clear
      const z = Math.cos(theta) * w * 0.86 + 0.06 + hash(i * 17) * 0.04;
      surface.push({ x, y, z, b: 0.2, row: rowOf(y), h: 28, a: 0.9 });
    }
  }

  // Neck.
  for (let r = 0; r < 12; r++) {
    const y = -0.9 - r * 0.045;
    for (let c = 0; c < 22; c++) {
      const theta = (-0.5 + c / 21) * Math.PI;
      surface.push({ x: Math.sin(theta) * 0.3, y, z: Math.cos(theta) * 0.27 - 0.05, b: 0, row: rowOf(y), h: 0, a: 0.75 });
    }
  }

  // Shoulders and chest: the top of an ellipsoid, a little dimmer.
  const clothesHue = { cardigan: -40, blazer: 50, tee: 70, sweater: 35 }[shape.clothes];
  for (let r = 0; r < 18; r++) {
    const t = r / 17;
    const y = -1.3 - t * 0.65;
    const k = Math.sqrt(Math.max(0, 1 - ((y + 2.05) / 0.78) ** 2));
    const w = 1.5 * k;
    const cols = Math.round(w * 40);
    for (let c = 0; c <= cols; c++) {
      const theta = (-0.55 + (c / cols) * 1.1) * Math.PI;
      const x = Math.sin(theta) * w;
      const z = Math.cos(theta) * 0.62 * k - 0.05;
      if (Math.abs(x) < 0.3 && y > -1.42) continue; // the neckline
      surface.push({ x, y, z, b: 0, row: rowOf(y), h: clothesHue, a: 0.6 });
    }
  }

  const eyeZ = 0.62;
  return { surface, eyes: [{ x: -0.27, y: 0.13, z: eyeZ }, { x: 0.27, y: 0.13, z: eyeZ }] };
}

export interface HologramState {
  /** 0–1: how much of the speaker's attention it has right now. */
  attention: number;
  /** -1 (frowning) to 1 (pleased). */
  mood: number;
  /** Where the speaker's face is, -1..1, so the head turns towards it. */
  lookX: number;
  lookY: number;
  /** Where its own eyes look: 0,0 is straight at the speaker. */
  gazeX?: number;
  gazeY?: number;
  /** Mouth moving, as when it asks something. */
  talking?: boolean;
}

export interface HologramLook {
  /** Base hue (HSL degrees). */
  hue: number;
  /** How far the colour shifts from the edges to the front (degrees). */
  span?: number;
  accessory: "none" | "glasses" | "headset" | "tie" | "earrings";
  shape?: HologramShape;
}

const DEFAULT_LOOK: HologramLook = { hue: 250, span: 60, accessory: "none" };

export function HologramFace({
  state,
  size = 260,
  look = DEFAULT_LOOK,
}: {
  state: HologramState;
  size?: number;
  look?: HologramLook;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const target = useRef(state);
  // The animation loop reads the latest targets from here.
  useEffect(() => {
    target.current = state;
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const shape = look.shape ?? DEFAULT_SHAPE;
    const { surface, eyes } = buildFace(shape);
    // Smoothed values, eased towards the targets every frame.
    const cur = { attention: 0.6, mood: 0, yaw: 0, pitch: 0, gx: 0, gy: 0, mouth: 0 };
    const H = look.hue;
    // The default violet-to-cyan sweeps a wide range; the others stay
    // close to their own colour.
    const span = look.span ?? 22;
    const eyeHue = span > 40 ? H - 60 : H;
    let blinkUntil = 0;
    let nextBlink = performance.now() + 2500;
    let frame = 0;
    let raf = 0;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const draw = (now: number) => {
      frame++;
      const t = now / 1000;
      const goal = target.current;
      const ease = (a: number, b: number, k: number) => a + (b - a) * k;
      cur.attention = ease(cur.attention, goal.attention, 0.06);
      cur.mood = ease(cur.mood, goal.mood, 0.05);
      cur.gx = ease(cur.gx, goal.gazeX ?? 0, 0.08);
      cur.gy = ease(cur.gy, goal.gazeY ?? 0, 0.08);
      const mouthGoal = goal.talking && !reduceMotion ? 0.5 + 0.5 * Math.sin(t * 15) : 0;
      cur.mouth = ease(cur.mouth, mouthGoal, 0.35);
      // Turns towards the speaker, plus a slow idle drift.
      const drift = reduceMotion ? 0 : Math.sin(t * 0.6) * 0.06;
      cur.yaw = ease(cur.yaw, goal.lookX * 0.45 + drift, 0.07);
      cur.pitch = ease(cur.pitch, -goal.lookY * 0.25 + (reduceMotion ? 0 : Math.sin(t * 0.45) * 0.03), 0.07);
      if (now > nextBlink) {
        blinkUntil = now + 130;
        nextBlink = now + 2600 + Math.random() * 3200;
      }
      const blinking = now < blinkUntil;
      const att = cur.attention;
      const breathe = reduceMotion ? 1 : 1 + Math.sin(t * 1.6) * 0.008;

      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      // The head sits high: neck and shoulders below it.
      const cy = size * 0.41;
      const R = size * 0.295 * breathe;

      // Glow behind the head.
      const glow = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.5);
      glow.addColorStop(0, `hsla(${H}, 85%, 60%, ${0.22 * att + 0.04})`);
      glow.addColorStop(1, `hsla(${H}, 85%, 60%, 0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);

      const cosY = Math.cos(cur.yaw);
      const sinY = Math.sin(cur.yaw);
      const cosP = Math.cos(cur.pitch);
      const sinP = Math.sin(cur.pitch);
      const project = (x: number, y: number, z: number) => {
        const x1 = x * cosY + z * sinY;
        const z1 = -x * sinY + z * cosY;
        const y1 = y * cosP - z1 * sinP;
        const z2 = y * sinP + z1 * cosP;
        const s = 3 / (3 - z2);
        return { sx: cx + x1 * s * R, sy: cy - y1 * s * R, z: z2 };
      };

      // Interference when attention is lost: rows slide sideways.
      const glitch = Math.max(0, 0.55 - att) * 2;
      const glitchRows = new Map<number, number>();
      if (glitch > 0 && !reduceMotion) {
        const n = Math.round(glitch * 6);
        for (let i = 0; i < n; i++) {
          if (Math.random() < 0.5) glitchRows.set(Math.floor(Math.random() * 80), (Math.random() - 0.5) * 26 * glitch);
        }
      }
      const scan = ((t * 0.45) % 1.4) - 0.2; // a scan band sweeping down

      ctx.globalCompositeOperation = "lighter";
      for (const p of surface) {
        const { sx, sy, z } = project(p.x, p.y, p.z);
        if (z < -0.15) continue; // the back of the head stays hidden
        const depth = Math.max(0, Math.min(1, (z + 0.15) / 0.95));
        const band = Math.exp(-(((1 - (p.y + 1) / 2.1) - scan) ** 2) / 0.004);
        const flicker = reduceMotion ? 1 : 0.85 + Math.random() * 0.15;
        const a = (0.16 + depth * 0.62 + p.b * 0.45 + band * 0.5) * (0.25 + att * 0.75) * flicker * p.a;
        const hue = H + 5 - depth * span - band * 20 + p.h;
        ctx.fillStyle = `hsla(${hue}, 95%, ${62 + band * 20}%, ${Math.min(1, a)})`;
        const off = glitchRows.get(p.row) ?? 0;
        const d = 1.3 + depth * 1.1 + p.b;
        ctx.fillRect(sx + off - d / 2, sy - d / 2, d, d);
      }

      // Lips: a soft curve whose corners follow the mood; a second one
      // opens below it while it talks.
      ctx.strokeStyle = `hsla(${H}, 90%, 82%, ${0.35 + att * 0.5})`;
      ctx.lineWidth = 1.6;
      for (const open of cur.mouth > 0.04 ? [0, cur.mouth] : [0]) {
        ctx.beginPath();
        for (let i = 0; i <= 16; i++) {
          const u = i / 16 - 0.5;
          const y = -0.45 + cur.mood * 0.05 * (u * u * 4 - 1) - open * 0.07 * (1 - u * u * 4);
          const { sx, sy } = project(u * 0.3, y + cur.mood * 0.02, 0.65 - Math.abs(u) * 0.12);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      // Accessories, drawn as lines of light in the same 3D space.
      const line = (pts: [number, number, number][], close = false) => {
        ctx.beginPath();
        pts.forEach(([x, y, z], i) => {
          const { sx, sy } = project(x, y, z);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        if (close) ctx.closePath();
        ctx.stroke();
      };
      ctx.strokeStyle = `hsla(${H}, 95%, 75%, ${0.4 + att * 0.55})`;
      ctx.lineWidth = 2;
      if (look.accessory === "glasses") {
        for (const side of [-1, 1]) {
          const x0 = side * 0.27;
          line(
            [
              [x0 - 0.15, 0.22, 0.66], [x0 + 0.15, 0.22, 0.66], [x0 + 0.14, 0.04, 0.66],
              [x0 - 0.14, 0.04, 0.66],
            ],
            true,
          );
          line([[side * 0.42, 0.18, 0.6], [side * 0.68, 0.2, 0.15]]);
        }
        line([[-0.12, 0.17, 0.7], [0, 0.2, 0.76], [0.12, 0.17, 0.7]]);
      } else if (look.accessory === "headset") {
        const arc: [number, number, number][] = [];
        for (let i = 0; i <= 20; i++) {
          const a = Math.PI * (i / 20);
          arc.push([Math.cos(a) * 0.8, 0.05 + Math.sin(a) * 1.05, 0.05]);
        }
        line(arc);
        line([[-0.8, 0.12, 0.05], [-0.8, -0.12, 0.05]]);
        line([[-0.78, -0.05, 0.12], [-0.6, -0.32, 0.42], [-0.3, -0.46, 0.62]]);
        const { sx, sy } = project(-0.28, -0.46, 0.63);
        ctx.beginPath();
        ctx.arc(sx, sy, R * 0.035, 0, Math.PI * 2);
        ctx.stroke();
      } else if (look.accessory === "earrings") {
        for (const side of [-1, 1]) {
          const { sx, sy } = project(side * (0.74 * shape.width + 0.05), -0.16, 0.02);
          ctx.beginPath();
          ctx.arc(sx, sy + R * 0.05, R * 0.05, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // What they wear, at the neckline.
      if (look.accessory === "tie") {
        line([[-0.07, -1.38, 0.47], [0.07, -1.38, 0.47], [0.05, -1.45, 0.48], [-0.05, -1.45, 0.48]], true);
        line([[-0.05, -1.45, 0.48], [-0.11, -1.78, 0.5], [0, -1.9, 0.5], [0.11, -1.78, 0.5], [0.05, -1.45, 0.48]]);
      }
      if (shape.clothes === "cardigan" || shape.clothes === "blazer") {
        // A V opening with lapels.
        for (const side of [-1, 1]) {
          line([[side * 0.32, -1.32, 0.36], [side * 0.08, -1.95, 0.52]]);
          if (shape.clothes === "blazer") line([[side * 0.24, -1.5, 0.44], [side * 0.36, -1.56, 0.44], [side * 0.18, -1.68, 0.48]]);
        }
      } else {
        // A round collar.
        const collar: [number, number, number][] = [];
        for (let i = 0; i <= 16; i++) {
          const a = Math.PI * (i / 16);
          collar.push([Math.cos(a) * 0.32, -1.36 - Math.sin(a) * (shape.clothes === "tee" ? 0.12 : 0.07), 0.3 + Math.sin(a) * 0.12]);
        }
        line(collar);
      }
      if (look.accessory === "earrings") {
        // …and a fine necklace.
        const chain: [number, number, number][] = [];
        for (let i = 0; i <= 16; i++) {
          const a = Math.PI * (i / 16);
          chain.push([Math.cos(a) * 0.24, -1.12 - Math.sin(a) * 0.2, 0.26 + Math.sin(a) * 0.08]);
        }
        line(chain);
      }

      // Eyes: bright irises looking straight at the speaker.
      for (const e of eyes) {
        const { sx, sy } = project(e.x, e.y, e.z);
        const r = R * 0.075;
        ctx.strokeStyle = `hsla(${eyeHue}, 92%, 70%, ${0.45 + att * 0.55})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(sx, sy, r * 1.9, blinking ? r * 0.12 : r * 0.9 * shape.eyeOpen, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (!blinking) {
          const ix = sx + cur.gx * r * 0.9;
          const iy = sy - cur.gy * r * 0.45;
          const iris = ctx.createRadialGradient(ix, iy, 0, ix, iy, r * 0.85);
          iris.addColorStop(0, `rgba(255, 255, 255, ${0.6 + att * 0.4})`);
          iris.addColorStop(0.35, `hsla(${eyeHue}, 92%, 70%, ${0.55 + att * 0.45})`);
          iris.addColorStop(1, `hsla(${H}, 85%, 60%, 0)`);
          ctx.fillStyle = iris;
          ctx.beginPath();
          ctx.arc(ix, iy, r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = "source-over";

      // Scanlines over everything.
      ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
      for (let y = (frame % 4); y < size; y += 4) ctx.fillRect(0, y, size, 1);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, look.hue, look.accessory, JSON.stringify(look.shape ?? null)]);

  return <canvas ref={canvasRef} style={{ width: size, height: size }} aria-hidden className="block" />;
}
