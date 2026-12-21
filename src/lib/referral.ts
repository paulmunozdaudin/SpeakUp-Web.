const STORAGE_KEY = "eloq-referral-code";

/**
 * Reads `?ref=<code>` from a URL's search string and remembers it in
 * localStorage, so a creator's referral link still gets credited even if
 * the visitor browses around before signing up.
 */
export function captureReferralCode(search: string): void {
  const code = new URLSearchParams(search).get("ref");
  if (!code) return;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Storage unavailable (private mode, blocked) — nothing to recover.
  }
}

/** Sent to /api/referral/attach by auth.service's signUp(), and by
 *  ReferralCapture once someone is signed in — the path that covers Google
 *  and Apple. */
export function getStoredReferralCode(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Called once the stored code has been attached (or the server confirmed
 *  the profile already had one) — stops ReferralCapture from retrying. */
export function clearStoredReferralCode(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage unavailable — nothing to recover.
  }
}
