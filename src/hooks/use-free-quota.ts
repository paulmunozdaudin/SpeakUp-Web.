"use client";

import { usePremium } from "@/hooks/use-premium";
import { useSessions } from "@/hooks/use-sessions";
import { freePracticeLimit, freePracticesUsed } from "@/services/sessions.service";

/**
 * Where a free user stands: whether their free practice is still to do. Null while loading and for Premium, so callers simply show
 * nothing in both cases.
 */
export function useFreeQuota(): { left: number; limit: number } | null {
  const { sessions, loading, error } = useSessions();
  const premium = usePremium();
  if (loading || premium.loading || premium.isPremium) return null;
  // If the practices couldn't be loaded, we can't know the free one is
  // still there: closed rather than open (the paywall still offers
  // Settings, and the next successful load unlocks it again).
  const limit = freePracticeLimit();
  if (error && sessions.length === 0) return { left: 0, limit };
  return {
    left: Math.max(0, limit - freePracticesUsed(sessions)),
    limit,
  };
}
