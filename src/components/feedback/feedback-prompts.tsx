"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useIntroGone } from "@/components/analytics/measure-sheet";
import { usePremium } from "@/hooks/use-premium";
import { analyticsAvailable, getAnalyticsConsent } from "@/lib/analytics";
import {
  appAsked,
  enoughPractices,
  flushFeedback,
  leftFreshResult,
  markAppAsked,
  practiceAsked,
  practiceToAsk,
  type AskedPractice,
} from "@/lib/feedback";
import { isNativeApp } from "@/lib/native";
import { listSessions } from "@/services/sessions.service";
import { FeedbackSheet } from "./feedback-sheet";

/** Time away after which coming back counts as opening the app again. */
const AWAY_MS = 30 * 60_000;

/** Leaving a result for one of these asks nothing yet: they are on their way
 *  to practise again, or it is the Premium screen. */
const NOT_AFTER_RESULT = ["/", "/challenges/play", "/practice", "/interview", "/exam", "/premium"];

/** Never on top of, or right after, another window. */
const otherWindow = () => document.querySelector('[role="dialog"]') !== null;
const askingToMeasure = () => analyticsAvailable() && getAnalyticsConsent() === null;

type Open = { type: "practice" | "app"; practice?: AskedPractice; path: string };

/**
 * Mounted once in the root layout, only does something in the apps: asks
 * about a practice on leaving its result, and once about the app on opening
 * it on Home.
 */
export function FeedbackPrompts() {
  const pathname = usePathname();
  const [open, setOpen] = useState<Open | null>(null);
  const [opening, setOpening] = useState(false);
  const previous = useRef<string | null>(null);
  const close = useCallback(() => setOpen(null), []);

  // Gone to another screen (Android's back button): the window goes too.
  if (open && open.path !== pathname) setOpen(null);
  if (opening && pathname !== "/home") setOpening(false);

  // Opening the app: from scratch, or back after a long while.
  useEffect(() => {
    if (!isNativeApp()) return;
    const check = () => {
      void flushFeedback();
      if (window.location.pathname !== "/home" || appAsked() || askingToMeasure() || otherWindow()) return;
      listSessions()
        .then((sessions) => {
          if (window.location.pathname === "/home" && enoughPractices(sessions)) setOpening(true);
        })
        .catch(() => {});
    };
    try {
      // Lasts as long as the app's web view does, reloads included.
      if (!window.sessionStorage.getItem("eloq-feedback-open")) {
        window.sessionStorage.setItem("eloq-feedback-open", "1");
        check();
      }
    } catch {
      // No session storage: only coming back counts.
    }
    let hiddenAt: number | null = null;
    const visibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt !== null && Date.now() - hiddenAt >= AWAY_MS) check();
      else void flushFeedback();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("online", flushFeedback);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("online", flushFeedback);
    };
  }, []);

  useEffect(() => {
    const from = previous.current;
    previous.current = pathname;
    if (!from || from === pathname || !leftFreshResult(from)) return;
    if (!isNativeApp() || NOT_AFTER_RESULT.includes(pathname)) return;
    // Once the screen is there, with whatever window it brings.
    const timer = window.setTimeout(() => {
      const practice = practiceToAsk();
      if (!practice || askingToMeasure() || otherWindow()) return;
      practiceAsked();
      setOpen({ type: "practice", practice, path: pathname });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  const showApp = useCallback(() => {
    setOpening(false);
    if (otherWindow()) return;
    markAppAsked();
    setOpen({ type: "app", path: "/home" });
  }, []);

  if (open) return <FeedbackSheet type={open.type} practice={open.practice} onClose={close} />;
  return opening ? <WhenHomeIsReady onReady={showApp} /> : null;
}

/** Waits for the loading screen to leave and for the plan to be known:
 *  without Premium, Home leads to the Premium screen, and nothing is asked
 *  over it. */
function WhenHomeIsReady({ onReady }: { onReady: () => void }) {
  const introGone = useIntroGone();
  const { isPremium, loading } = usePremium();

  useEffect(() => {
    if (!introGone || loading || !isPremium) return;
    const timer = window.setTimeout(onReady, 800);
    return () => window.clearTimeout(timer);
  }, [introGone, loading, isPremium, onReady]);

  return null;
}
