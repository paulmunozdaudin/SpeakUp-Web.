"use client";

import { motion } from "framer-motion";
import { cn } from "@/utils/cn";

/** A circular progress ring with anything in its centre — the app's way of
 *  showing a score or how far along something is. */
export function Ring({
  value,
  size,
  thickness = 8,
  color,
  track = "color-mix(in srgb, var(--foreground) 10%, transparent)",
  animate = true,
  className,
  children,
}: {
  /** 0–100 */
  value: number;
  size: number;
  thickness?: number;
  color: string;
  track?: string;
  animate?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(100, Math.max(0, value)) / 100);

  return (
    <div
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={thickness} stroke={track} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={thickness}
          strokeLinecap="round"
          stroke={color}
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: animate ? circumference : offset }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: animate ? 1 : 0.3, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

/** Green / amber / red for a 0–100 score, matching the rest of the app. */
export function scoreColor(score: number): string {
  if (score >= 75) return "#22c55e";
  if (score >= 50) return "#f59e0b";
  return "#ef4444";
}
