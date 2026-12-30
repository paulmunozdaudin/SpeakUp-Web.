"use client";

import { useSyncExternalStore } from "react";
import { useProfile } from "@/hooks/use-profile";
import { useUser } from "@/hooks/use-user";
import { ADMIN_PREVIEW_EVENT, adminUsesPremium } from "@/lib/admin-preview";
import { isAdminEmail, isReviewAccount } from "@/lib/admin";
import { boughtOnThisPhone, getDevicePremium, PREMIUM_CHANGE_EVENT } from "@/lib/purchases";

function subscribe(callback: () => void) {
  window.addEventListener(PREMIUM_CHANGE_EVENT, callback);
  window.addEventListener(ADMIN_PREVIEW_EVENT, callback);
  return () => {
    window.removeEventListener(PREMIUM_CHANGE_EVENT, callback);
    window.removeEventListener(ADMIN_PREVIEW_EVENT, callback);
  };
}

// A string snapshot, so useSyncExternalStore sees a stable value: the
// device's plan, whether an admin has their own Premium switched on, then
// whether this phone's store has the purchase.
const snapshot = () => `${getDevicePremium()?.plan ?? ""}|${adminUsesPremium() ? "on" : ""}|${boughtOnThisPhone() ? "here" : ""}`;

/**
 * Whether the person has Eloq Premium, from either source: a subscription
 * bought in the iOS app (kept on the device) or one tied to their account
 * (bought on the website).
 */
export function usePremium() {
  const { subscriptionStatus, loading } = useProfile();
  const { user } = useUser();
  const [devicePlan, adminOn, here] = useSyncExternalStore(subscribe, snapshot, () => "||").split("|");
  const onDevice = devicePlan !== "";
  // Founders see the app as free users unless they opt back in (Settings).
  // and with the switch on they have Premium, whatever the database says.
  const admin = isAdminEmail(user?.email);
  const onAccount = admin ? adminOn === "on" : subscriptionStatus === "pro" || isReviewAccount(user?.email);
  return {
    isPremium: onDevice || onAccount,
    /** Where it comes from, to offer the right way to manage it: "device"
     *  only when this phone's store has the purchase. */
    source: onDevice && here ? ("device" as const) : onDevice || onAccount ? ("account" as const) : null,
    loading: loading && !onDevice && !(admin && adminOn === "on"),
  };
}
