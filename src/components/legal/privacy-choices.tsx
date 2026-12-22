"use client";

import { AccountActions } from "@/components/settings/account-actions";
import { AnalyticsRow, useAnalyticsChoice } from "@/components/settings/analytics-row";
import { Section } from "@/components/settings/ui";
import { useNativeApp } from "@/hooks/use-native-app";
import { useUser } from "@/hooks/use-user";

/** On top of the Privacy page, only in the apps: the switch for Google
 *  Analytics and deleting the account. The Premium screen links here, so
 *  both are possible without paying. */
export function PrivacyChoices() {
  const native = useNativeApp();
  const canMeasure = useAnalyticsChoice() !== null;
  const { user } = useUser();
  if (!native || (!canMeasure && !user)) return null;
  return (
    <div className="mb-10 space-y-3">
      {canMeasure && (
        <Section>
          <AnalyticsRow />
        </Section>
      )}
      <AccountActions />
    </div>
  );
}
