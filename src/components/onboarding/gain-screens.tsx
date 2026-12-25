"use client";

import { useRef } from "react";
import { motion } from "framer-motion";
import { useBeats } from "@/hooks/use-beats";
import { useDict } from "@/lib/i18n";
import { cleanName } from "@/lib/onboarding";
import { cn } from "@/utils/cn";
import { Breakable, GAINS } from "./pictures";
import type { ScreenProps } from "./steps";
import { MainButton, Screen, Shown, Title, withName } from "./ui";

/* Each thing comes in whole and is read before the next one moves. */

/** The title after their name, the subtitle, each card and the button. */
const GAIN_TIMES = [800, 2000, 4200, 6000, 7800, 9100] as const;
/** From a card that comes in to its line (seconds). */
const LINE_IN = 0.6;
/** The title, the subtitle, each card that breaks and the button. */
const LOSE_TIMES = [300, 1100, 2800, 4500, 6200, 7600] as const;
/** From a card that breaks to what is lost (seconds). */
const LOSS_IN = 0.5;

/** What they gain and what they lose: the same screen, so the cards stay in
 *  their place when the light goes out. */
export function GainScreen({ step, answers, next }: ScreenProps) {
  const o = useDict().onboarding;
  const { gain, lose } = o.screens;
  const losing = step === "blackout";
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const times = losing ? LOSE_TIMES : GAIN_TIMES;
  const { beat, done } = useBeats(step, times, (beat) => {
    const card = beat - 3;
    if (card < 0 || card >= GAINS.length) return;
    // With big letters they don't all fit: each one is seen in its turn.
    rows.current[card]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });

  // Their name first, when it opens the title.
  const name = cleanName(answers.name ?? "");
  const whole = withName(gain.title, name);
  const start = name && whole.startsWith(`${name},`) ? `${name},` : "";
  const title = (
    <>
      {start}
      <motion.span initial={false} animate={{ opacity: !start || losing || beat > 0 ? 1 : 0 }} transition={{ duration: 0.8, ease: "easeInOut" }}>
        {whole.slice(start.length)}
      </motion.span>
    </>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Screen
        // Over the light: there it would be seen before the screen goes dark.
        fades={!losing}
        header={
          // One over the other: the taller one sets the room for both.
          <div className="grid">
            <div className={cn("[grid-area:1/1]", losing && "invisible")}>
              <Title key={String(losing)} title={title} subtitle={<Shown when={losing || beat > 1}>{gain.subtitle}</Shown>} />
            </div>
            <div className={cn("[grid-area:1/1]", !losing && "invisible")}>
              <Title
                key={String(losing)}
                title={<Shown when={losing && beat > 0}>{lose.title}</Shown>}
                subtitle={<Shown when={losing && beat > 1}>{lose.subtitle}</Shown>}
              />
            </div>
          </div>
        }
        footer={
          <MainButton disabled={beat < times.length} onClick={() => next()}>
            {o.continue}
          </MainButton>
        }
      >
        <div className="space-y-3">
          {GAINS.map((picture, i) => {
            const lost = losing && beat > i + 2;
            const here = losing || beat > i + 2;
            return (
              <motion.div
                key={i}
                initial={false}
                animate={{ opacity: here ? 1 : 0, y: here ? 0 : 12 }}
                transition={here ? { duration: 0.9, ease: [0.22, 1, 0.36, 1] } : { duration: 0 }}
                ref={(row) => {
                  rows.current[i] = row;
                }}
                className={cn(
                  "flex min-h-[104px] scroll-my-4 items-center gap-4 rounded-3xl px-5 py-4 transition-colors duration-500",
                  losing ? "bg-white/[0.06]" : "bg-accent-soft/60 dark:bg-white/[0.05]",
                )}
              >
                <Breakable picture={picture} broken={lost} />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-balance text-[20px] font-semibold leading-tight transition-colors duration-900", lost && "text-white/50")}>
                    {/* Crossed out as if by hand, also over two lines. */}
                    <span
                      className={cn(
                        "bg-[linear-gradient(var(--danger),var(--danger))] bg-[position:0_58%] bg-no-repeat transition-[background-size] duration-900 ease-in-out",
                        lost ? "bg-[length:100%_2.5px]" : "bg-[length:0%_2.5px]",
                      )}
                    >
                      {gain.cards[i]}
                    </span>
                  </p>
                  {/* One over the other: what they gain goes out before what they lose comes in. */}
                  <div className="mt-1 grid text-pretty text-[16px] leading-snug">
                    <motion.p
                      aria-hidden={lost}
                      className="text-muted [grid-area:1/1]"
                      initial={false}
                      animate={{ opacity: here && !lost ? 1 : 0 }}
                      transition={{ duration: lost ? 0.4 : here ? 0.7 : 0, delay: losing || done || !here ? 0 : LINE_IN, ease: "easeInOut" }}
                    >
                      {gain.lines[i]}
                    </motion.p>
                    <motion.p
                      aria-hidden={!lost}
                      className="font-medium text-[#fca5a5] [grid-area:1/1]"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: lost ? 1 : 0 }}
                      transition={{ duration: lost ? 0.9 : 0, delay: lost && !done ? LOSS_IN : 0, ease: "easeInOut" }}
                    >
                      {lose.losses[i]}
                    </motion.p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </Screen>
    </div>
  );
}
