"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { AI_CONSENT_CHANGE_EVENT, hasAiConsent, setAiConsent } from "@/lib/ai-consent";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { useDict } from "@/lib/i18n";

/** Shows, in the native app, whether the user has agreed to their practice
 *  being sent to the AI service, and lets them withdraw that permission. */
export function AiConsentCard() {
  const d = useDict();
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    const sync = () => setGranted(hasAiConsent());
    sync();
    window.addEventListener(AI_CONSENT_CHANGE_EVENT, sync);
    return () => window.removeEventListener(AI_CONSENT_CHANGE_EVENT, sync);
  }, []);

  return (
    <Card className="app-only flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <CardTitle>{d.aiConsent.profileTitle}</CardTitle>
          <p className="mt-0.5 text-sm text-muted">
            {granted ? d.aiConsent.profileGranted : d.aiConsent.profileNotGranted}
          </p>
        </div>
      </div>
      {granted && (
        <Button variant="secondary" size="sm" className="shrink-0" onClick={() => setAiConsent(false)}>
          {d.aiConsent.profileRevoke}
        </Button>
      )}
    </Card>
  );
}
