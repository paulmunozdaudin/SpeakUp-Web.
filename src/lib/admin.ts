/**
 * Founder-only gate for the manual admin tools (e.g. /admin — marking a
 * user Pro by hand after a manual Bizum/PayPal payment, before the
 * Lemon Squeezy integration is wired up). A couple of hardcoded addresses
 * rather than a role column: there's a small, known set of people who
 * should ever see this.
 */
const ADMIN_EMAILS = ["paulmunozdaudin@gmail.com", "pauldaudinmunoz@gmail.com"];

export function isAdminEmail(email: string | null | undefined): boolean {
  return ADMIN_EMAILS.includes((email ?? "").toLowerCase());
}

/** The demo accounts given to App Store and Google Play reviewers (in the
 *  "App Review Information" / "App access" forms): they have Premium without
 *  a purchase, so reviewers can see every feature. */
const REVIEW_EMAILS = ["paulmunozdaudin+revision@gmail.com", "eloqai.oratoria+revision@gmail.com"];

export function isReviewAccount(email: string | null | undefined): boolean {
  return REVIEW_EMAILS.includes((email ?? "").toLowerCase());
}
