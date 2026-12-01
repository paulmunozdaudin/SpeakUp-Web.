"use client";

import Link from "next/link";
import { ArrowRight, Check, Zap } from "lucide-react";
import { useMounted } from "@/hooks/use-mounted";
import { useDict } from "@/lib/i18n";
import { DAILY_BONUS_XP, dailyChallenge } from "@/lib/challenges";
import { CHALLENGE_ICONS } from "@/components/challenges/challenge-icons";

/** Today's challenge, as the one thing to do on the screen: what it is,
 *  how long it takes, what it gives, and a single button. */
export function DailyHero({ done, loading }: { done: boolean; loading?: boolean }) {
  const d = useDict();
  const a = d.appUi;
  const c = d.challenges;
  // Which challenge is "today's" depends on the device's date, and this
  // page is prerendered when the site is built — so it is only filled in
  // once mounted, never baked into the HTML.
  const mounted = useMounted();
  const daily = mounted ? dailyChallenge() : null;
  const Icon = daily ? CHALLENGE_ICONS[daily.type] : null;

  return (
    <section className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(140deg,#7c6cf9_0%,#4f46e5_55%,#2563eb_100%)] p-5 text-white shadow-[0_24px_60px_-24px_#4f46e5]">
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10" />
      <div aria-hidden className="pointer-events-none absolute -bottom-16 -right-2 h-36 w-36 rounded-full bg-white/5" />
      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11.5px] font-bold uppercase tracking-[0.07em] text-white/80">
            {a.todayChallenge}
          </span>
          {!loading &&
            (done ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold">
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
                {c.dailyDone}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#facc15] px-2.5 py-1 text-xs font-bold text-[#422006]">
                <Zap className="h-3.5 w-3.5" fill="currentColor" />+{DAILY_BONUS_XP} XP
              </span>
            ))}
        </div>
        <div className="mt-3.5 flex items-center gap-4">
          <span className="relative flex h-[74px] w-[74px] shrink-0 items-center justify-center rounded-full border-[6px] border-white/25 bg-white/10">
            {done ? (
              <Check className="h-8 w-8" strokeWidth={3} />
            ) : (
              <span className="flex flex-col items-center leading-none">
                <b className="text-xl">1</b>
                <span className="mt-0.5 text-[10px] opacity-80">{a.minuteShort}</span>
              </span>
            )}
            <span className="absolute -bottom-2.5 -right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#4338ca]">
              {Icon && <Icon className="h-4 w-4" />}
            </span>
          </span>
          <div className="min-w-0">
            <h2 className="min-h-[26px] text-[23px] font-bold leading-[1.1] tracking-tight">
              {daily ? c.types[daily.type].name : ""}
            </h2>
            <p className="mt-1.5 line-clamp-2 min-h-[36px] text-[13px] leading-snug text-white/80">
              {daily ? c.types[daily.type].description : ""}
            </p>
          </div>
        </div>
        <Link
          href={daily ? `/challenges/play?type=${daily.type}${done ? "" : "&daily=1"}` : "/challenges"}
          className="mt-4 flex h-[50px] items-center justify-center gap-2 rounded-[18px] bg-white text-base font-semibold text-[#4338ca]"
        >
          {done ? d.appHome.repeat : a.startNow}
          <ArrowRight className="h-4.5 w-4.5" />
        </Link>
      </div>
    </section>
  );
}
