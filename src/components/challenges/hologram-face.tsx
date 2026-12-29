"use client";

import { useEffect, useRef } from "react";

/**
 * The "Look at me" character: a cartoon face drawn on a canvas, in a flat
 * illustration style (soft shading, no black outlines). It breathes,
 * blinks and turns its head towards the speaker; with their attention it
 * smiles and is lit, without it its eyelids drop, it frowns and fades a
 * little. It reacts only to what the stage measures.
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
  hair: "none" | "receding" | "bob" | "short" | "side" | "slick" | "curly" | "long";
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
  /** Lipstick; without it the lips are a darker skin tone. */
  lips?: string;
}

/** The stereotype each one plays up: props, gestures and how they take it
 *  when you look away. */
export type CartoonTrait = "severe" | "shark" | "recruiter" | "nerd" | "fan" | "sceptic" | "sleeper" | "phone";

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
  /** Glasses frames, when accessory is "glasses". */
  frames?: "round" | "square";
  /** Eyelashes on the upper lids. */
  lashes?: boolean;
  /** A day-old beard: a soft shadow on the jaw. */
  stubble?: boolean;
  trait?: CartoonTrait;
  shape?: HologramShape;
  colors?: CartoonColors;
}

const DEFAULT_LOOK: HologramLook = { hue: 250, accessory: "none" };
const LINE = "#24163a";
const MOUTH = "#4a1424";
const TONGUE = "#ef6a7e";

/** Mixes a #rrggbb colour towards black (f < 0) or white (f > 0). */
function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function defaultColors(hue: number): CartoonColors {
  const k = (n: number) => (n + hue / 30) % 12;
  const a = 0.5 * Math.min(0.5, 0.5);
  const f = (n: number) => Math.round(255 * (0.5 - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  const clothes = `#${((1 << 24) | (f(0) << 16) | (f(8) << 8) | f(4)).toString(16).slice(1)}`;
  return { skin: "#f2c29b", hair: "#3b2a20", clothes, iris: "#4a2c1a" };
}

type Ctx = CanvasRenderingContext2D;

/* ── Shapes, drawn on a nominal head: centre 0,0, 21 wide and 23 high
      each way (top of the head at y = -23, chin at y = 23). ─────────── */

function headPath(ctx: Ctx, jaw: number) {
  const chin = 10 - jaw * 6;
  ctx.beginPath();
  ctx.moveTo(0, -23);
  ctx.bezierCurveTo(12, -23, 21, -15, 21, -2);
  ctx.bezierCurveTo(21, 9, 17 - jaw * 2, 17, chin, 21.5);
  ctx.quadraticCurveTo(4, 23.6, 0, 23.6);
  ctx.quadraticCurveTo(-4, 23.6, -chin, 21.5);
  ctx.bezierCurveTo(-17 + jaw * 2, 17, -21, 9, -21, -2);
  ctx.bezierCurveTo(-21, -15, -12, -23, 0, -23);
  ctx.closePath();
}

/** Curls on an ellipse, for the curly hair. */
function curls(ctx: Ctx, rx: number, ry: number, cy: number, from: number, to: number, step: number, r: number) {
  for (let a = from; a <= to + 0.01; a += step) {
    const t = (a * Math.PI) / 180;
    ctx.moveTo(Math.sin(t) * rx + r, cy - Math.cos(t) * ry);
    ctx.arc(Math.sin(t) * rx, cy - Math.cos(t) * ry, r, 0, Math.PI * 2);
  }
}

function backHairPath(ctx: Ctx, hair: HologramShape["hair"]): boolean {
  ctx.beginPath();
  switch (hair) {
    case "long":
      ctx.moveTo(-23, -6);
      ctx.bezierCurveTo(-25, -31, 25, -31, 23, -6);
      ctx.bezierCurveTo(24, 10, 26, 24, 25, 36);
      ctx.bezierCurveTo(21, 40, 15, 39, 12, 36);
      ctx.lineTo(-12, 36);
      ctx.bezierCurveTo(-15, 39, -21, 40, -25, 36);
      ctx.bezierCurveTo(-26, 24, -24, 10, -23, -6);
      return true;
    case "bob":
      ctx.moveTo(-24, -4);
      ctx.bezierCurveTo(-26, -31, 26, -31, 24, -4);
      ctx.bezierCurveTo(24.5, 4, 25, 10, 24.5, 15);
      ctx.quadraticCurveTo(24, 18.5, 20, 18.5);
      ctx.lineTo(-20, 18.5);
      ctx.quadraticCurveTo(-24, 18.5, -24.5, 15);
      ctx.bezierCurveTo(-25, 10, -24.5, 4, -24, -4);
      return true;
    case "curly":
      curls(ctx, 25.5, 27, 1, -115, 115, 16, 6.4);
      return true;
    default:
      return false;
  }
}

function frontHairPath(ctx: Ctx, hair: HologramShape["hair"]): boolean {
  ctx.beginPath();
  switch (hair) {
    case "short":
      // Short sides, a quiff swept up at the front.
      ctx.moveTo(-21, -1);
      ctx.bezierCurveTo(-22.5, -15, -16, -25, -3, -26);
      ctx.bezierCurveTo(-2, -31.5, 12, -33, 18, -26.5);
      ctx.bezierCurveTo(22, -21, 22, -10, 21, -1);
      ctx.lineTo(19, -5);
      ctx.bezierCurveTo(17, -13, 11, -16.5, 3, -15.5);
      ctx.bezierCurveTo(-5, -14.5, -13, -14.5, -17, -9);
      ctx.lineTo(-18.5, -4);
      ctx.closePath();
      return true;
    case "slick":
      // Gelled back, tall and glossy.
      ctx.moveTo(-21, -1);
      ctx.bezierCurveTo(-25, -20, -17, -32, -1, -32);
      ctx.bezierCurveTo(18, -33, 26, -20, 21, -1);
      ctx.lineTo(19, -6);
      ctx.bezierCurveTo(18, -15, 12, -18.5, 6, -17);
      ctx.quadraticCurveTo(2, -20, 0, -20);
      ctx.bezierCurveTo(-11, -19.5, -17, -15, -19, -5);
      ctx.closePath();
      return true;
    case "side":
      // A neat side parting, swept to the right.
      ctx.moveTo(-21, -1);
      ctx.bezierCurveTo(-22.5, -16, -14, -26, 0, -26);
      ctx.bezierCurveTo(14, -26, 22.5, -16, 21, -1);
      ctx.lineTo(19.2, -5);
      ctx.bezierCurveTo(17, -15, 6, -18.5, -7, -16);
      ctx.bezierCurveTo(-12, -15, -16.5, -11, -18.5, -4);
      ctx.closePath();
      return true;
    case "curly":
      curls(ctx, 21.5, 23.5, -1, -96, 96, 16, 5);
      curls(ctx, 15, 18, -4, -60, 60, 20, 5.2);
      curls(ctx, 16.5, 4, -13, -90, 90, 30, 4.3);
      return true;
    case "long":
      // Parted in the middle, falling in front of the shoulders.
      for (const s of [-1, 1]) {
        ctx.moveTo(0, -25);
        ctx.bezierCurveTo(s * -11, -26, s * -21.5, -19, s * -22, -6);
        ctx.bezierCurveTo(s * -22.5, 6, s * -23, 20, s * -21, 30);
        ctx.quadraticCurveTo(s * -18, 33, s * -16, 29);
        ctx.bezierCurveTo(s * -17.5, 16, s * -18, 2, s * -15, -8);
        ctx.bezierCurveTo(s * -12, -15, s * -6, -18, 0, -19.5);
        ctx.closePath();
      }
      return true;
    case "bob":
      // A sleek bob with a side-swept fringe.
      ctx.moveTo(-21.5, 12);
      ctx.lineTo(-22.5, -5);
      ctx.bezierCurveTo(-23.5, -21, -14, -27.5, 0, -27.5);
      ctx.bezierCurveTo(15, -27.5, 23.5, -20, 22.8, -5);
      ctx.lineTo(22.6, 12);
      ctx.quadraticCurveTo(22, 16, 18.5, 15);
      ctx.bezierCurveTo(19.5, 6, 19, -2, 16.8, -6.5);
      ctx.bezierCurveTo(10, -8.5, 0, -11, -6.5, -16.5);
      ctx.bezierCurveTo(-11.5, -16.5, -15.5, -12.5, -17.3, -6);
      ctx.bezierCurveTo(-18.5, 0, -18.8, 7, -18.3, 14);
      ctx.quadraticCurveTo(-20.5, 15.5, -21.5, 12);
      ctx.closePath();
      return true;
    case "receding":
      // Tufts above the ears; the top is bald.
      for (const s of [-1, 1]) {
        ctx.moveTo(s * 21.6, 3);
        ctx.bezierCurveTo(s * 23.6, -4, s * 23, -12, s * 17.5, -17);
        ctx.bezierCurveTo(s * 18, -14, s * 16.6, -12.5, s * 18.8, -10);
        ctx.bezierCurveTo(s * 17, -7, s * 18.6, -3, s * 18.3, 2);
        ctx.closePath();
      }
      return true;
    default:
      return false;
  }
}

/** Lighter strands that give the hair its shine. */
function hairShine(ctx: Ctx, hair: HologramShape["hair"], color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  switch (hair) {
    case "short":
      ctx.moveTo(-12, -22);
      ctx.bezierCurveTo(-6, -25, 4, -27, 11, -27.5);
      ctx.moveTo(-15, -17);
      ctx.quadraticCurveTo(-11, -20.5, -5, -21.5);
      break;
    case "side":
      ctx.moveTo(-6, -22.5);
      ctx.bezierCurveTo(2, -23.5, 11, -22, 16, -15);
      ctx.moveTo(-2, -19.5);
      ctx.quadraticCurveTo(7, -19.5, 12, -14);
      break;
    case "slick":
      // Comb lines.
      for (const [a, b] of [[-15, -22], [-8, -27], [0, -29]]) {
        ctx.moveTo(a, b + 3);
        ctx.bezierCurveTo(a + 4, b - 3, a + 14, b - 3, a + 19, b + 5);
      }
      break;
    case "long":
      ctx.moveTo(-5, -22);
      ctx.bezierCurveTo(-12, -21, -18, -15, -19, -4);
      ctx.moveTo(6, -22.5);
      ctx.bezierCurveTo(13, -21, 18, -15, 19.5, -5);
      ctx.moveTo(-20, 6);
      ctx.lineTo(-20.3, 20);
      break;
    case "bob":
      ctx.moveTo(-13, -21);
      ctx.bezierCurveTo(-6, -25, 7, -25.5, 15, -21);
      ctx.moveTo(-3, -15.5);
      ctx.quadraticCurveTo(5, -11.5, 13, -9.5);
      break;
    case "curly":
      for (const [x, y] of [[-10, -21], [0, -24], [10, -21], [-17, -12], [17, -12], [-5, -16], [6, -16]]) {
        ctx.moveTo(x - 2, y);
        ctx.arc(x, y, 2, Math.PI, Math.PI * 1.6);
      }
      break;
    case "receding":
      for (const s of [-1, 1]) {
        ctx.moveTo(s * 20.5, -2);
        ctx.quadraticCurveTo(s * 21.5, -8, s * 19, -13);
      }
      break;
    default:
      return;
  }
  ctx.stroke();
}

/* ── The parts of the face, drawn around the face's centre. ─────────── */

interface EyeStyle {
  iris: string;
  lid: number;
  gx: number;
  gy: number;
  yaw: number;
  lashes: boolean;
  lidColor: string;
  creaseColor: string;
}

function drawEye(ctx: Ctx, x: number, y: number, rx: number, ry: number, side: number, s: EyeStyle) {
  if (s.lid >= 0.97) {
    // Closed: a curve with the lashes.
    ctx.beginPath();
    ctx.moveTo(x - rx, y + 0.4);
    ctx.quadraticCurveTo(x, y + 2.6, x + rx, y + 0.4);
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    return;
  }
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.clip();
  // A soft shade under the upper lid.
  ctx.fillStyle = "rgba(90, 70, 140, 0.13)";
  ctx.fillRect(x - rx, y - ry, rx * 2, ry * 0.55);
  const ix = x + s.gx * rx * 0.42 + s.yaw * 1.4;
  const iy = y - s.gy * ry * 0.36 + 0.35;
  const ir = rx * 0.74;
  const g = ctx.createRadialGradient(ix, iy - ir * 0.3, ir * 0.1, ix, iy, ir);
  g.addColorStop(0, shade(s.iris, 0.35));
  g.addColorStop(0.7, s.iris);
  g.addColorStop(1, shade(s.iris, -0.45));
  ctx.beginPath();
  ctx.arc(ix, iy, ir, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ix, iy, ir * 0.48, 0, Math.PI * 2);
  ctx.fillStyle = "#0b0712";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(ix - ir * 0.38, iy - ir * 0.42, ir * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ix + ir * 0.36, iy + ir * 0.34, ir * 0.13, 0, Math.PI * 2);
  ctx.fill();
  const lidY = y - ry + ry * 2 * s.lid;
  if (s.lid > 0.03) {
    ctx.fillStyle = s.lidColor;
    ctx.fillRect(x - rx - 1, y - ry - 1, rx * 2 + 2, lidY - (y - ry) + 1);
  }
  ctx.restore();

  // The upper lash line, thicker at the outer corner.
  ctx.strokeStyle = LINE;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (s.lid > 0.03) {
    const half = Math.sqrt(Math.max(0, 1 - ((lidY - y) / ry) ** 2)) * rx;
    ctx.moveTo(x - half, lidY);
    ctx.quadraticCurveTo(x, lidY - 0.5, x + half, lidY);
  } else {
    ctx.ellipse(x, y, rx, ry, 0, Math.PI * 1.04, Math.PI * 1.96);
  }
  if (s.lid > 0.03 && !s.lashes) ctx.strokeStyle = s.creaseColor;
  ctx.lineWidth = s.lashes ? 1.5 : 1.2;
  ctx.stroke();
  ctx.strokeStyle = LINE;
  if (s.lashes) {
    const ox = x + side * rx * 0.92;
    const oy = s.lid > 0.03 ? Math.max(y - ry * 0.4, lidY) : y - ry * 0.4;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.quadraticCurveTo(ox + side * 1.4, oy - 0.4, ox + side * 2.1, oy - 1.9);
    ctx.moveTo(ox - side * 1.2, oy - ry * 0.45);
    ctx.quadraticCurveTo(ox + side * 0.2, oy - ry * 0.6, ox + side * 0.6, oy - ry * 0.95);
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
}

function drawBrow(ctx: Ctx, x: number, side: number, inner: number, outer: number, color: string, thick: number) {
  const ix = x - side * 3.9;
  const ox = x + side * 4.6;
  const peak = Math.min(inner, outer) - 1.5;
  ctx.beginPath();
  ctx.moveTo(ix, inner - thick * 0.55);
  ctx.quadraticCurveTo(x + side * 0.6, peak - thick * 0.45, ox, outer);
  ctx.quadraticCurveTo(x + side * 0.6, peak + thick * 0.4, ix, inner + thick * 0.55);
  ctx.quadraticCurveTo(ix - side * 0.6, inner, ix, inner - thick * 0.55);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawMouth(ctx: Ctx, mx: number, my: number, mood: number, open: number, lips: string, lipstick: boolean) {
  if (open > 0.05) {
    const h = 2 + open * 4.6;
    ctx.beginPath();
    ctx.moveTo(mx - 4.4, my);
    ctx.quadraticCurveTo(mx, my - 1.4 + mood, mx + 4.4, my);
    ctx.quadraticCurveTo(mx, my + h * 1.5, mx - 4.4, my);
    ctx.closePath();
    ctx.fillStyle = MOUTH;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(mx, my - 0.9, 3.8, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = TONGUE;
    ctx.beginPath();
    ctx.ellipse(mx, my + h * 1.05, 2.8, 1.6 + open, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (lipstick) {
      ctx.strokeStyle = lips;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    return;
  }
  if (mood > 0.3) {
    // A wide, open smile with the teeth showing.
    const d = 2.4 + mood * 5.2;
    ctx.beginPath();
    ctx.moveTo(mx - 5.6, my - 1.1);
    ctx.quadraticCurveTo(mx, my + 0.3, mx + 5.6, my - 1.1);
    ctx.quadraticCurveTo(mx + 3.6, my + d, mx, my + d);
    ctx.quadraticCurveTo(mx - 3.6, my + d, mx - 5.6, my - 1.1);
    ctx.closePath();
    ctx.fillStyle = MOUTH;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(mx, my - 0.6, 5.2, 1.9, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!lipstick) {
      ctx.fillStyle = TONGUE;
      ctx.beginPath();
      ctx.ellipse(mx, my + d - 0.2, 3, 1.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (lipstick) {
      ctx.strokeStyle = lips;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    // Dimples at the corners.
    ctx.strokeStyle = alpha(LINE, 0.55);
    ctx.lineWidth = 0.8;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(mx + s * 5.2, my - 2);
      ctx.quadraticCurveTo(mx + s * 6.4, my - 1, mx + s * 5.6, my + 0.2);
      ctx.stroke();
    }
    return;
  }
  ctx.beginPath();
  ctx.moveTo(mx - 4.2, my - mood * 1.5);
  ctx.quadraticCurveTo(mx, my + mood * 4.4 + 0.5, mx + 4.2, my - mood * 1.5);
  ctx.strokeStyle = lipstick ? lips : MOUTH;
  ctx.lineWidth = lipstick ? 2.1 : 1.5;
  ctx.lineCap = "round";
  ctx.stroke();
}

/* ── Each one's props: what makes the caricature. They are part of how
      the character behaves, and only react to the measured attention. ── */

/** A hand, as a fist with its thumb; `up` raises the thumb. */
function hand(ctx: Ctx, x: number, y: number, skin: string, up: boolean) {
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.roundRect(x - 5.5, y - 4.5, 11, 10, 4.5);
  ctx.fill();
  ctx.beginPath();
  if (up) ctx.roundRect(x - 4, y - 13.5, 5, 12, 2.5);
  else ctx.roundRect(x - 7.5, y - 3, 6, 4.4, 2.2);
  ctx.fill();
  ctx.strokeStyle = shade(skin, -0.25);
  ctx.lineWidth = 0.6;
  for (const dy of [-1.2, 1.4]) {
    ctx.beginPath();
    ctx.moveTo(x - 1, y + dy);
    ctx.lineTo(x + 5, y + dy);
    ctx.stroke();
  }
}

function sleeve(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, color: string, width = 11) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function sheet(ctx: Ctx, x: number, y: number, w: number, h: number, angle: number, back: string, fn: () => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = back;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 2);
  ctx.fill();
  fn();
  ctx.restore();
}

function lines(ctx: Ctx, x: number, y: number, w: number, n: number, gap: number) {
  ctx.strokeStyle = "#9aa0b4";
  ctx.lineWidth = 0.9;
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    ctx.moveTo(x, y + i * gap);
    ctx.lineTo(x + w - (i % 3) * 2, y + i * gap);
    ctx.stroke();
  }
}

function drawProps(ctx: Ctx, trait: CartoonTrait, c: CartoonColors, away: number, t: number, still: boolean) {
  const wave = still ? 0 : Math.sin(t * 9);
  ctx.lineCap = "round";
  switch (trait) {
    case "severe": {
      // The clipboard full of red crosses; he writes when you look away.
      sheet(ctx, 79, 86, 23, 29, -0.14, "#7a4b2b", () => {
        ctx.fillStyle = "#fbfaf5";
        ctx.fillRect(-9.5, -11.5, 19, 25);
        ctx.fillStyle = "#c8ccd8";
        ctx.fillRect(-4, -16, 8, 4);
        lines(ctx, -3.5, -7, 11, 5, 4.4);
        ctx.strokeStyle = "#dc2626";
        ctx.lineWidth = 1.1;
        for (const y of [-7, 1.8, 10.6]) {
          ctx.beginPath();
          ctx.moveTo(-8, y - 1.6);
          ctx.lineTo(-5, y + 1.4);
          ctx.moveTo(-5, y - 1.6);
          ctx.lineTo(-8, y + 1.4);
          ctx.stroke();
        }
      });
      const px = 66 + away * wave * 2.2;
      const py = 91 - away * 3;
      ctx.strokeStyle = "#dc2626";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px - 1, py + 2);
      ctx.lineTo(px + 9, py - 12);
      ctx.stroke();
      hand(ctx, px, py, c.skin, false);
      break;
    }
    case "shark": {
      // A luxury gold watch (no brand), raised higher the more you lose him.
      const up = away * 8;
      sleeve(ctx, 97, 108, 81, 89 - up, shade(c.clothes, -0.12));
      // The bare wrist, then the white cuff over the end of the sleeve.
      sleeve(ctx, 76, 83 - up, 70, 75 - up, c.skin, 9);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 11.4;
      ctx.lineCap = "butt";
      ctx.beginPath();
      ctx.moveTo(81, 89 - up);
      ctx.lineTo(77, 84.3 - up);
      ctx.stroke();
      hand(ctx, 69, 73.5 - up, c.skin, false);

      ctx.save();
      ctx.translate(73.8, 80.4 - up);
      ctx.rotate(-0.7);
      ctx.scale(0.52, 0.52);
      // The bracelet: three rows of links round the wrist.
      for (const x of [-11.6, 8.4]) {
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i === 1 ? "#ffe08a" : "#d99a1c";
          ctx.beginPath();
          ctx.roundRect(x, -5.6 + i * 3.8, 3.4, 3.6, 0.8);
          ctx.fill();
        }
      }
      // Winding crown, case, fluted bezel and a dark dial.
      ctx.fillStyle = "#d99a1c";
      ctx.beginPath();
      ctx.roundRect(8.4, -2, 3.4, 4, 1);
      ctx.fill();
      const gold = ctx.createLinearGradient(-9, -9, 9, 9);
      gold.addColorStop(0, "#fff0b3");
      gold.addColorStop(0.5, "#f2b92f");
      gold.addColorStop(1, "#b7790f");
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.arc(0, 0, 9.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#8a5a0a";
      ctx.lineWidth = 0.45;
      for (let i = 0; i < 30; i++) {
        const t2 = (i / 30) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(t2) * 8, Math.sin(t2) * 8);
        ctx.lineTo(Math.cos(t2) * 9.4, Math.sin(t2) * 9.4);
        ctx.stroke();
      }
      ctx.fillStyle = "#0f3d33";
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(0.7);
      ctx.strokeStyle = "#ffe08a";
      for (let i = 0; i < 12; i++) {
        const t2 = (i / 12) * Math.PI * 2;
        ctx.lineWidth = i % 3 === 0 ? 1.1 : 0.6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(t2) * 5, Math.sin(t2) * 5);
        ctx.lineTo(Math.cos(t2) * 6.4, Math.sin(t2) * 6.4);
        ctx.stroke();
      }
      ctx.strokeStyle = "#ffffff";
      ctx.lineCap = "round";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -4.6);
      ctx.lineTo(0, 0);
      ctx.lineTo(3.2, 1.8);
      ctx.stroke();
      // The glint on the glass.
      ctx.fillStyle = "#ffffff";
      const k = still ? 3.4 : 2.6 + Math.abs(Math.sin(t * 2.5)) * 1.8;
      ctx.beginPath();
      ctx.moveTo(-5, -5 - k);
      ctx.quadraticCurveTo(-5, -5, -5 + k, -5);
      ctx.quadraticCurveTo(-5, -5, -5, -5 + k);
      ctx.quadraticCurveTo(-5, -5, -5 - k, -5);
      ctx.quadraticCurveTo(-5, -5, -5, -5 - k);
      ctx.fill();
      ctx.restore();
      break;
    }
    case "recruiter": {
      // The lanyard badge and your CV in hand.
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(43, 77.5);
      ctx.lineTo(61, 88);
      ctx.moveTo(57, 77.5);
      ctx.lineTo(65, 88);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(56, 87, 15, 12, 2);
      ctx.fill();
      ctx.fillStyle = "#f43f5e";
      ctx.fillRect(56, 87, 15, 3);
      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.arc(60, 94, 2, 0, Math.PI * 2);
      ctx.fill();
      lines(ctx, 63.5, 93, 6, 2, 2.8);
      sheet(ctx, 22, 87, 21, 27, -0.2, "#ffffff", () => {
        ctx.fillStyle = "#1e293b";
        ctx.font = "800 6px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("CV", 0, -6.5);
        lines(ctx, -7, -2.5, 14, 4, 3.8);
      });
      hand(ctx, 28, 97, c.skin, false);
      break;
    }
    case "nerd": {
      // Bow tie, notebook and a pencil always ready.
      ctx.fillStyle = "#e11d48";
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(50, 81);
        ctx.lineTo(50 + s * 9, 76.5);
        ctx.lineTo(50 + s * 9, 85.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(50, 81, 2.4, 0, Math.PI * 2);
      ctx.fill();
      sheet(ctx, 24, 92, 24, 19, 0.12, "#10b981", () => {
        ctx.fillStyle = "#fbfaf5";
        ctx.fillRect(-9, -7.5, 19, 16);
        lines(ctx, -6.5, -3.5, 14, 3, 3.8);
      });
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(34, 90);
      ctx.lineTo(42, 78);
      ctx.stroke();
      hand(ctx, 35, 91, c.skin, false);
      break;
    }
    case "fan": {
      // Thumbs up and sparkles while you look; they vanish when you don't.
      ctx.save();
      ctx.globalAlpha = 1 - away;
      const lift = still ? 0 : Math.abs(Math.sin(t * 4)) * 2;
      sleeve(ctx, 92, 106, 80, 89 - lift, c.clothes);
      hand(ctx, 78, 84 - lift, c.skin, true);
      ctx.fillStyle = "#fde047";
      for (const [x, y, r] of [[14, 22, 4.5], [86, 16, 3.6], [88, 44, 2.6], [11, 52, 2.8]]) {
        const k = r * (still ? 1 : 0.75 + 0.25 * Math.sin(t * 6 + x));
        ctx.beginPath();
        ctx.moveTo(x, y - k);
        ctx.quadraticCurveTo(x, y, x + k, y);
        ctx.quadraticCurveTo(x, y, x, y + k);
        ctx.quadraticCurveTo(x, y, x - k, y);
        ctx.quadraticCurveTo(x, y, x, y - k);
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case "sceptic": {
      // Arms crossed.
      sleeve(ctx, 18, 101, 66, 91, shade(c.clothes, -0.12));
      sleeve(ctx, 82, 101, 34, 93, shade(c.clothes, -0.04));
      hand(ctx, 31, 92, c.skin, false);
      hand(ctx, 68, 90, c.skin, false);
      break;
    }
    case "sleeper": {
      // Bed hair; asleep when you stop looking.
      ctx.fillStyle = c.hair;
      for (const [x, y, dx] of [[38, 15, -7], [48, 12, 1], [60, 16, 8]]) {
        ctx.beginPath();
        ctx.moveTo(x - 4, y + 4);
        ctx.quadraticCurveTo(x, y - 4, x + dx, y - 8);
        ctx.quadraticCurveTo(x + 3, y - 1, x + 5, y + 4);
        ctx.fill();
      }
      if (away > 0.05) {
        ctx.save();
        ctx.globalAlpha = away;
        ctx.fillStyle = "#e0e7ff";
        ctx.textAlign = "center";
        const drift = still ? 0 : (t * 5) % 5;
        ([[74, 24, 9], [82, 17, 12], [90, 11, 15]] as const).forEach(([x, y, size]) => {
          ctx.font = `800 ${size}px sans-serif`;
          ctx.fillText("Z", x, y - drift + 3);
        });
        ctx.restore();
      }
      break;
    }
    case "phone": {
      // Out comes the phone the moment you look away.
      if (away < 0.05) break;
      ctx.save();
      ctx.globalAlpha = away;
      ctx.translate(0, (1 - away) * 14);
      const glow = ctx.createRadialGradient(72, 66, 2, 72, 66, 24);
      glow.addColorStop(0, "rgba(125, 211, 252, 0.65)");
      glow.addColorStop(1, "rgba(125, 211, 252, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(48, 42, 48, 48);
      sleeve(ctx, 92, 106, 78, 82, c.clothes);
      sheet(ctx, 73, 68, 15, 25, -0.18, "#111827", () => {
        ctx.fillStyle = "#7dd3fc";
        ctx.fillRect(-6, -10.5, 12, 20);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-4, -7, 8, 2);
        ctx.fillRect(-4, -3, 6, 2);
      });
      hand(ctx, 77, 80, c.skin, false);
      ctx.restore();
      break;
    }
  }
}

/* ── Shoulders and clothes, on the 100 × 100 grid. ──────────────────── */

function drawBody(ctx: Ctx, look: HologramLook, shape: HologramShape, c: CartoonColors, hx: number, bob: number) {
  const top = 77.5 + bob;
  const skinShade = shade(c.skin, -0.16);
  // Neck, with the chin's shadow at its top.
  ctx.beginPath();
  ctx.roundRect(hx - 6.6, 56, 13.2, top - 56 + 5, 3);
  ctx.fillStyle = skinShade;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(hx, 58, 8, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = alpha(shade(c.skin, -0.45), 0.35);
  ctx.save();
  ctx.beginPath();
  ctx.rect(hx - 6.6, 56, 13.2, 12);
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(hx, 57, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Shoulders, lighter towards the middle.
  ctx.beginPath();
  ctx.moveTo(12, 101);
  ctx.bezierCurveTo(12, 87 + bob, 22, top + 1.5, 36, top);
  ctx.lineTo(64, top);
  ctx.bezierCurveTo(78, top + 1.5, 88, 87 + bob, 88, 101);
  ctx.closePath();
  const g = ctx.createLinearGradient(12, 0, 88, 0);
  g.addColorStop(0, shade(c.clothes, -0.22));
  g.addColorStop(0.5, shade(c.clothes, 0.06));
  g.addColorStop(1, shade(c.clothes, -0.22));
  ctx.fillStyle = g;
  ctx.fill();
  if (look.trait === "shark") {
    // Pinstripes and a pocket square.
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 0.5;
    for (let x = 14; x < 90; x += 4.2) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, 101);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = "#f2b92f";
    ctx.beginPath();
    ctx.moveTo(24, 91);
    ctx.lineTo(27, 86);
    ctx.lineTo(29.5, 89.5);
    ctx.lineTo(32, 85.5);
    ctx.lineTo(33.5, 91);
    ctx.closePath();
    ctx.fill();
  }
  // Where the arms start.
  ctx.strokeStyle = alpha(shade(c.clothes, -0.5), 0.35);
  ctx.lineWidth = 1;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(50 + s * 27, 86 + bob);
    ctx.quadraticCurveTo(50 + s * 25.5, 93, 50 + s * 26.5, 101);
    ctx.stroke();
  }

  const v = shape.clothes === "cardigan" || shape.clothes === "blazer";
  if (v) {
    // A shirt (or top) in a V opening, with lapels.
    ctx.beginPath();
    ctx.moveTo(hx - 9.5, top);
    ctx.lineTo(hx + 9.5, top);
    ctx.lineTo(hx, top + 19);
    ctx.closePath();
    ctx.fillStyle = "#f4f4f8";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 6.6, top - 0.5);
    ctx.quadraticCurveTo(hx, top + 6.5, hx + 6.6, top - 0.5);
    ctx.fillStyle = skinShade;
    ctx.fill();
    if (shape.clothes === "cardigan" || look.accessory === "tie") {
      // Shirt collar points and a tie.
      ctx.fillStyle = "#ffffff";
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(hx + s * 6.8, top - 1);
        ctx.lineTo(hx + s * 1, top + 4.5);
        ctx.lineTo(hx + s * 5.5, top + 6.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(hx - 1.9, top + 4);
      ctx.lineTo(hx + 1.9, top + 4);
      ctx.lineTo(hx + 2.8, top + 16);
      ctx.lineTo(hx, top + 19.5);
      ctx.lineTo(hx - 2.8, top + 16);
      ctx.closePath();
      ctx.fillStyle = shape.clothes === "cardigan" ? "#9f1239" : "#d99a1c";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hx - 1.9, top + 4);
      ctx.lineTo(hx + 1.9, top + 4);
      ctx.lineTo(hx + 1.2, top + 6.6);
      ctx.lineTo(hx - 1.2, top + 6.6);
      ctx.closePath();
      ctx.fillStyle = shape.clothes === "cardigan" ? "#be185d" : "#f2b92f";
      ctx.fill();
    }
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + s * 9.5, top - 0.3);
      ctx.lineTo(hx + s * 15, top + 2.5);
      ctx.lineTo(hx + s * (shape.clothes === "blazer" ? 9 : 5), top + 21);
      ctx.lineTo(hx + s * 1.2, top + 19.5);
      ctx.closePath();
      ctx.fillStyle = shade(c.clothes, -0.2);
      ctx.fill();
    }
    if (shape.clothes === "cardigan") {
      ctx.fillStyle = shade(c.clothes, 0.35);
      for (const y of [top + 14, top + 19]) {
        ctx.beginPath();
        ctx.arc(hx + 6.3, y, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // A round neck.
    ctx.beginPath();
    ctx.moveTo(hx - 7.4, top - 0.5);
    ctx.quadraticCurveTo(hx, top + 7.5, hx + 7.4, top - 0.5);
    ctx.fillStyle = skinShade;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 7.4, top - 0.5);
    ctx.quadraticCurveTo(hx, top + 7.5, hx + 7.4, top - 0.5);
    ctx.strokeStyle = shape.clothes === "sweater" ? shade(c.clothes, -0.28) : shade(c.clothes, -0.18);
    ctx.lineWidth = shape.clothes === "sweater" ? 2.8 : 1.6;
    ctx.stroke();
  }
  if (look.accessory === "earrings") {
    // A fine necklace with a little pendant.
    ctx.beginPath();
    ctx.moveTo(hx - 6.2, top - 0.5);
    ctx.quadraticCurveTo(hx, top + 7.2, hx + 6.2, top - 0.5);
    ctx.strokeStyle = "#e0a526";
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hx, top + 3.8, 1.3, 0, Math.PI * 2);
    ctx.fillStyle = "#fcd34d";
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
    const c = look.colors ?? defaultColors(look.hue);
    const H = look.hue;
    const lipstick = !!c.lips;
    const lips = c.lips ?? shade(c.skin, -0.5);
    const hairDark = shade(c.hair, -0.28);
    const hairShineColor = alpha(shade(c.hair, 0.38), shape.hair === "curly" ? 0.35 : 0.75);
    const browColor = shape.hair === "none" ? shade(c.skin, -0.55) : shade(c.hair, shape.hair === "receding" ? -0.05 : -0.15);
    const sx = shape.width;
    const sy = shape.height;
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
      const yaw = Math.max(-0.5, Math.min(0.5, cur.yaw));
      const trait = look.trait;
      // 0 while you have them, 1 once they've lost you.
      const away = Math.max(0, Math.min(1, (0.62 - att) / 0.35));
      // The keen ones grin far too much; the examiner never does.
      const faceMood =
        trait === "severe"
          ? Math.min(mood, 0.05)
          : (trait === "recruiter" || trait === "fan") && mood > 0
            ? Math.min(1, mood + 0.45)
            : mood;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Everything is drawn on a 100 × 100 grid.
      const unit = (dpr * size) / 100;
      ctx.setTransform(unit, 0, 0, unit, 0, 0);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      // A soft light behind it, brighter with the speaker's attention.
      const glow = ctx.createRadialGradient(50, 42, 4, 50, 42, 41);
      glow.addColorStop(0, `hsla(${H}, 85%, 62%, ${0.3 * att + 0.07})`);
      glow.addColorStop(1, `hsla(${H}, 85%, 62%, 0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 100, 100);

      const hx = 50 + yaw * 2.2;
      const hy = 38.5 + bob * 0.5;
      // Head-space: the nominal head, scaled to this character. Layers
      // slide a little apart as it turns, which reads as depth.
      const inHead = (dx: number, dy: number, fn: () => void) => {
        ctx.save();
        ctx.translate(hx + dx, hy + dy);
        ctx.scale(sx, sy);
        fn();
        ctx.restore();
      };
      const fx = yaw * 6.5;
      const fy = cur.pitch * 8;

      inHead(-yaw * 1.6, 0, () => {
        if (backHairPath(ctx, shape.hair)) {
          ctx.fillStyle = hairDark;
          ctx.fill();
        }
      });

      drawBody(ctx, look, shape, c, 50 + yaw * 1.2, bob * 0.3);

      // Ears: the one it turns away from shows more.
      inHead(-yaw * 1.6, 0, () => {
        for (const s of [-1, 1]) {
          const w = 4 * Math.max(0.4, 1 - Math.max(0, yaw * s) * 1.4);
          ctx.beginPath();
          ctx.ellipse(s * 20.6, 3, w, 5.6, 0, 0, Math.PI * 2);
          ctx.fillStyle = c.skin;
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(s * 20.9, 3.2, w * 0.5, 3.2, 0, 0, Math.PI * 2);
          ctx.fillStyle = shade(c.skin, -0.16);
          ctx.fill();
          if (look.accessory === "earrings") {
            ctx.beginPath();
            ctx.arc(s * 21, 11.2, 2.3, 0, Math.PI * 2);
            ctx.strokeStyle = "#f0b429";
            ctx.lineWidth = 1.1;
            ctx.stroke();
          }
        }
      });

      // The face: skin, light from above, shade on the side turned away,
      // and the hair's shadow on the forehead.
      inHead(0, 0, () => {
        headPath(ctx, shape.jaw);
        ctx.fillStyle = c.skin;
        ctx.fill();
        ctx.save();
        headPath(ctx, shape.jaw);
        ctx.clip();
        const side = ctx.createLinearGradient(-21, 0, 21, 0);
        const turned = Math.max(-1, Math.min(1, yaw * 2.5));
        side.addColorStop(0, alpha(shade(c.skin, -0.3), 0.32 + Math.max(0, -turned) * 0.25));
        side.addColorStop(0.3, alpha(c.skin, 0));
        side.addColorStop(0.7, alpha(c.skin, 0));
        side.addColorStop(1, alpha(shade(c.skin, -0.3), 0.32 + Math.max(0, turned) * 0.25));
        ctx.fillStyle = side;
        ctx.fillRect(-22, -24, 44, 48);
        const top = ctx.createRadialGradient(-6, -14, 1, -6, -14, 20);
        top.addColorStop(0, "rgba(255, 255, 255, 0.22)");
        top.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = top;
        ctx.fillRect(-22, -24, 44, 48);
        ctx.save();
        ctx.translate(yaw * 3.6, 2);
        if (frontHairPath(ctx, shape.hair)) {
          ctx.fillStyle = alpha(shade(c.skin, -0.4), 0.38);
          ctx.fill();
        }
        ctx.restore();
        ctx.restore();
        if (shape.hair === "receding") {
          // The shine on a bald head.
          ctx.beginPath();
          ctx.ellipse(-5 + yaw * 2, -17, 7, 3.2, -0.25, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
          ctx.fill();
        }
      });

      inHead(fx, fy, () => {
        const gap = 8.8;
        const eyeY = -1;
        // Cheeks.
        for (const s of [-1, 1]) {
          const blush = ctx.createRadialGradient(s * 12, 7.5, 0.5, s * 12, 7.5, 5);
          blush.addColorStop(0, `rgba(240, 100, 120, ${0.3 + Math.max(0, mood) * 0.2})`);
          blush.addColorStop(1, "rgba(240, 100, 120, 0)");
          ctx.fillStyle = blush;
          ctx.fillRect(s * 12 - 5, 2.5, 10, 10);
        }

        if (look.stubble) {
          ctx.beginPath();
          ctx.moveTo(-17.5, 7);
          ctx.bezierCurveTo(-14, 27, 14, 27, 17.5, 7);
          ctx.bezierCurveTo(11, 11, 7, 9.5, 0, 9.5);
          ctx.bezierCurveTo(-7, 9.5, -11, 11, -17.5, 7);
          ctx.closePath();
          ctx.fillStyle = alpha(c.hair, 0.16);
          ctx.fill();
        }

        if (shape.beard) {
          ctx.beginPath();
          ctx.moveTo(-20.6, -1);
          ctx.bezierCurveTo(-21, 15, -12, 30, 0, 30.5);
          ctx.bezierCurveTo(12, 30, 21, 15, 20.6, -1);
          ctx.bezierCurveTo(19, 5, 15, 9, 9.5, 11);
          ctx.bezierCurveTo(6, 10, -6, 10, -9.5, 11);
          ctx.bezierCurveTo(-15, 9, -19, 5, -20.6, -1);
          ctx.closePath();
          ctx.fillStyle = c.hair;
          ctx.fill();
          // A little texture.
          ctx.strokeStyle = alpha(shade(c.hair, -0.25), 0.7);
          ctx.lineWidth = 0.7;
          for (const [x, y] of [[-14, 12], [-8, 19], [0, 23], [8, 19], [14, 12], [-4, 15], [4, 15], [-11, 22], [11, 22]]) {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + (x < 0 ? -0.6 : 0.6), y + 1.8);
            ctx.stroke();
          }
        }

        // Nose: a soft shadow and a highlight.
        const n = shape.nose;
        ctx.beginPath();
        ctx.ellipse(yaw * 2.5, 6.4, 2.2 * n, 1.35 * n, 0, 0, Math.PI * 2);
        ctx.fillStyle = alpha(shade(c.skin, -0.32), 0.55);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(yaw * 2.5 - 0.5, 4.9 * Math.min(1, n), 0.9, 0.7, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
        ctx.fill();

        const my = shape.beard ? 13.6 : 12.6;
        if (trait === "shark" && cur.mouth < 0.05 && mood > -0.2) {
          // A one-sided grin full of teeth.
          ctx.beginPath();
          ctx.moveTo(-6, my);
          ctx.quadraticCurveTo(1, my + 0.5, 8, my - 3.6);
          ctx.quadraticCurveTo(6, my + 5.5, -1, my + 4.6);
          ctx.quadraticCurveTo(-4.5, my + 3.6, -6, my);
          ctx.closePath();
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.strokeStyle = MOUTH;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else if (trait === "sleeper" && away > 0.5) {
          // Mouth open, fast asleep.
          ctx.beginPath();
          ctx.ellipse(0, my + 1, 2.6, 3.2, 0, 0, Math.PI * 2);
          ctx.fillStyle = MOUTH;
          ctx.fill();
        } else {
          drawMouth(ctx, yaw * 1.6, my, faceMood, cur.mouth, lips, lipstick);
        }
        if (shape.beard) {
          // Moustache over the mouth.
          ctx.beginPath();
          ctx.moveTo(0, 10.8);
          ctx.bezierCurveTo(-3, 9.2, -8, 9.8, -9.8, 13);
          ctx.bezierCurveTo(-6.5, 11.8, -3, 12.2, 0, 11.8);
          ctx.bezierCurveTo(3, 12.2, 6.5, 11.8, 9.8, 13);
          ctx.bezierCurveTo(8, 9.8, 3, 9.2, 0, 10.8);
          ctx.closePath();
          ctx.fillStyle = shade(c.hair, -0.08);
          ctx.fill();
        }

        // Eyes: without the speaker's attention the lids drop.
        let lid = blinking ? 1 : Math.min(0.72, Math.max(0, (1 - att) * 0.55 + (shape.eyeOpen < 0.9 ? 0.16 : 0)));
        if (trait === "sleeper") lid = away > 0.5 ? 1 : Math.max(lid, 0.4);
        const onPhone = trait === "phone" && away > 0.3;
        for (const s of [-1, 1]) {
          const rx = 4.3 * (1 - Math.max(0, -s * yaw) * 0.3);
          const ry = 4.9 * Math.min(1.15, shape.eyeOpen + 0.12);
          drawEye(ctx, s * gap, eyeY, rx, ry, s, {
            iris: c.iris,
            lid,
            gx: onPhone ? 1 : cur.gx,
            gy: onPhone ? -1 : cur.gy,
            yaw,
            lashes: !!look.lashes,
            lidColor: shade(c.skin, -0.05),
            creaseColor: shade(c.skin, -0.55),
          });
        }

        // Eyebrows: frowning, they come down in the middle.
        const stern = shape.eyeOpen < 0.9 ? 1 : 0;
        for (const s of [-1, 1]) {
          const base = eyeY - 8.4 - Math.max(0, mood) * 1.1;
          // One eyebrow up: the doubter, and the shark sizing you up.
          const raise = s === 1 ? (trait === "sceptic" ? 4.2 : trait === "shark" ? 2.8 : 0) : 0;
          const inner = base + Math.max(0, -mood) * 2.6 + stern * 1.3 - raise;
          const outer = base - (mood > 0 ? 0.6 : 0) + stern * 0.2 - raise;
          drawBrow(ctx, s * gap, s, inner, outer, browColor, trait === "severe" ? 4.4 : stern || shape.beard ? 2.6 : 2);
        }

        if (look.accessory === "glasses") {
          const round = look.frames === "round";
          // Caricature sizes for the examiner and the nerd.
          const lens = trait === "severe" || trait === "nerd" ? 7.8 : 6.2;
          ctx.strokeStyle = trait === "nerd" || !round ? "#16121f" : "#5b4636";
          ctx.lineWidth = trait === "severe" || trait === "nerd" ? 2.2 : round ? 1.2 : 1.7;
          for (const s of [-1, 1]) {
            ctx.beginPath();
            if (round) ctx.arc(s * gap, eyeY, lens, 0, Math.PI * 2);
            else ctx.roundRect(s * gap - 6.3, eyeY - 5.6, 12.6, 10.8, 3.2);
            ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
            ctx.fill();
            ctx.stroke();
            // A glint on the lens.
            ctx.save();
            ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(s * gap + 1.5, eyeY - 4);
            ctx.lineTo(s * gap + 3.8, eyeY - 1.6);
            ctx.stroke();
            ctx.restore();
            ctx.beginPath();
            ctx.moveTo(s * (gap + lens), eyeY - 1.5);
            ctx.lineTo(s * 20 - fx, eyeY - 0.5);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(-gap + lens, eyeY - 1);
          ctx.quadraticCurveTo(0, eyeY - 3.2, gap - lens, eyeY - 1);
          ctx.stroke();
        }
      });

      inHead(yaw * 3.6, 0, () => {
        if (frontHairPath(ctx, shape.hair)) {
          ctx.fillStyle = c.hair;
          ctx.fill();
          hairShine(ctx, shape.hair, hairShineColor);
        }
      });

      if (look.accessory === "headset") {
        inHead(0, 0, () => {
          ctx.beginPath();
          ctx.ellipse(yaw * 1.5, 1, 24.2, 30, 0, Math.PI * 1.03, Math.PI * 1.97);
          ctx.strokeStyle = "#1f2433";
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(yaw * 1.5, 1, 24.2, 30, 0, Math.PI * 1.2, Math.PI * 1.45);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
          ctx.lineWidth = 0.8;
          ctx.stroke();
          const cx = -23.4 - yaw * 1.6;
          ctx.beginPath();
          ctx.roundRect(cx - 3.4, -2.5, 6.8, 11, 3);
          ctx.fillStyle = "#2b3142";
          ctx.fill();
          ctx.beginPath();
          ctx.roundRect(cx - 1.9, -0.5, 3.8, 7, 1.8);
          ctx.fillStyle = "#14b8a6";
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(cx + 1.5, 7.5);
          ctx.quadraticCurveTo(cx + 5, 17 + fy, fx - 6.8, 15 + fy);
          ctx.strokeStyle = "#1f2433";
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(fx - 6.6, 15 + fy, 1.8, 0, Math.PI * 2);
          ctx.fillStyle = "#2b3142";
          ctx.fill();
        });
      }

      if (trait) drawProps(ctx, trait, c, away, t, !!reduceMotion);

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
  }, [size, look.hue, look.accessory, look.frames, look.lashes, look.stubble, look.trait, JSON.stringify(look.shape ?? null), JSON.stringify(look.colors ?? null)]);

  return <canvas ref={canvasRef} style={{ width: size, height: size }} aria-hidden className="block" />;
}
