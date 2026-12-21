"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNativeApp } from "@/hooks/use-native-app";
import {
  ANALYTICS_CONSENT_EVENT,
  analyticsAvailable,
  getAnalyticsConsent,
  setAnalyticsConsent,
  startAnalytics,
} from "@/lib/analytics";
import { useDict } from "@/lib/i18n";
import { isIosApp } from "@/lib/native";
import { countFinishedCheckout } from "@/services/billing.service";
import { CookieNotice } from "./cookie-notice";

/**
 * Asks once whether Eloq may measure its use with Google Analytics (EU
 * rules: before anything is stored or sent). Yes and no weigh the same, and
 * the answer can be changed in Settings. In the app it is a sheet on first
 * opening; on the website, a small note. Where there is no Analytics, the
 * website keeps its informative cookie notice.
 */
export function AnalyticsConsent() {
  const d = useDict();
  const c = d.analyticsConsent;
  const native = useNativeApp();
  const pathname = usePathname();
  const [state, setState] = useState<"unknown" | "none" | "ask" | "answered">("unknown");

  useEffect(() => {
    startAnalytics();
    countFinishedCheckout();
    const sync = () => setState(!analyticsAvailable() ? "none" : getAnalyticsConsent() === null ? "ask" : "answered");
    sync();
    window.addEventListener(ANALYTICS_CONSENT_EVENT, sync);
    return () => window.removeEventListener(ANALYTICS_CONSENT_EVENT, sync);
  }, []);

  if (state === "none") return <CookieNotice />;
  if (state !== "ask") return null;
  // The sheet links to the privacy policy: out of the way while reading it.
  if (native && pathname === "/privacy") return null;

  function answer(granted: boolean) {
    setAnalyticsConsent(granted);
    setState("answered");
  }

  if (!native) {
    return (
      <div
        role="region"
        aria-label={c.settingsTitle}
        className="fixed inset-x-3 top-[calc(3.5rem+env(safe-area-inset-top)+0.5rem)] z-50 mx-auto max-w-xl rounded-2xl border border-border bg-surface px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.12)] md:bottom-4 md:top-auto"
      >
        <p className="text-[12.5px] leading-snug text-muted">
          {c.webText}{" "}
          <Link href="/cookies" className="underline hover:text-foreground">
            {d.cookieNotice.link}
          </Link>
        </p>
        <div className="mt-2.5 flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => answer(false)} className="flex-1">
            {c.decline}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => answer(true)} className="flex-1">
            {c.accept}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="analytics-consent-title"
      className="fixed inset-0 z-[55] flex items-end justify-center bg-background/80 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center"
    >
      <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-2xl">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <BarChart3 className="h-6 w-6" />
        </div>
        <h2 id="analytics-consent-title" className="mt-4 text-xl font-semibold tracking-tight">
          {c.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{isIosApp() ? c.iosText : c.text}</p>
        <Link
          href="/privacy"
          className="mt-3 inline-block text-sm font-medium text-accent underline-offset-4 hover:underline"
        >
          {d.aiConsent.privacy}
        </Link>
        <div className="mt-6 flex gap-2">
          <Button variant="secondary" size="lg" className="flex-1" onClick={() => answer(false)}>
            {c.decline}
          </Button>
          <Button variant="secondary" size="lg" className="flex-1" onClick={() => answer(true)}>
            {c.accept}
          </Button>
        </div>
      </div>
    </div>
  );
}
