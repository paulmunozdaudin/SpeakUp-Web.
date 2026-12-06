"use client";

import { usePremium } from "@/hooks/use-premium";
import { useSessions } from "@/hooks/use-sessions";
import { FREE_PRACTICES } from "@/lib/plans";
import { freePracticesUsed } from "@/services/sessions.service";

/**
 * Where a free user stands: whether their free practice is still to do. Null while loading and for Premium, so callers simply show
 * nothing in both cases.
 */
export function useFreeQuota(): { left: number; limit: number } | null {
  const { sessions, loading } = useSessions();
  const premium = usePremium();
  if (loading || premium.loading || premium.isPremium) return null;
  return {
    left: Math.max(0, FREE_PRACTICES - freePracticesUsed(sessions)),
    limit: FREE_PRACTICES,
  };
}
