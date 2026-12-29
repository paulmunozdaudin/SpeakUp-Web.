"use client";

import { useEffect, useRef } from "react";

/**
 * The "Look at me" character: a cartoon face drawn on a canvas. It
 * breathes, blinks and turns its head towards the speaker; with their
 * attention it smiles and is lit, without it its eyelids drop, it frowns
 * and fades a little. It reacts only to what the stage measures.
 */

/** What makes each character its own: the shape of the face, the hair,
 *  facial hair and what they wear. */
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

/** The character's colours, as #rrggbb. */
export interface CartoonColors {
  skin: string;
  hair: string;
  clothes: string;
  iris: string;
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
  /** Base hue (HSL degrees): the light behind it and the name above it. */
  hue: number;
  /** Kept for older looks; no longer used in the drawing. */
  span?: number;
  accessory: "none" | "glasses" | "headset" | "tie" | "earrings";
  shape?: HologramShape;
  colors?: CartoonColors;
}

const DEFAULT_LOOK: HologramLook = { hue: 250, accessory: "none" };

const INK = "#1d1530";

/** Mixes a #rrggbb colour towards black (f < 0) or white (f > 0). */
function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

function defaultColors(hue: number): CartoonColors {
  return { skin: "#f2c29b", hair: "#3b2a20", clothes: hslHex(hue, 0.5, 0.5), iris: hslHex(hue, 0.55, 0.38) };
}

function hslHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return `#${((1 << 24) | (f(0) << 16) | (f(8) << 8) | f(4)).toString(16).slice(1)}`;
}

interface Pose {
  /** Head centre and the offset of the features as it turns. */
  hx: number;
  hy: number;
  fx: number;
  fy: number;
  yaw: number;
  hw: number;
  hh: number;
}

/** The outline of the head: an oval whose jaw narrows to the chin. */
function headPath(ctx: CanvasRenderingContext2D, p: Pose, shape: HologramShape, grow = 0) {
  ctx.beginPath();
  const N = 72;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const y = -Math.cos(a) * (p.hh + grow);
    let x = Math.sin(a) * (p.hw + grow);
    const chinStart = p.hh * 0.2;
    if (y > chinStart) {
      const k = (y - chinStart) / (p.hh - chinStart);
      x *= 1 - shape.jaw * 0.42 * Math.pow(Math.min(1, k), 1.6);
    }
    if (i === 0) ctx.moveTo(p.hx + x, p.hy + y);
    else ctx.lineTo(p.hx + x, p.hy + y);
  }
  ctx.closePath();
}

function fillStroke(ctx: CanvasRenderingContext2D, fill: string, line = 1.3) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.stroke();
}

/** The top of the hair: the skull a little bigger, down to a hairline. */
function hairCap(ctx: CanvasRenderingContext2D, p: Pose, sideY: number, frontY: number, volume: number) {
  const x0 = p.hx + p.fx * 0.35;
  const w = p.hw + volume;
  const top = p.hy - p.hh - volume;
  ctx.beginPath();
  ctx.moveTo(x0 - w, p.hy + sideY);
  ctx.bezierCurveTo(x0 - w - 1, top + p.hh * 0.35, x0 - w * 0.55, top, x0, top);
  ctx.bezierCurveTo(x0 + w * 0.55, top, x0 + w + 1, top + p.hh * 0.35, x0 + w, p.hy + sideY);
  // The hairline across the forehead, following the turn of the head.
  const fx = p.hx + p.fx * 0.6;
  ctx.quadraticCurveTo(fx + w * 0.55, p.hy + frontY - 1, fx, p.hy + frontY);
  ctx.quadraticCurveTo(fx - w * 0.55, p.hy + frontY - 1, x0 - w, p.hy + sideY);
  ctx.closePath();
}

function drawBackHair(ctx: CanvasRenderingContext2D, p: Pose, shape: HologramShape, c: CartoonColors) {
  const x0 = p.hx + p.fx * 0.2;
  if (shape.hair === "long") {
    ctx.beginPath();
    ctx.roundRect(x0 - p.hw - 4, p.hy - p.hh - 2, (p.hw + 4) * 2, p.hh + 50, [18, 18, 8, 8]);
    fillStroke(ctx, shade(c.hair, -0.15));
  } else if (shape.hair === "bob") {
    ctx.beginPath();
    ctx.roundRect(x0 - p.hw - 4.5, p.hy - p.hh - 3, (p.hw + 4.5) * 2, p.hh + 26, [20, 20, 7, 7]);
    fillStroke(ctx, shade(c.hair, -0.15));
  } else if (shape.hair === "curly") {
    ctx.fillStyle = shade(c.hair, -0.1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    for (let i = 0; i <= 12; i++) {
      const a = (-0.62 + (i / 12) * 1.24) * Math.PI;
      const x = x0 + Math.sin(a) * (p.hw + 3);
      const y = p.hy - 4 - Math.cos(a) * (p.hh + 1);
      ctx.beginPath();
      ctx.arc(x, y, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

function drawFrontHair(ctx: CanvasRenderingContext2D, p: Pose, shape: HologramShape, c: CartoonColors) {
  const hair = c.hair;
  switch (shape.hair) {
    case "none":
      return;
    case "receding":
      // Tufts over the ears, nothing on top.
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(p.hx + side * (p.hw - 0.5) - p.yaw * 2, p.hy - 6, 3.6, 8, side * 0.15, 0, Math.PI * 2);
        fillStroke(ctx, hair, 1.1);
      }
      return;
    case "short":
      hairCap(ctx, p, -4, -p.hh * 0.62, 1.6);
      fillStroke(ctx, hair);
      // A quiff at the front.
      ctx.beginPath();
      ctx.ellipse(p.hx + p.fx * 0.5 + 3, p.hy - p.hh - 0.5, 9, 4.6, -0.25, 0, Math.PI * 2);
      fillStroke(ctx, hair);
      ctx.beginPath();
      ctx.ellipse(p.hx + p.fx * 0.5 + 3, p.hy - p.hh + 2.5, 8.2, 3, -0.25, 0, Math.PI * 2);
      ctx.fillStyle = hair;
      ctx.fill();
      return;
    case "curly":
      hairCap(ctx, p, -5, -p.hh * 0.55, 2.5);
      fillStroke(ctx, hair);
      ctx.fillStyle = hair;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      for (let i = 0; i <= 6; i++) {
        const u = i / 6 - 0.5;
        const x = p.hx + p.fx * 0.6 + u * p.hw * 1.7;
        const y = p.hy - p.hh * 0.55 - Math.cos(u * Math.PI) * 3;
        ctx.beginPath();
        ctx.arc(x, y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      return;
    case "bob":
    case "long": {
      hairCap(ctx, p, -2, -p.hh * 0.5, 2);
      fillStroke(ctx, hair);
      // Side curtains framing the face.
      const down = shape.hair === "long" ? 30 : 20;
      for (const side of [-1, 1]) {
        const x = p.hx + side * (p.hw + 0.5) + p.fx * 0.25;
        ctx.beginPath();
        ctx.moveTo(x - side * 4.5, p.hy - 6);
        ctx.quadraticCurveTo(x - side * 3.5, p.hy + down * 0.6, x + side * 1, p.hy + down);
        ctx.lineTo(x + side * 4.5, p.hy + down - 1);
        ctx.lineTo(x + side * 4, p.hy - 8);
        ctx.closePath();
        fillStroke(ctx, hair, 1.1);
      }
      if (shape.hair === "bob") {
        // A side-swept fringe.
        const fx = p.hx + p.fx * 0.6;
        ctx.beginPath();
        ctx.moveTo(fx - p.hw - 1.5, p.hy - 6);
        ctx.quadraticCurveTo(fx - p.hw * 0.3, p.hy - p.hh * 0.3, fx + p.hw * 0.95, p.hy - p.hh * 0.42);
        ctx.quadraticCurveTo(fx + p.hw * 0.6, p.hy - p.hh - 3, fx - p.hw * 0.2, p.hy - p.hh - 2);
        ctx.quadraticCurveTo(fx - p.hw - 3, p.hy - p.hh * 0.7, fx - p.hw - 1.5, p.hy - 6);
        ctx.closePath();
        fillStroke(ctx, hair);
      } else {
        // A centre parting.
        ctx.beginPath();
        ctx.moveTo(p.hx + p.fx * 0.5, p.hy - p.hh - 1.5);
        ctx.quadraticCurveTo(p.hx + p.fx * 0.6 - 2, p.hy - p.hh * 0.75, p.hx + p.fx * 0.6, p.hy - p.hh * 0.52);
        ctx.strokeStyle = shade(hair, -0.4);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      return;
    }
  }
}

function drawBody(ctx: CanvasRenderingContext2D, look: HologramLook, shape: HologramShape, c: CartoonColors, bob: number) {
  const top = 77 + bob;
  // Neck first: the clothes cover its bottom.
  ctx.beginPath();
  ctx.moveTo(43.5, 58 + bob);
  ctx.lineTo(43.5, top + 4);
  ctx.lineTo(56.5, top + 4);
  ctx.lineTo(56.5, 58 + bob);
  ctx.closePath();
  fillStroke(ctx, shade(c.skin, -0.12), 1.2);

  // Shoulders.
  ctx.beginPath();
  ctx.moveTo(10, 104);
  ctx.bezierCurveTo(10, 86 + bob, 22, top + 1, 38, top);
  ctx.lineTo(62, top);
  ctx.bezierCurveTo(78, top + 1, 90, 86 + bob, 90, 104);
  ctx.closePath();
  fillStroke(ctx, c.clothes, 1.4);

  const v = shape.clothes === "cardigan" || shape.clothes === "blazer";
  if (v) {
    // A shirt in a V opening.
    ctx.beginPath();
    ctx.moveTo(41, top);
    ctx.lineTo(59, top);
    ctx.lineTo(50, top + 17);
    ctx.closePath();
    fillStroke(ctx, "#f8fafc", 1.1);
    // Lapels.
    ctx.fillStyle = shade(c.clothes, -0.22);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(50 + side * 9, top);
      ctx.lineTo(50 + side * 14, top + 3);
      ctx.lineTo(50 + side * (shape.clothes === "blazer" ? 8 : 4), top + 19);
      ctx.lineTo(50 + side * 1.5, top + 17);
      ctx.closePath();
      fillStroke(ctx, shade(c.clothes, -0.18), 1.1);
    }
  }
  // Neckline skin, then the collar.
  ctx.beginPath();
  ctx.moveTo(43.5, top - 1);
  ctx.quadraticCurveTo(50, top + (v ? 9 : 6), 56.5, top - 1);
  ctx.closePath();
  ctx.fillStyle = shade(c.skin, -0.12);
  ctx.fill();
  if (look.accessory === "tie" || shape.clothes === "cardigan") {
    ctx.beginPath();
    ctx.moveTo(48.3, top + 4);
    ctx.lineTo(51.7, top + 4);
    ctx.lineTo(52.6, top + 15);
    ctx.lineTo(50, top + 18.5);
    ctx.lineTo(47.4, top + 15);
    ctx.closePath();
    fillStroke(ctx, "#b91c1c", 1);
  }
  if (!v) {
    ctx.beginPath();
    ctx.moveTo(42, top - 0.5);
    ctx.quadraticCurveTo(50, top + (shape.clothes === "tee" ? 8 : 7), 58, top - 0.5);
    ctx.strokeStyle = shape.clothes === "sweater" ? shade(c.clothes, -0.3) : INK;
    ctx.lineWidth = shape.clothes === "sweater" ? 2.6 : 1.2;
    ctx.stroke();
  }
  if (look.accessory === "earrings") {
    // A fine necklace.
    ctx.beginPath();
    ctx.moveTo(44, top - 0.5);
    ctx.quadraticCurveTo(50, top + 7.5, 56, top - 0.5);
    ctx.strokeStyle = "#eab308";
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(50, top + 4, 1.3, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
  }
}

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
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    const shape = look.shape ?? DEFAULT_SHAPE;
    const colors = look.colors ?? defaultColors(look.hue);
    const H = look.hue;
    // Smoothed values, eased towards the targets every frame.
    const cur = { attention: 0.6, mood: 0, yaw: 0, pitch: 0, gx: 0, gy: 0, mouth: 0 };
    let blinkUntil = 0;
    let nextBlink = performance.now() + 2500;
    let raf = 0;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const draw = (now: number) => {
      const t = now / 1000;
      const goal = target.current;
      const ease = (a: number, b: number, k: number) => a + (b - a) * k;
      cur.attention = ease(cur.attention, goal.attention, 0.06);
      cur.mood = ease(cur.mood, goal.mood, 0.06);
      cur.gx = ease(cur.gx, goal.gazeX ?? 0, 0.08);
      cur.gy = ease(cur.gy, goal.gazeY ?? 0, 0.08);
      const mouthGoal = goal.talking && !reduceMotion ? 0.5 + 0.5 * Math.sin(t * 15) : 0;
      cur.mouth = ease(cur.mouth, mouthGoal, 0.35);
      // Turns towards the speaker, plus a slow idle drift.
      const drift = reduceMotion ? 0 : Math.sin(t * 0.6) * 0.06;
      cur.yaw = ease(cur.yaw, goal.lookX * 0.45 + drift, 0.07);
      cur.pitch = ease(cur.pitch, -goal.lookY * 0.25 + (reduceMotion ? 0 : Math.sin(t * 0.45) * 0.03), 0.07);
      if (now > nextBlink) {
        blinkUntil = now + 140;
        nextBlink = now + 2600 + Math.random() * 3200;
      }
      const blinking = now < blinkUntil;
      const att = cur.attention;
      const mood = cur.mood;
      const bob = reduceMotion ? 0 : Math.sin(t * 1.6) * 0.45;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Everything below is drawn on a 100 × 100 grid.
      ctx.setTransform((dpr * size) / 100, 0, 0, (dpr * size) / 100, 0, 0);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      // A soft light behind it, brighter with the speaker's attention.
      const glow = ctx.createRadialGradient(50, 42, 4, 50, 42, 50);
      glow.addColorStop(0, `hsla(${H}, 85%, 62%, ${0.28 * att + 0.06})`);
      glow.addColorStop(1, `hsla(${H}, 85%, 62%, 0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 100, 100);

      const yaw = Math.max(-0.5, Math.min(0.5, cur.yaw));
      const p: Pose = {
        hx: 50 + yaw * 2.5,
        hy: 37 + bob * 0.6,
        fx: yaw * 7,
        fy: cur.pitch * 10,
        yaw,
        hw: 20.5 * shape.width,
        hh: 24 * shape.height,
      };
      const ink = INK;

      drawBackHair(ctx, p, shape, colors);
      drawBody(ctx, look, shape, colors, bob * 0.3);

      // Ears: the one it turns away from shows more.
      for (const side of [-1, 1]) {
        const narrow = Math.max(0.35, 1 - Math.max(0, yaw * side) * 1.3);
        ctx.beginPath();
        ctx.ellipse(p.hx + side * (p.hw + 0.5) - yaw * 2, p.hy + 3, 4.2 * narrow, 5.8, 0, 0, Math.PI * 2);
        fillStroke(ctx, colors.skin, 1.2);
        if (look.accessory === "earrings") {
          ctx.beginPath();
          ctx.arc(p.hx + side * (p.hw + 0.5) - yaw * 2, p.hy + 10.5, 1.6, 0, Math.PI * 2);
          ctx.fillStyle = "#facc15";
          ctx.fill();
          ctx.strokeStyle = "#a16207";
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }

      // The head, with a shadow on the side turned away.
      headPath(ctx, p, shape);
      ctx.fillStyle = colors.skin;
      ctx.fill();
      ctx.save();
      headPath(ctx, p, shape);
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(p.hx - (yaw >= 0 ? 1 : -1) * (p.hw + 8), p.hy + 2, 12, p.hh + 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = shade(colors.skin, -0.1);
      ctx.fill();
      ctx.restore();
      headPath(ctx, p, shape);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const fx = p.hx + p.fx;
      const fy = p.hy + p.fy;
      const eyeGap = 8.6 * shape.width;

      // Cheeks.
      ctx.fillStyle = `rgba(244, 114, 128, ${0.18 + Math.max(0, mood) * 0.2})`;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(fx + side * (eyeGap + 2.5), fy + 9.5, 3.6, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Beard, clipped to the face, with room above it for the nose.
      if (shape.beard) {
        ctx.save();
        headPath(ctx, p, shape, 1.2);
        ctx.clip();
        ctx.beginPath();
        ctx.moveTo(p.hx - p.hw - 3, fy + 3);
        ctx.lineTo(fx - p.hw * 0.62, fy + 10);
        ctx.quadraticCurveTo(fx, fy + 9, fx + p.hw * 0.62, fy + 10);
        ctx.lineTo(p.hx + p.hw + 3, fy + 3);
        ctx.lineTo(p.hx + p.hw + 3, p.hy + p.hh + 6);
        ctx.lineTo(p.hx - p.hw - 3, p.hy + p.hh + 6);
        ctx.closePath();
        ctx.fillStyle = colors.hair;
        ctx.fill();
        ctx.restore();
        headPath(ctx, p, shape, 1.2);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Nose.
      const nz = shape.nose;
      ctx.beginPath();
      ctx.moveTo(fx + yaw * 2 - 0.4 * nz, fy + 3);
      ctx.quadraticCurveTo(fx + yaw * 4 + 2.4 * nz, fy + 8 * Math.min(1.2, nz), fx + yaw * 3 - 1.2 * nz, fy + 8.6 * Math.min(1.2, nz));
      ctx.strokeStyle = shade(colors.skin, -0.45);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Mouth: the corners follow the mood; it opens while it talks.
      const mx = fx + yaw * 1.5;
      const my = fy + 14;
      const mw = 6.5;
      if (cur.mouth > 0.05) {
        const open = 1.2 + cur.mouth * 3.8;
        ctx.beginPath();
        ctx.moveTo(mx - mw * 0.75, my);
        ctx.quadraticCurveTo(mx, my - 1 + mood, mx + mw * 0.75, my);
        ctx.quadraticCurveTo(mx, my + open * 1.6, mx - mw * 0.75, my);
        ctx.closePath();
        fillStroke(ctx, "#6b1d2a", 1.1);
        ctx.save();
        ctx.clip();
        ctx.beginPath();
        ctx.ellipse(mx, my + open * 1.1, mw * 0.4, open * 0.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#f87171";
        ctx.fill();
        ctx.restore();
      } else if (mood > 0.3) {
        // A happy, open smile.
        ctx.beginPath();
        ctx.moveTo(mx - mw, my - 1);
        ctx.quadraticCurveTo(mx, my + mood * 7, mx + mw, my - 1);
        ctx.quadraticCurveTo(mx, my + 0.6, mx - mw, my - 1);
        ctx.closePath();
        fillStroke(ctx, "#ffffff", 1.2);
      } else {
        ctx.beginPath();
        ctx.moveTo(mx - mw * 0.85, my - mood * 1.6);
        ctx.quadraticCurveTo(mx, my + mood * 5, mx + mw * 0.85, my - mood * 1.6);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Eyes: big and round, looking straight at the speaker. Without
      // their attention the lids drop.
      const lid = blinking ? 1 : Math.min(0.75, Math.max(0, (1 - att) * 0.55 + (shape.eyeOpen < 0.9 ? 0.18 : 0)));
      for (const side of [-1, 1]) {
        const ex = fx + side * eyeGap;
        const ey = fy - 1;
        const rx = 4.6 * (1 - Math.max(0, -side * yaw) * 0.35);
        const ry = 5.2 * Math.min(1.2, shape.eyeOpen + 0.1);
        if (lid >= 0.98) {
          ctx.beginPath();
          ctx.moveTo(ex - rx, ey + 0.5);
          ctx.quadraticCurveTo(ex, ey + 2.6, ex + rx, ey + 0.5);
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          continue;
        }
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.clip();
        const ix = ex + cur.gx * rx * 0.45 + yaw * 1.2;
        const iy = ey - cur.gy * ry * 0.4 + 0.6;
        ctx.beginPath();
        ctx.arc(ix, iy, 3.1, 0, Math.PI * 2);
        ctx.fillStyle = colors.iris;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ix, iy, 1.7, 0, Math.PI * 2);
        ctx.fillStyle = "#0b0712";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ix - 1.1, iy - 1.2, 0.95, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        if (lid > 0.02) {
          ctx.fillStyle = shade(colors.skin, -0.06);
          ctx.fillRect(ex - rx - 1, ey - ry - 1, rx * 2 + 2, ry * 2 * lid + 1);
          ctx.beginPath();
          ctx.moveTo(ex - rx - 1, ey - ry + ry * 2 * lid);
          ctx.lineTo(ex + rx + 1, ey - ry + ry * 2 * lid);
          ctx.strokeStyle = ink;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.restore();
        ctx.beginPath();
        ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }

      // Eyebrows: frowning, they come down in the middle.
      const stern = shape.eyeOpen < 0.9 ? 1 : 0;
      ctx.strokeStyle = shape.hair === "none" ? shade(colors.skin, -0.5) : shade(colors.hair, -0.1);
      ctx.lineWidth = 2.1;
      for (const side of [-1, 1]) {
        const ex = fx + side * eyeGap;
        const base = fy - 9 - Math.max(0, mood) * 1.2;
        const inner = base + Math.max(0, -mood) * 2.4 + stern * 1.2;
        const outer = base - Math.max(0, -mood) * 0.4 - (mood > 0 ? 0.6 : 0);
        ctx.beginPath();
        ctx.moveTo(ex - side * 3.6, inner);
        ctx.quadraticCurveTo(ex, Math.min(inner, outer) - 1.4, ex + side * 4.2, outer);
        ctx.stroke();
      }

      drawFrontHair(ctx, p, shape, colors);

      if (look.accessory === "glasses") {
        ctx.strokeStyle = "#111827";
        ctx.lineWidth = 1.5;
        for (const side of [-1, 1]) {
          const ex = fx + side * eyeGap;
          ctx.beginPath();
          ctx.roundRect(ex - 6.4, fy - 7, 12.8, 11.8, 4);
          ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ex + side * 6.4, fy - 4);
          ctx.lineTo(p.hx + side * (p.hw - 0.5) - yaw * 2, p.hy - 2);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(fx - eyeGap + 6.4, fy - 2.5);
        ctx.quadraticCurveTo(fx, fy - 4.5, fx + eyeGap - 6.4, fy - 2.5);
        ctx.stroke();
      } else if (look.accessory === "headset") {
        ctx.strokeStyle = "#1f2937";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(p.hx + p.fx * 0.2, p.hy + 2, p.hw + 3, p.hh + 4.5, 0, Math.PI * 1.02, Math.PI * 1.98);
        ctx.stroke();
        const cupX = p.hx - p.hw - 2 - yaw * 2;
        ctx.beginPath();
        ctx.roundRect(cupX - 3, p.hy - 2, 6, 10, 2.5);
        fillStroke(ctx, "#374151", 1.1);
        ctx.beginPath();
        ctx.moveTo(cupX + 1, p.hy + 7);
        ctx.quadraticCurveTo(cupX + 4, fy + 17, mx - mw - 1, my + 1.5);
        ctx.strokeStyle = "#1f2937";
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(mx - mw - 1, my + 1.5, 1.6, 0, Math.PI * 2);
        fillStroke(ctx, "#4b5563", 0.8);
      }

      // Without the speaker's attention it fades into the dark.
      if (att < 0.95) {
        ctx.globalCompositeOperation = "source-atop";
        ctx.fillStyle = `rgba(8, 6, 20, ${(1 - att) * 0.42})`;
        ctx.fillRect(0, 0, 100, 100);
        ctx.globalCompositeOperation = "source-over";
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, look.hue, look.accessory, JSON.stringify(look.shape ?? null), JSON.stringify(look.colors ?? null)]);

  return <canvas ref={canvasRef} style={{ width: size, height: size }} aria-hidden className="block" />;
}
