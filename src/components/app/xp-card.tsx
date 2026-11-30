"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Zap } from "lucide-react";
import { useDict } from "@/lib/i18n";
import { fill, type computeChallengeProgress } from "@/lib/challenges";
import { Ring } from "@/components/app/ring";

/** The colour of XP everywhere in the app: it reads as a reward. */
export const XP_COLOR = "#facc15";

/**
 * Level and XP as the app's scoreboard: the level in a ring that fills up
 * towards the next one, the XP total in big, and how much is left.
 */
export function XpCard({
  progress,
  href,
}: {
  progress: ReturnType<typeof computeChallengeProgress>;
  href?: string;
}) {
  const d = useDict();
  const a = d.appUi;
  const c = d.challenges;
  const { level, xp } = progress;
  const nextLevelName = level.next === null ? null : c.levels[level.index + 1];
  const percent = Math.round(level.progress * 100);

  const body = (
    <>
      <Ring value={percent} size={68} thickness={7} color={XP_COLOR} track="rgba(250,204,21,0.14)">
        <span className="text-[26px] font-extrabold leading-none">{level.index + 1}</span>
        <span className="mt-0.5 text-[8.5px] font-bold uppercase tracking-[0.08em] text-muted">{c.level}</span>
      </Ring>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-[17px] font-bold leading-tight tracking-tight">{c.levels[level.index]}</p>
          <p
            className="flex shrink-0 items-center gap-1 text-[24px] font-extrabold leading-none tabular-nums"
            style={{ color: XP_COLOR }}
          >
            <Zap className="h-5 w-5" fill="currentColor" />
            {xp}
            <span className="text-[13px] font-bold">XP</span>
          </p>
        </div>
        <span className="mt-2.5 block h-2.5 overflow-hidden rounded-full bg-white/10">
          <motion.span
            className="block h-full rounded-full bg-[linear-gradient(90deg,#f59e0b,#facc15)]"
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(4, percent)}%` }}
            transition={{ duration: 0.9, ease: "easeOut" }}
          />
        </span>
        <p className="mt-1.5 truncate text-[12.5px] text-muted">
          {level.next !== null && nextLevelName
            ? fill(c.xpToNext, { xp: level.next - xp, level: nextLevelName })
            : a.xpMaxLevel}
        </p>
      </div>
    </>
  );

  const className =
    "flex items-center gap-4 rounded-3xl border border-[#facc15]/20 bg-[linear-gradient(140deg,rgba(250,204,21,0.1),#131316_55%)] p-4";
  return href ? (
    <Link href={href} className={className}>
      {body}
    </Link>
  ) : (
    <section className={className}>{body}</section>
  );
}
