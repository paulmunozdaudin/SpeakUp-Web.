"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { ANALYTICS_CONSENT_EVENT, analyticsAvailable, getAnalyticsConsent, setAnalyticsConsent } from "@/lib/analytics";
import { useDict } from "@/lib/i18n";
import { hapticTap, isNativeApp } from "@/lib/native";

/** Whether the app's loading screen (components/native/app-intro) is out of
 *  the way, or on its way out. Always, where there is none. */
function subscribeToIntro(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["class"] });
  return () => observer.disconnect();
}

function introGone(): boolean {
  const { classList } = document.documentElement;
  return !classList.contains("native-app") || classList.contains("intro-leaving") || classList.contains("intro-done");
}

export function useIntroGone(): boolean {
  return useSyncExternalStore(subscribeToIntro, introGone, () => false);
}

const BUTTON =
  "flex h-14 cursor-pointer items-center justify-center rounded-2xl bg-accent px-3 text-[16px] font-semibold text-white active:opacity-80";

/** May Eloq measure how the app is used? It comes up by itself as soon as
 *  the loading screen leaves. Yes and no look exactly the same, and only
 *  they close it. Nothing is measured until this is a yes. */
export function MeasureSheet({ onAnswered }: { onAnswered: () => void }) {
  const d = useDict();
  const c = d.analyticsConsent;
  const ready = useIntroGone();
  if (!ready) return null;

  function answer(granted: boolean) {
    void hapticTap();
    setAnalyticsConsent(granted);
    onAnswered();
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      // Over everything, the first-run tutorial (z-60) included.
      className="fixed inset-0 z-[70] flex touch-none items-end bg-black/50"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={c.askTitle}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="mx-auto w-full max-w-md rounded-t-[28px] bg-surface px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-6"
      >
        <h2 className="text-[21px] font-bold leading-tight tracking-tight">{c.askTitle}</h2>
        <p className="mt-2 text-[14px] leading-snug text-muted">
          {c.ask}{" "}
          <Link href="/privacy" className="font-medium text-accent underline underline-offset-4">
            {d.appLegal.privacy}
          </Link>
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button type="button" onClick={() => answer(false)} className={BUTTON}>
            {c.reject}
          </button>
          <button type="button" onClick={() => answer(true)} className={BUTTON}>
            {c.accept}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Where it never comes up: the welcome asks by itself; "/" and /auth only
 *  pass through; the legal pages can be read before answering; and a
 *  practice is never interrupted (the phone may reload the app in the
 *  middle of one). There it waits for the next screen. */
const NOT_HERE = [
  "/welcome",
  "/auth",
  "/privacy",
  "/terms",
  "/cookies",
  "/challenges/play",
  "/practice",
  "/interview",
  "/exam",
];

function subscribeToAnswer(onChange: () => void): () => void {
  window.addEventListener(ANALYTICS_CONSENT_EVENT, onChange);
  return () => window.removeEventListener(ANALYTICS_CONSENT_EVENT, onChange);
}

const unanswered = () => isNativeApp() && analyticsAvailable() && getAnalyticsConsent() === null;

/**
 * Mounted once in the root layout: asks whoever opens the app without having
 * answered yet, on whatever screen they are — people who did the first
 * questions in the 1.0 app never see the welcome again. Only in the apps
 * that can measure (1.1+); the website has its own note
 * (components/legal/analytics-consent).
 */
export function AskToMeasure() {
  const pathname = usePathname();
  const pending = useSyncExternalStore(subscribeToAnswer, unanswered, () => false);
  // For a phone that can't store the answer: not asked again until the app
  // is next opened.
  const [answered, setAnswered] = useState(false);
  const here = pathname !== "/" && !NOT_HERE.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (!pending || answered || !here) return null;
  return <OverEverything onAnswered={() => setAnswered(true)} />;
}

function OverEverything({ onAnswered }: { onAnswered: () => void }) {
  const box = useRef<HTMLDivElement>(null);

  // Nothing behind the question answers until it is — also what appears
  // later (the screen behind may still be loading, or lead to another).
  useEffect(() => {
    const blocked = new Set<HTMLElement>();
    const block = () => {
      for (const element of document.body.children) {
        if (element === box.current || !(element instanceof HTMLElement) || element.inert) continue;
        element.inert = true;
        blocked.add(element);
      }
    };
    block();
    const observer = new MutationObserver(block);
    observer.observe(document.body, { childList: true });
    return () => {
      observer.disconnect();
      blocked.forEach((element) => (element.inert = false));
    };
  }, []);

  return (
    <div ref={box}>
      <MeasureSheet onAnswered={onAnswered} />
    </div>
  );
}
