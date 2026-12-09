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
}

const gauss = (dx: number, dy: number, sx: number, sy: number) => Math.exp(-((dx * dx) / sx + (dy * dy) / sy));

/** Built once: the head's surface plus its features. */
function buildFace(): { surface: Point[]; eyes: { x: number; y: number; z: number }[] } {
  const surface: Point[] = [];
  const ROWS = 58;
  for (let r = 0; r < ROWS; r++) {
    const y = 1.08 - (r / (ROWS - 1)) * 2.08; // top of the head to the chin
    // Head outline: a rounded skull narrowing to the chin.
    let w = 0.74 * Math.sqrt(Math.max(0, 1 - (y / 1.1) ** 2));
    if (y < -0.35) w *= 0.62 + 0.38 * Math.max(0, (y + 1) / 0.65);
    if (w < 0.04) continue;
    const cols = Math.max(6, Math.round(w * 62));
    for (let c = 0; c <= cols; c++) {
      const theta = (-0.62 + (c / cols) * 1.24) * Math.PI; // ±112°
      let x = Math.sin(theta) * w;
      let z = Math.cos(theta) * w * 0.86;
      let b = 0;
      if (z > 0) {
        // Features, pushed out of (or into) the face along its depth.
        z += 0.21 * gauss(x, y + 0.06, 0.006, 0.05) * (y > -0.3 && y < 0.2 ? 1 : 0.3); // nose
        z -= 0.07 * gauss(Math.abs(x) - 0.27, y - 0.13, 0.014, 0.007); // eye sockets
        const brow = gauss(Math.abs(x) - 0.27, y - 0.27, 0.02, 0.0012);
        z += 0.035 * brow;
        b += brow * 0.9;
        const lips = gauss(x, y + 0.44, 0.022, 0.0016);
        z += 0.05 * lips;
        b += lips * 0.7;
        z += 0.03 * gauss(Math.abs(x) - 0.38, y + 0.12, 0.02, 0.02); // cheekbones
        z += 0.04 * gauss(x, y + 0.82, 0.03, 0.01); // chin
        x *= 1 - 0.04 * gauss(0, y + 0.6, 1, 0.05);
      }
      surface.push({ x, y, z, b, row: r });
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
  accessory: "none" | "glasses" | "headset" | "tie";
}

const DEFAULT_LOOK: HologramLook = { hue: 250, accessory: "none" };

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

    const { surface, eyes } = buildFace();
    // Smoothed values, eased towards the targets every frame.
    const cur = { attention: 0.6, mood: 0, yaw: 0, pitch: 0, gx: 0, gy: 0, mouth: 0 };
    const H = look.hue;
    // The default violet-to-cyan sweeps a wide range; the others stay
    // close to their own colour.
    const span = look.accessory === "none" ? 60 : 22;
    const eyeHue = look.accessory === "none" ? H - 60 : H;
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
      const cy = size * 0.5;
      const R = size * 0.36 * breathe;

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
          if (Math.random() < 0.5) glitchRows.set(Math.floor(Math.random() * 58), (Math.random() - 0.5) * 26 * glitch);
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
        const a = (0.16 + depth * 0.62 + p.b * 0.45 + band * 0.5) * (0.25 + att * 0.75) * flicker;
        const hue = H + 5 - depth * span - band * 20;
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
      } else if (look.accessory === "tie") {
        line([[-0.42, -0.95, 0.15], [0, -1.08, 0.32], [0.42, -0.95, 0.15]]);
        line([[-0.07, -1.1, 0.33], [0.07, -1.1, 0.33], [0.05, -1.17, 0.33], [-0.05, -1.17, 0.33]], true);
        line([[-0.05, -1.17, 0.33], [-0.1, -1.36, 0.32], [0, -1.44, 0.32], [0.1, -1.36, 0.32], [0.05, -1.17, 0.33]]);
      }

      // Eyes: bright irises looking straight at the speaker.
      for (const e of eyes) {
        const { sx, sy } = project(e.x, e.y, e.z);
        const r = R * 0.075;
        ctx.strokeStyle = `hsla(${eyeHue}, 92%, 70%, ${0.45 + att * 0.55})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(sx, sy, r * 1.9, blinking ? r * 0.12 : r * 0.9, 0, 0, Math.PI * 2);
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
  }, [size, look.hue, look.accessory]);

  return <canvas ref={canvasRef} style={{ width: size, height: size }} aria-hidden className="block" />;
}
