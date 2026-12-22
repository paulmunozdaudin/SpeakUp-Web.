"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
import { isInformativeWeb } from "@/lib/web-mode";
import { countFinishedCheckout } from "@/services/billing.service";
import { CookieNotice } from "./cookie-notice";

/**
 * Asks once, on the website, whether Eloq may measure its use with Google
 * Analytics (EU rules: before anything is stored or sent). Yes and no weigh
 * the same, and the answer can be changed in Settings. The apps ask with a
 * checkbox in the welcome questions instead (AnalyticsCheckbox). Where there
 * is no Analytics, the website keeps its informative cookie notice.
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
  if (state !== "ask" || native) return null;
  // On preview links the welcome questions carry the checkbox.
  if (pathname === "/welcome" && !isInformativeWeb()) return null;

  function answer(granted: boolean) {
    setAnalyticsConsent(granted);
    setState("answered");
  }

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
