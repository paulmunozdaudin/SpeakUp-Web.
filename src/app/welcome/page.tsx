"use client";

import { WelcomeFlow } from "@/components/onboarding/welcome-flow";
import { AppOnly } from "@/components/web/app-only";

/** The first-run questions of the apps (components/onboarding). */
export default function WelcomePage() {
  return (
    <AppOnly>
      <WelcomeFlow />
    </AppOnly>
  );
}
