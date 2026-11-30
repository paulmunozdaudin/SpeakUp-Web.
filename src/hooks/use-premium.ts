"use client";

import { useSyncExternalStore } from "react";
import { useProfile } from "@/hooks/use-profile";
import { getDevicePremium, PREMIUM_CHANGE_EVENT } from "@/lib/purchases";

function subscribe(callback: () => void) {
  window.addEventListener(PREMIUM_CHANGE_EVENT, callback);
  return () => window.removeEventListener(PREMIUM_CHANGE_EVENT, callback);
}

// A string snapshot, so useSyncExternalStore sees a stable value.
const snapshot = () => getDevicePremium()?.plan ?? "";

/**
 * Whether the person has Eloq Premium, from either source: a subscription
 * bought in the iOS app (kept on the device) or one tied to their account
 * (bought on the website).
 */
export function usePremium() {
  const { subscriptionStatus, loading } = useProfile();
  const devicePlan = useSyncExternalStore(subscribe, snapshot, () => "");
  const onDevice = devicePlan !== "";
  const onAccount = subscriptionStatus === "pro";
  return {
    isPremium: onDevice || onAccount,
    /** Where it comes from, to offer the right way to manage it. */
    source: onDevice ? ("device" as const) : onAccount ? ("account" as const) : null,
    loading: loading && !onDevice,
  };
}
