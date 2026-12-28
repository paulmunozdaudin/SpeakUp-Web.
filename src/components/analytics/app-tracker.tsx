"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { usePremium } from "@/hooks/use-premium";
import { useUser } from "@/hooks/use-user";
import {
  ANALYTICS_CONSENT_EVENT,
  isMeasuring,
  logScreen,
  sendKeptReminder,
  setUserProperty,
  type SignInMethod,
} from "@/lib/analytics";
import { getOnboarding, ONBOARDING_CHANGE_EVENT, onboardingGoals } from "@/lib/onboarding";
import { countInterruptedPractice } from "@/lib/practice-tracking";
import { getDevicePremium, inFreeTrial, PREMIUM_CHANGE_EVENT } from "@/lib/purchases";
import { isInformativeWeb } from "@/lib/web-mode";

/** The fixed name of each screen. Pages with several screens inside
 *  (/welcome, /trial, /premium, /practice, /interview, /challenges/play) count their
 *  own (hooks/use-screen); any other address is not counted. */
const SCREENS: Record<string, string> = {
  "/home": "home",
  "/challenges": "challenges",
  "/dashboard": "progress",
  "/history": "history",
  "/profile": "profile",
  "/settings": "settings",
  "/settings/evaluation": "how_scored",
  "/login": "login",
  "/signup": "sign_up",
  "/forgot-password": "forgot_password",
  "/reset-password": "reset_password",
  "/account": "create_account",
  "/privacy": "privacy",
  "/terms": "terms",
  "/cookies": "cookies",
  "/support": "support",
  "/padres": "parents",
};

const METHODS: Record<string, SignInMethod> = {
  "google.com": "google",
  "apple.com": "apple",
  password: "email",
};

/**
 * Mounted once in the root layout (renders nothing): counts the screens and
 * keeps what goes with every event (goal, plan, way of signing in) up to
 * date. Only in the apps and for people who said yes.
 */
export function AppTracker() {
  const pathname = usePathname();
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (isInformativeWeb()) return;
    const sync = () => setOn(isMeasuring());
    sync();
    countInterruptedPractice();
    sendKeptReminder();
    window.addEventListener(ANALYTICS_CONSENT_EVENT, sync);
    return () => window.removeEventListener(ANALYTICS_CONSENT_EVENT, sync);
  }, []);

  useEffect(() => {
    const name = pathname.startsWith("/results/") ? "result" : SCREENS[pathname];
    if (name) logScreen(name);
  }, [pathname]);

  return on ? <AboutThePerson /> : null;
}

function AboutThePerson() {
  const { user, loading } = useUser();
  const premium = usePremium();

  useEffect(() => {
    const sync = () => {
      const [goal] = onboardingGoals(getOnboarding());
      if (goal) setUserProperty("goal", goal);
    };
    sync();
    window.addEventListener(ONBOARDING_CHANGE_EVENT, sync);
    return () => window.removeEventListener(ONBOARDING_CHANGE_EVENT, sync);
  }, []);

  useEffect(() => {
    if (premium.loading) return;
    const sync = () => {
      const device = getDevicePremium();
      setUserProperty(
        "plan",
        device ? (inFreeTrial(device) ? "trial" : device.plan) : premium.isPremium ? "other" : "free",
      );
    };
    sync();
    window.addEventListener(PREMIUM_CHANGE_EVENT, sync);
    return () => window.removeEventListener(PREMIUM_CHANGE_EVENT, sync);
  }, [premium.loading, premium.isPremium]);

  useEffect(() => {
    if (loading) return;
    // With several ways to sign in, the last one used stands (see
    // afterSignIn in services/auth.service).
    if (!user) setUserProperty("sign_in_method", null);
    else if (user.providers.length === 1) setUserProperty("sign_in_method", METHODS[user.providers[0]] ?? null);
  }, [user, loading]);

  return null;
}
