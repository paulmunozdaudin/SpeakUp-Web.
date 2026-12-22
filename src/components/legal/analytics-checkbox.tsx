"use client";

import Link from "next/link";
import { useDict } from "@/lib/i18n";

/**
 * The permission to measure how the app is used with Google Analytics, on
 * the first screen of the welcome questions. Never ticked beforehand, and
 * nothing is measured unless it is; it can be changed later in Settings.
 */
export function AnalyticsCheckbox({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  const d = useDict();
  return (
    <div className="mb-5 text-left text-[13px] leading-snug text-muted">
      <label className="flex cursor-pointer items-start gap-3 py-1">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-0.5 h-5.5 w-5.5 shrink-0 cursor-pointer accent-[var(--accent)]"
        />
        <span>{d.analyticsConsent.checkbox}</span>
      </label>
      <Link href="/privacy" className="ml-[34px] inline-block py-1.5 font-medium text-accent underline underline-offset-4">
        {d.appLegal.privacy}
      </Link>
    </div>
  );
}
