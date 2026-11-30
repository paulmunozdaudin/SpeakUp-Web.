"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { AI_CONSENT_REQUEST_EVENT, setAiConsent } from "@/lib/ai-consent";
import { Button } from "@/components/ui/button";
import { useDict } from "@/lib/i18n";

/** Asks, inside the native app, for permission to send practice data to
 *  the AI service. Opened by ensureAiConsent() the first time the user
 *  tries to record. */
export function AiConsentSheet() {
  const d = useDict();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(AI_CONSENT_REQUEST_EVENT, show);
    return () => window.removeEventListener(AI_CONSENT_REQUEST_EVENT, show);
  }, []);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-consent-title"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-background/80 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center"
    >
      <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-2xl">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h2 id="ai-consent-title" className="mt-4 text-xl font-semibold tracking-tight">
          {d.aiConsent.title}
        </h2>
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
          onClick={() => setOpen(false)}
          className="mt-4 inline-block text-sm font-medium text-accent underline-offset-4 hover:underline"
        >
          {d.aiConsent.privacy}
        </Link>
        <div className="mt-6 flex flex-col gap-2">
          <Button
            onClick={() => {
              setAiConsent(true);
              setOpen(false);
            }}
          >
            {d.aiConsent.accept}
          </Button>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            {d.aiConsent.decline}
          </Button>
        </div>
      </div>
    </div>
  );
}
