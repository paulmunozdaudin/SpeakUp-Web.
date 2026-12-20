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
