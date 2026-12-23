"use client";

import { useEffect, useState } from "react";
import { getOnboarding, ONBOARDING_CHANGE_EVENT, saveOnboarding, type OnboardingAnswers } from "@/lib/onboarding";
import { loadAccountOnboarding } from "@/services/profile.service";
import { useUser } from "./use-user";

/** The first-run answers: from this device, or restored from the account
 *  when the user signs in somewhere new. Null until known / if never set. */
export function useOnboarding(): OnboardingAnswers | null {
  const { user } = useUser();
  const [answers, setAnswers] = useState<OnboardingAnswers | null>(null);

  useEffect(() => {
    const sync = () => setAnswers(getOnboarding());
    sync();
    window.addEventListener(ONBOARDING_CHANGE_EVENT, sync);
    return () => window.removeEventListener(ONBOARDING_CHANGE_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!user || getOnboarding()) return;
    loadAccountOnboarding(user.id)
      .then((remote) => {
        if (remote && !getOnboarding()) saveOnboarding(remote);
      })
      .catch(() => {
        // Not reachable now: asked again next time.
      });
  }, [user]);

  return answers;
}
