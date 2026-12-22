"use client";

import { useSyncExternalStore } from "react";
import { BarChart3 } from "lucide-react";
import { RowIcon, ROW, Toggle } from "@/components/settings/ui";
import { ANALYTICS_CONSENT_EVENT, analyticsAvailable, getAnalyticsConsent, setAnalyticsConsent } from "@/lib/analytics";
import { useDict } from "@/lib/i18n";

function subscribe(onChange: () => void): () => void {
  window.addEventListener(ANALYTICS_CONSENT_EVENT, onChange);
  return () => window.removeEventListener(ANALYTICS_CONSENT_EVENT, onChange);
}

/** Whether the person lets Eloq measure how it is used. Null: there is
 *  nothing to measure here (1.0 apps). */
export function useAnalyticsChoice(): boolean | null {
  return useSyncExternalStore(
    subscribe,
    () => (analyticsAvailable() ? getAnalyticsConsent() === "granted" : null),
    () => null,
  );
}

/** The switch for Google Analytics: in Settings and, in the apps, on top of
 *  the Privacy page. */
export function AnalyticsRow() {
  const d = useDict();
  const on = useAnalyticsChoice();
  if (on === null) return null;
  return (
    <div className={ROW}>
      <RowIcon icon={BarChart3} color="#0ea5e9" />
      <span className="min-w-0 flex-1">
        <span className="block">{d.analyticsConsent.settingsTitle}</span>
        <span className="block text-[12.5px] leading-snug text-muted">
          {on ? d.analyticsConsent.settingsOn : d.analyticsConsent.settingsOff}
        </span>
      </span>
      <Toggle on={on} label={d.analyticsConsent.settingsTitle} onChange={setAnalyticsConsent} />
    </div>
  );
}
