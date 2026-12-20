import { CHALLENGE_TYPES, type ChallengeType } from "@/types";

/**
 * The ways into the Premium screen, so it can speak to what the person was
 * about to do: a given challenge, today's challenge, levelling up, or a
 * presentation / interview. ("result" and "limit" are set elsewhere.)
 */
export type PaywallFrom = "challenge" | "daily" | "level" | "practice";

export function paywallHref(from: PaywallFrom, challenge?: ChallengeType): string {
  return `/premium?from=${from}${challenge ? `&c=${challenge}` : ""}`;
}

export function isChallengeType(value: string | null): value is ChallengeType {
  return value !== null && (CHALLENGE_TYPES as readonly string[]).includes(value);
}

/* Once the first practice is used, the Premium screen opens by itself once
 * per launch of the app (or browser tab). After it is closed, the app can
 * be looked around in, and anything that would start a practice leads back
 * to Premium, each time with what that practice offers. */
const SEEN_KEY = "eloq-paywall-seen";

export function markPaywallSeen(): void {
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Storage unavailable: it simply opens again next time.
  }
}

export function paywallSeen(): boolean {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}
