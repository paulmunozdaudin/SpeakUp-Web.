"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useBeats } from "@/hooks/use-beats";
import { useDict } from "@/lib/i18n";
import { hapticTap } from "@/lib/native";
import { cleanName } from "@/lib/onboarding";
import { cn } from "@/utils/cn";
import { Breakable, GAINS } from "./pictures";
import type { ScreenProps } from "./steps";
import { MainButton, OneByOne, Screen, Title, withName } from "./ui";

/** Whether the phone enlarges the text so much that three cards don't fit in
 *  a row (Android applies its font size inside the app too). */
function textIsLarge(): boolean {
  const probe = document.createElement("div");
  probe.textContent = "x";
  probe.className = "invisible absolute text-[16px] leading-none";
  document.body.appendChild(probe);
  const height = probe.offsetHeight;
  probe.remove();
  return height > 19;
}

const NOTHING = [] as const;
/** Each card that breaks, and the button. */
const LOSE_TIMES = [900, 1700, 2500, 3300] as const;

/** What they gain and what they lose: the same screen, so the cards stay in
 *  their place when the light goes out. */
export function GainScreen({ step, answers, next }: ScreenProps) {
  const o = useDict().onboarding;
  const { gain, lose } = o.screens;
  const losing = step === "blackout";
  const [stacked] = useState(textIsLarge);
  const { beat, finish } = useBeats(step, losing ? LOSE_TIMES : NOTHING, (beat) => {
    if (beat <= GAINS.length) void hapticTap();
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col" onClick={finish}>
      <Screen
        fades={false}
        header={
          // One over the other: the taller one sets the room for both.
          <div className="grid">
            <div className={cn("[grid-area:1/1]", losing && "invisible")}>
              <Title key={String(losing)} title={withName(gain.title, cleanName(answers.name ?? ""))} subtitle={gain.subtitle} />
            </div>
            <div className={cn("[grid-area:1/1]", !losing && "invisible")}>
              <p className="mb-1.5 text-[16px] leading-snug text-muted">{lose.before}</p>
              <Title key={String(losing)} title={lose.title} />
            </div>
          </div>
        }
        footer={
          <MainButton disabled={losing && beat < LOSE_TIMES.length} onClick={() => next()}>
            {o.continue}
          </MainButton>
        }
      >
        <OneByOne className={cn("mt-7", stacked ? "space-y-3" : "grid grid-cols-3 gap-2 space-y-0")}>
          {GAINS.map((picture, i) => {
            const lost = losing && beat > i;
            return (
              <div key={i}>
                <div
                  className={cn(
                    "flex rounded-2xl border px-2 py-4",
                    stacked ? "items-center gap-4 px-4" : "min-h-[164px] flex-col items-center gap-3 text-center",
                    losing ? "border-white/10 bg-white/[0.05]" : "border-border bg-surface",
                  )}
                >
                  <Breakable picture={picture} broken={lost} />
                  <p
                    className={cn(
                      "text-balance text-[17px] font-semibold leading-tight decoration-danger decoration-[2.5px]",
                      lost && "text-white/50 line-through",
                    )}
                  >
                    {gain.cards[i]}
                  </p>
                </div>
                <motion.p
                  aria-hidden={!losing}
                  className={cn("mt-2 text-balance text-[15px] font-medium leading-snug text-[#fca5a5]", !stacked && "px-0.5 text-center")}
                  initial={false}
                  animate={lost ? { opacity: 1, y: 0 } : { opacity: 0, y: -6 }}
                  transition={{ duration: lost ? 0.25 : 0 }}
                >
                  {lose.losses[i]}
                </motion.p>
              </div>
            );
          })}
        </OneByOne>
      </Screen>
    </div>
  );
}
