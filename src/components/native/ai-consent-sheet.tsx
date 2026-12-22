"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mic, ShieldCheck } from "lucide-react";
import {
  AI_CONSENT_REQUEST_EVENT,
  setAiConsent,
  setMicrophoneExplained,
  type BeforeRecording,
} from "@/lib/ai-consent";
import { Button } from "@/components/ui/button";
import { useDict } from "@/lib/i18n";

/** Shown inside the native app before the first recording: what the
 *  microphone is for (the phone asks right after) and the permission to
 *  send practice data to the AI service. Opened by readyToRecord(), with
 *  only the part that is still missing, and by the settings switch. */
export function AiConsentSheet() {
  const d = useDict();
  const pathname = usePathname();
  const [asking, setAsking] = useState<{ consent: boolean; microphone: boolean } | null>(null);
  const done = useRef<BeforeRecording["done"] | null>(null);

  function finish(ready: boolean) {
    setAsking(null);
    done.current?.(ready);
    done.current = null;
  }

  useEffect(() => {
    const show = (event: Event) => {
      const request = (event as CustomEvent<BeforeRecording | null>).detail;
      done.current?.(false);
      done.current = request?.done ?? null;
      setAsking({ consent: request?.consent ?? true, microphone: request?.microphone ?? false });
    };
    window.addEventListener(AI_CONSENT_REQUEST_EVENT, show);
    return () => window.removeEventListener(AI_CONSENT_REQUEST_EVENT, show);
  }, []);

  // Left the screen with it open: that recording no longer exists.
  useEffect(
    () => () => {
      done.current?.(false);
      done.current = null;
      setAsking(null);
    },
    [pathname],
  );

  if (!asking) return null;

  const Icon = asking.microphone ? Mic : ShieldCheck;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-consent-title"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-background/80 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center"
    >
      <div className="max-h-full w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-surface p-6 shadow-2xl">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Icon className="h-6 w-6" />
        </div>
        <h2 id="ai-consent-title" className="mt-4 text-xl font-semibold tracking-tight">
          {d.aiConsent.title}
        </h2>
        {asking.microphone && <p className="mt-2 text-[15px] font-medium leading-relaxed">{d.aiConsent.microphone}</p>}
        {asking.consent && (
          <>
            <p className="mt-2 text-sm leading-relaxed text-muted">{d.aiConsent.intro}</p>
            <ul className="mt-4 space-y-3">
              {d.aiConsent.points.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm leading-relaxed">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  {point}
                </li>
              ))}
            </ul>
            <Link
              href="/privacy"
              onClick={() => finish(false)}
              className="mt-4 inline-block text-sm font-medium text-accent underline-offset-4 hover:underline"
            >
              {d.aiConsent.privacy}
            </Link>
          </>
        )}
        <div className="mt-6 flex flex-col gap-2">
          <Button
            onClick={() => {
              if (asking.microphone) setMicrophoneExplained();
              if (asking.consent) setAiConsent(true);
              finish(true);
            }}
          >
            {asking.consent ? d.aiConsent.accept : d.aiConsent.continue}
          </Button>
          {asking.consent && (
            <Button variant="secondary" onClick={() => finish(false)}>
              {d.aiConsent.decline}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
