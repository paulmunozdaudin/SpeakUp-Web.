import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { planForAppleProduct } from "@/lib/plans";

/**
 * Server side of the RevenueCat integration (in-app subscriptions bought in
 * the iOS app). RevenueCat's app user id is the Supabase user id once the
 * person is signed in (lib/purchases.ts calls logIn with it), so an
 * account's Premium can be written to `profiles`, like the website's Lemon
 * Squeezy subscriptions, and is then recognised on every device and on
 * the website.
 *
 * Server-only. Secrets, set in Vercel, never in code:
 * - REVENUECAT_SECRET_KEY: RevenueCat secret API key ("sk_…"), to ask
 *   RevenueCat for a customer's current state.
 * - REVENUECAT_WEBHOOK_AUTH: the Authorization header value configured on
 *   the RevenueCat webhook, so only RevenueCat can call it.
 */

const API = "https://api.revenuecat.com/v1/subscribers/";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Only Eloq accounts: guests have RevenueCat's anonymous ids instead. */
export function isAccountId(id: unknown): id is string {
  return typeof id === "string" && UUID.test(id);
}

export interface AccountSubscription {
  active: boolean;
  /** End of the current period (or of the last one), ISO; null if unknown. */
  expiresAt: string | null;
  /** Whether this account ever had an in-app subscription. Without one,
   *  nothing is written: an account that never bought in the app keeps
   *  whatever Premium it has from elsewhere. */
  everSubscribed: boolean;
}

interface SubscriberResponse {
  subscriber?: {
    entitlements?: Record<string, { expires_date: string | null; product_identifier: string }>;
  };
}

/** The account's subscription as RevenueCat knows it now. Null when it
 *  cannot be asked (no secret key, or RevenueCat did not answer). */
export async function fetchAccountSubscription(userId: string): Promise<AccountSubscription | null> {
  const key = process.env.REVENUECAT_SECRET_KEY;
  if (!key) return null;
  try {
    const response = await fetch(API + encodeURIComponent(userId), {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error("[revenuecat] subscriber lookup failed:", response.status);
      return null;
    }
    const body = (await response.json()) as SubscriberResponse;
    // Google Play ids carry the base plan after a colon ("…yearly:yearly").
    const ours = Object.values(body.subscriber?.entitlements ?? {}).filter((e) =>
      planForAppleProduct(e.product_identifier.split(":")[0]),
    );
    const now = Date.now();
    const latest = ours
      .map((e) => e.expires_date)
      .sort((a, b) => (b ?? "9999").localeCompare(a ?? "9999"))[0];
    const active = ours.some((e) => e.expires_date === null || new Date(e.expires_date).getTime() > now);
    return { active, expiresAt: latest ?? null, everSubscribed: ours.length > 0 };
  } catch (error) {
    console.error("[revenuecat] subscriber lookup failed:", error);
    return null;
  }
}

/** Writes an account's in-app subscription to its profile. A lapsed in-app
 *  subscription never cancels Premium bought on the website (Lemon Squeezy
 *  manages that one). Resolves to false when the database write failed. */
export async function applyAccountSubscription(userId: string, state: AccountSubscription): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    console.error("[revenuecat] SUPABASE_SERVICE_ROLE_KEY is not set");
    return false;
  }
  if (!state.everSubscribed) return true;
  if (!state.active) {
    const { data } = await admin
      .from("profiles")
      .select("subscription_status, lemonsqueezy_subscription_id")
      .eq("id", userId)
      .maybeSingle();
    if (data?.subscription_status === "pro" && data.lemonsqueezy_subscription_id) return true;
  }
  const { error } = await admin
    .from("profiles")
    .update({ subscription_status: state.active ? "pro" : "free", current_period_end: state.expiresAt })
    .eq("id", userId);
  if (error) {
    console.error("[revenuecat] profile update failed:", error.message);
    return false;
  }
  return true;
}
