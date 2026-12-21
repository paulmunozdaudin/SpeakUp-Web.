"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Mic, Briefcase, GraduationCap, Presentation } from "lucide-react";
import { useDict, useLocale } from "@/lib/i18n";
import { PAYWALL_COPY, storeCopy } from "@/lib/paywall-copy";
import { isNativeApp } from "@/lib/native";
import { getTeaserResult, type TeaserResult } from "@/lib/voice-teaser";
import { VOICE_TEASER_COPY } from "@/lib/voice-teaser-copy";
import { TeaserResultView } from "@/components/onboarding/voice-teaser";
import { cn } from "@/utils/cn";

const CHALLENGE_TYPES = ["improvise", "reading", "explain", "noFillers", "story"] as const;
/** Illustrative only: the shape of a rising score, not anyone's data. */
const CURVE = [44, 49, 47, 55, 58, 63, 61, 69, 72];

/**
 * "Here's what you get": four cards that slide by themselves (and can be
 * swiped), each showing a thing Premium gives — drawn like the app shows
 * it, so it reads at a glance.
 */
export function PremiumCarousel({ className, active = false }: { className?: string; active?: boolean }) {
  const d = useDict();
  const { locale } = useLocale();
  const p = storeCopy(PAYWALL_COPY[locale]);
  const s = p.slides;
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const touched = useRef(false);
  // In the apps the first card is never an example: it is the person's own
  // 10-second result from the first questions, or it is left out. (The
  // website keeps its card as it is.)
  const [app, setApp] = useState<{ native: boolean; teaser: TeaserResult | null }>({ native: false, teaser: null });
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setApp({ native: isNativeApp(), teaser: isNativeApp() ? getTeaserResult() : null });
  }, []);
  const showAnalysis = !app.native || app.teaser !== null;
  const COUNT = showAnalysis ? 4 : 3;

  // Advance every few seconds until the person swipes it themselves.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (touched.current || !track.current) return;
      const next = (index + 1) % COUNT;
      track.current.scrollTo({ left: next * track.current.clientWidth, behavior: "smooth" });
    }, 3500);
    return () => window.clearInterval(timer);
  }, [index, COUNT]);

  // Title on top, the picture of it below: every card the same height.
  const card = "flex h-[188px] w-full shrink-0 snap-center flex-col gap-3 rounded-3xl bg-surface p-5";
  const title = "text-[20px] font-bold leading-tight tracking-tight";

  return (
    <div className={className}>
      <p className="mb-3 text-center text-[15px] font-medium text-muted">{active ? p.carouselTitleActive : p.carouselTitle}</p>
      <div
        ref={track}
        onPointerDown={() => (touched.current = true)}
        onScroll={(event) => {
          const el = event.currentTarget;
          setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto"
        style={{ scrollbarWidth: "none" }}
      >
        {app.teaser && (
          <div className={card}>
            <p className={title}>{VOICE_TEASER_COPY[locale].paywallTitle}</p>
            <div className="w-full">
              <TeaserResultView result={app.teaser} compact />
            </div>
          </div>
        )}
        {!app.native && (
          <div className={card}>
            <p className={title}>{s.analysis.title}</p>
            <div className="w-full space-y-1.5 text-[13px]">
              <div className="flex items-center gap-2 rounded-xl bg-background/60 px-2.5 py-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-success" />
                <span className="flex-1 truncate text-muted">{s.analysis.strongest}</span>
                <span className="font-semibold">{s.analysis.strongestValue}</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-background/60 px-2.5 py-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-warning" />
                <span className="flex-1 truncate text-muted">{s.analysis.improve}</span>
                <span className="font-semibold">{s.analysis.improveValue}</span>
              </div>
              <p className="border-l-2 border-accent pl-2 text-[12.5px] leading-snug">{s.analysis.tip}</p>
            </div>
          </div>
        )}

        <div className={card}>
          <p className={title}>{s.challenges.title}</p>
          <ul className="grid w-full grid-cols-2 gap-1.5">
            {CHALLENGE_TYPES.slice(0, 4).map((type) => (
              <li key={type} className="flex items-center gap-2 rounded-xl bg-background/60 px-2.5 py-1 text-[13px]">
                <Mic className="h-3.5 w-3.5 shrink-0 text-accent" />
                <span className="flex-1 truncate">{d.challenges.types[type].name}</span>
                <Check className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={3} />
              </li>
            ))}
          </ul>
        </div>

        <div className={card}>
          <p className={title}>{s.progress.title}</p>
          <div className="w-full">
            <svg viewBox="0 0 160 70" className="h-[84px] w-full" aria-hidden>
              <polyline
                fill="none"
                stroke="var(--accent)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={CURVE.map((v, i) => `${(i / (CURVE.length - 1)) * 150 + 5},${65 - ((v - 40) / 35) * 58}`).join(" ")}
              />
              <circle cx="155" cy={65 - ((CURVE[CURVE.length - 1] - 40) / 35) * 58} r="4.5" fill="var(--accent)" />
            </svg>
            <p className="mt-1 text-[12px] text-muted">{s.progress.caption}</p>
          </div>
        </div>

        <div className={card}>
          <p className={title}>{s.modes.title}</p>
          <ul className="grid w-full grid-cols-2 gap-1.5">
            {[
              { icon: Presentation, label: d.modes.presentation },
              { icon: Briefcase, label: d.modes.interview },
              { icon: GraduationCap, label: d.modes["oral-exam"] },
            ].map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2 rounded-xl bg-background/60 px-2.5 py-1.5 text-[13px]">
                <Icon className="h-3.5 w-3.5 shrink-0 text-accent" />
                <span className="flex-1 truncate">{label}</span>
                <Check className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={3} />
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
        {Array.from({ length: COUNT }, (_, i) => (
          <span
            key={i}
            className={cn("h-1.5 rounded-full transition-all", i === index ? "w-5 bg-accent" : "w-1.5 bg-foreground/20")}
          />
        ))}
      </div>
    </div>
  );
}
