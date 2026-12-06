"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Gauge, Mic, Sparkles, Timer } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useDict } from "@/lib/i18n";
import { hapticTap } from "@/lib/native";
import { cn } from "@/utils/cn";

const SEEN_KEY = "eloq-tutorial-seen";

/** Whether the first-run tutorial was already shown (or skipped) here. */
export function tutorialSeen(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    window.localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Private mode: it may show again next time, which is harmless.
  }
}

const STEP_ICONS: LucideIcon[] = [Sparkles, Mic, Timer, Gauge];

/**
 * The first thing a new user sees on Home: four short screens on how a
 * challenge works, ending on the button that starts their first one.
 * Shown once (and again from Settings → "See the tutorial again").
 */
export function FirstRunTutorial({ startHref, onClose }: { startHref: string; onClose: () => void }) {
  const t = useDict().appUi.tutorial;
  const router = useRouter();
  const [step, setStep] = useState(0);
  const last = step === t.steps.length - 1;
  const Icon = STEP_ICONS[step] ?? Sparkles;

  function close() {
    markSeen();
    onClose();
  }

  function next() {
    void hapticTap();
    if (!last) {
      setStep((s) => s + 1);
      return;
    }
    markSeen();
    router.push(startHref);
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.steps[0].title}
      className="fixed inset-0 z-[60] flex flex-col bg-background px-6 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-[calc(env(safe-area-inset-top)+14px)]"
    >
      <div className="mx-auto flex w-full max-w-md justify-end">
        <button
          type="button"
          onClick={close}
          className="h-9 cursor-pointer px-1 text-[15px] font-medium text-muted"
        >
          {t.skip}
        </button>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center text-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="flex flex-col items-center"
          >
            <span
              className={cn(
                "flex items-center justify-center rounded-full text-white",
                step === 1 ? "h-[112px] w-[112px] bg-accent" : "h-[96px] w-[96px] bg-accent/90",
              )}
            >
              <Icon className={step === 1 ? "h-12 w-12" : "h-10 w-10"} strokeWidth={1.8} />
            </span>
            <h1 className="mt-9 text-[30px] font-bold leading-[1.1] tracking-tight">{t.steps[step].title}</h1>
            <p className="mt-3 max-w-[20rem] text-[17px] leading-snug text-muted">{t.steps[step].text}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex justify-center gap-2" aria-hidden>
          {t.steps.map((_, index) => (
            <span
              key={index}
              className={cn(
                "h-2 rounded-full transition-all",
                index === step ? "w-6 bg-accent" : "w-2 bg-foreground/20",
              )}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={next}
          className="flex h-[56px] w-full cursor-pointer items-center justify-center rounded-2xl bg-accent text-[17px] font-semibold text-white active:opacity-80"
        >
          {last ? t.start : t.next}
        </button>
      </div>
    </div>
  );
}
