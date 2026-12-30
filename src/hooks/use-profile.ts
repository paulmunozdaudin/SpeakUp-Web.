"use client";

import { useEffect, useState } from "react";
import { PREMIUM_CHANGE_EVENT } from "@/lib/purchases";
import { accountIsPro } from "@/services/sessions.service";
import { useUser } from "./use-user";

export type SubscriptionStatus = "free" | "pro";

interface UseProfileResult {
  subscriptionStatus: SubscriptionStatus;
  loading: boolean;
}

// The plan last read for each account, remembered while the app is open
// so screens don't flicker between "free" and "premium" on every visit.
const knownStatus = new Map<string, SubscriptionStatus>();

/** Reads the signed-in user's real subscription plan from their account. */
export function useProfile(): UseProfileResult {
  const { user, loading: userLoading } = useUser();
  const remembered = user ? knownStatus.get(user.id) : undefined;
  const [subscriptionStatus, setSubscriptionStatus] =
    useState<SubscriptionStatus>(remembered ?? "free");
  const [fetched, setFetched] = useState(remembered !== undefined);

  useEffect(() => {
    if (userLoading || !user) return;

    let cancelled = false;
    const read = () =>
      accountIsPro(user.id)
        // Unreachable: shown as free for now, asked again on the next screen.
        .catch(() => null)
        .then((pro) => {
          if (pro === null) {
            if (!cancelled) setFetched(true);
            return;
          }
          const status: SubscriptionStatus = pro ? "pro" : "free";
          knownStatus.set(user.id, status);
          if (cancelled) return;
          setSubscriptionStatus(status);
          setFetched(true);
        });
    void read();
    // Also after each check of the purchases: the server may just have
    // changed the account, and some screens stay mounted (PaywallGate).
    window.addEventListener(PREMIUM_CHANGE_EVENT, read);

    return () => {
      cancelled = true;
      window.removeEventListener(PREMIUM_CHANGE_EVENT, read);
    };
  }, [user, userLoading]);

  return {
    subscriptionStatus: user ? subscriptionStatus : "free",
    loading: userLoading || (Boolean(user) && !fetched),
  };
}
