"use client";

import { useEffect, useRef, useState } from "react";
import s from "./challenge-report.module.css";

/* The drawing's own measures, in a 112 × 112 box. */
const CENTER = 56;
const OUTER = 56;
const INNER = 33.6;
const THICK = OUTER - INNER;
/** Half the gap between two parts. */
const HALF_GAP = 1.4;

export interface RingPart {
  score: number;
  /** Share of the circle, 0–1; all together, 1. */
  share: number;
  color: string;
}

type Point = [number, number];
const at = ([x, y]: Point) => `${(CENTER + x).toFixed(2)} ${(CENTER + y).toFixed(2)}`;

/** A piece of ring with parallel sides and round corners. */
function segment(from: number, to: number, inner: number, outer: number, inRadius: number, outRadius: number): string {
  const half = (outer - inner) / 2;
  const rIn = Math.min(inRadius, half);
  const rOut = Math.min(outRadius, half);
  const side = (angle: number, sign: number) => {
    const along: Point = [Math.sin(angle), -Math.cos(angle)];
    const across: Point = [sign * Math.cos(angle), sign * Math.sin(angle)];
    const corner = (radius: number, r: number, outside: boolean) => {
      const center = outside ? radius - r : radius + r;
      const d = HALF_GAP + r;
      const t = Math.sqrt(center * center - d * d);
      const x = d * across[0] + t * along[0];
      const y = d * across[1] + t * along[1];
      const k = radius / center;
      return { line: [x - r * across[0], y - r * across[1]] as Point, arc: [x * k, y * k] as Point };
    };
    return { out: corner(outer, rOut, true), in: corner(inner, rIn, false) };
  };
  const a = side(from, 1);
  const b = side(to, -1);
  const big = to - from > Math.PI ? 1 : 0;
  return (
    `M${at(a.out.arc)}A${outer} ${outer} 0 ${big} 1 ${at(b.out.arc)}` +
    `A${rOut} ${rOut} 0 0 1 ${at(b.out.line)}L${at(b.in.line)}` +
    `A${rIn} ${rIn} 0 0 1 ${at(b.in.arc)}A${inner} ${inner} 0 ${big} 0 ${at(a.in.arc)}` +
    `A${rIn} ${rIn} 0 0 1 ${at(a.in.line)}L${at(a.out.line)}A${rOut} ${rOut} 0 0 1 ${at(a.out.arc)}Z`
  );
}

/** How thick the colour is for a score: under 100, some pale always shows. */
function thickness(score: number): number {
  if (score >= 100) return THICK;
  if (score <= 0) return 0;
  const share = score >= 65 ? score / 100 : Math.max(0.19, (score / 100) * 1.05 + 0.04);
  return Math.min(THICK - 3.5, THICK * share);
}

/** The widest number that stays clear of the colours. */
const MAX_NUMBER = 58;

const PALE_MS = 250;
const GROW_MS = 1000;

/** The total inside a ring with one piece per part, as wide as the part
 *  weighs and as thick as its score. It grows once, on opening. */
export function ScorePartsRing({ parts, score, label }: { parts: RingPart[]; score: number; label: string }) {
  const [calm] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [grown, setGrown] = useState(calm ? 1 : 0);
  const [stage, setStage] = useState<"empty" | "pale" | "color">(calm ? "color" : "empty");

  useEffect(() => {
    if (calm) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setStage("pale"));
    });
    const timer = setTimeout(() => {
      setStage("color");
      let start: number | null = null;
      const step = (now: number) => {
        start ??= now;
        const x = Math.min(1, (now - start) / GROW_MS);
        setGrown(1 - (1 - x) ** 4);
        if (x < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, PALE_MS);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [calm]);

  // With large text, "100" would run over the ring: it shrinks to fit.
  const number = useRef<HTMLSpanElement>(null);
  const [fit, setFit] = useState(1);
  useEffect(() => {
    const element = number.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setFit(Math.min(1, MAX_NUMBER / Math.max(1, element.offsetWidth))));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const pieces = parts.map((part, i) => {
    const before = parts.slice(0, i).reduce((sum, other) => sum + other.share, 0);
    const from = before * 2 * Math.PI;
    const to = (before + part.share) * 2 * Math.PI;
    const thick = thickness(part.score) * grown;
    return {
      color: part.color,
      pale: segment(from, to, INNER, OUTER, 6, 8),
      full:
        thick < 0.6
          ? ""
          : segment(from, to, INNER, INNER + thick, Math.min(6, thick / 2), thick >= THICK - 0.01 ? 8 : Math.min(6, thick / 2)),
    };
  });

  return (
    <span className={s.ring}>
      <svg viewBox="0 0 112 112" role="img" aria-label={label}>
        {pieces.map((piece, i) => (
          <g key={i} fill={piece.color}>
            <path className={s.pale} style={stage === "empty" ? { opacity: 0 } : undefined} d={piece.pale} />
            <path d={piece.full} />
          </g>
        ))}
      </svg>
      <b style={stage === "color" ? undefined : { opacity: 0 }}>
        <span ref={number} style={fit < 1 ? { transform: `scale(${fit})` } : undefined}>
          {Math.round(score * grown)}
        </span>
      </b>
    </span>
  );
}
