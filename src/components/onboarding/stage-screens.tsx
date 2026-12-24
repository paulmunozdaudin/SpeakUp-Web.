"use client";

import { useEffect, useEffectEvent } from "react";
import { motion } from "framer-motion";
import { Briefcase, Lightbulb, MessageCircle } from "lucide-react";
import { useBeats } from "@/hooks/use-beats";
import { useDict } from "@/lib/i18n";
import { hapticSuccess, hapticTap } from "@/lib/native";
import { cleanName } from "@/lib/onboarding";
import { cn } from "@/utils/cn";
import { BLINK, Enter, Lectern, Scene, SceneTitle, speechLength, Spoken, Struck, withName, type Light } from "./scene";
import type { ScreenProps } from "./steps";

const ICONS = [Briefcase, Lightbulb, MessageCircle];

const TIMES = {
  // The light, three cards and the button.
  light: [300, 1250, 1600, 1950, 2400],
  // Two blinks, dark with the microphone in red, three losses, what they
  // have in common and the button.
  blackout: [550, 1250, 1650, 2250, 2850, 3300, 3950],
  // The light comes back, the words and the button.
  good_news: [450, 1250, 2450],
} as const;

/** Taps of the phone on the blows. */
const HITS = { light: [1, 2, 3, 4], blackout: [2, 3, 4, 5], good_news: [] };

/**
 * Screens 3, 4 and 5 are one: the same lectern and the same cards, and only
 * the light changes. It stays on screen from one to the next (`stage` in
 * ./steps), so nothing moves from its place.
 */
export function StageScreen({ step, answers, next, setLight }: ScreenProps) {
  const o = useDict().onboarding;
  const t = o.scenes;
  const part = step as keyof typeof TIMES;
  const beats = useBeats(part, TIMES[part], (beat) => {
    if ((HITS[part] as number[]).includes(beat)) void hapticTap();
    else if (part === "good_news" && beat === 1) void hapticSuccess();
  });
  const { beat, done } = beats;

  const isLight = part === "light";
  const isNews = part === "good_news";
  const isDark = part === "blackout" && beat >= 2;

  const light: Light = isDark ? "out" : part === "blackout" ? (beat === 1 ? "flicker" : "on") : beat >= 1 ? "on" : isNews ? "out" : "off";

  // The background goes with it. Until the light starts to come back, what
  // there was before stays.
  const paint = useEffectEvent((value: "on" | "flicker" | "out") => setLight(value));
  const room = part === "blackout" ? (isDark ? "out" : beat === 1 ? "flicker" : "on") : isNews && beat === 0 ? null : "on";
  useEffect(() => {
    if (room) paint(room);
  }, [room]);
  useEffect(() => () => paint("on"), []);

  const lost = (i: number) => part === "blackout" && beat >= 3 + i;
  const newsTitle = t.goodNews.title;

  return (
    <Scene
      beats={beats}
      ready={beat >= TIMES[part].length}
      button={isLight ? o.continue : isNews ? t.goodNews.button : t.blackout.button}
      onNext={() => next()}
      picture={<Lectern light={light} slow={isNews && !done} micRed={part === "blackout" && beat === 2} />}
    >
      {isNews ? (
        <div key="news" className="flex flex-1 flex-col justify-center pb-[8dvh] text-center">
          <SceneTitle className="text-[36px]">
            <Spoken text={newsTitle} on={beat >= 2} done={done} pace={1.3} />
          </SceneTitle>
          <p className="mx-auto mt-5 max-w-sm text-pretty text-[18px] leading-normal text-muted">
            <Spoken text={t.goodNews.text} on={beat >= 2} done={done} after={speechLength(newsTitle, 1.3)} pace={0.8} />
          </p>
        </div>
      ) : (
        <motion.div
          key="stage"
          className="flex flex-1 flex-col"
          initial={false}
          animate={light === "flicker" ? BLINK : { opacity: 1, transition: { duration: 0.15 } }}
        >
          {/* Both titles take the same place, whichever is longer. */}
          <div className="grid text-center" key={part}>
            <motion.div
              className="col-start-1 row-start-1 self-center"
              initial={false}
              animate={{ opacity: isDark ? 0 : 1 }}
              transition={{ duration: 0.1 }}
              aria-hidden={!isLight}
            >
              {isLight ? (
                <SceneTitle className="text-[27px]">
                  <Spoken text={withName(t.light.title, cleanName(answers.name ?? ""))} on={beat >= 1} done={done} />
                </SceneTitle>
              ) : (
                <p className="text-balance text-[27px] font-bold leading-[1.12] tracking-tight">
                  {withName(t.light.title, cleanName(answers.name ?? ""))}
                </p>
              )}
            </motion.div>
            <div className={cn("col-start-1 row-start-1 self-center", isLight && "invisible")} aria-hidden={isLight}>
              {isLight ? (
                <p className="text-balance text-[27px] font-bold leading-[1.12] tracking-tight">{t.blackout.title}</p>
              ) : (
                <SceneTitle className="text-[27px]">
                  <Spoken text={t.blackout.title} on={beat >= 6} done={done} />
                </SceneTitle>
              )}
              <p className="mt-1.5 text-[18px] text-muted">
                <Spoken text={t.blackout.text} on={beat >= 6} done={done} after={speechLength(t.blackout.title)} />
              </p>
            </div>
          </div>

          <ul className="mt-3 flex flex-1 flex-col justify-center gap-[clamp(0px,1.6dvh-9px,8px)]">
            {t.light.cards.map((card, i) => {
              const Icon = ICONS[i];
              return (
                <li key={i}>
                  <Enter on={!isLight || beat >= 2 + i}>
                    <motion.div
                      className={cn(
                        "flex min-h-[46px] items-center gap-2.5 rounded-2xl border px-3 py-1.5",
                        isDark ? "border-white/8 bg-white/[0.03]" : "border-border bg-surface shadow-[0_6px_18px_-10px] shadow-accent/40",
                      )}
                      initial={false}
                      animate={{ scale: lost(i) ? [1, 0.965, 1] : 1 }}
                      transition={{ duration: 0.25 }}
                    >
                      <Icon className={cn("h-4.5 w-4.5 shrink-0", isDark ? "text-white/30" : "text-accent dark:text-[#a5b4fc]")} />
                      <span className={cn("text-[16px] font-semibold leading-snug tracking-tight", isDark && (lost(i) ? "text-white/40" : "text-white/75"))}>
                        {part === "blackout" ? <Struck struck={lost(i)}>{card}</Struck> : card}
                      </span>
                    </motion.div>
                  </Enter>
                  <motion.p
                    className="px-1 pb-1 pt-1 text-right text-[15px] font-medium leading-snug text-[#fca5a5]"
                    aria-hidden={isLight}
                    initial={false}
                    animate={lost(i) ? { opacity: 1, x: 0 } : { opacity: 0, x: -8 }}
                    transition={lost(i) ? { duration: 0.25, delay: done ? 0 : 0.18 } : { duration: 0 }}
                  >
                    {t.blackout.replies[i]}
                  </motion.p>
                </li>
              );
            })}
          </ul>
        </motion.div>
      )}
    </Scene>
  );
}
