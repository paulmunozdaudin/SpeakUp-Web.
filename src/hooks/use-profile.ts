"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useUser } from "./use-user";

export type SubscriptionStatus = "free" | "pro";

interface UseProfileResult {
  subscriptionStatus: SubscriptionStatus;
  loading: boolean;
}

// The plan last read for each account, remembered while the app is open
// so screens don't flicker between "free" and "premium" on every visit.
const knownStatus = new Map<string, SubscriptionStatus>();

/** Reads the signed-in user's real subscription plan from Supabase. */
export function useProfile(): UseProfileResult {
  const { user, loading: userLoading } = useUser();
  const remembered = user ? knownStatus.get(user.id) : undefined;
  const [subscriptionStatus, setSubscriptionStatus] =
    useState<SubscriptionStatus>(remembered ?? "free");
  const [fetched, setFetched] = useState(remembered !== undefined);

  useEffect(() => {
    if (userLoading || !user) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let cancelled = false;
    supabase
      .from("profiles")
      .select("subscription_status")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        const status: SubscriptionStatus = data?.subscription_status === "pro" ? "pro" : "free";
        knownStatus.set(user.id, status);
        if (cancelled) return;
        setSubscriptionStatus(status);
        setFetched(true);
      });

    return () => {
      cancelled = true;
    };
  }, [user, userLoading]);

  return {
    subscriptionStatus: user ? subscriptionStatus : "free",
    loading: userLoading || (Boolean(user) && !fetched),
  };
}
