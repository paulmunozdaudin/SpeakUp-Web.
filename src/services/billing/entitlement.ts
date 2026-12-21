import { createHmac, timingSafeEqual } from "node:crypto";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { isAdminEmail, isReviewAccount } from "@/lib/admin";
import { storeConfigured, type Store } from "@/services/billing/store-verify";

/**
 * Who may use the server's voice analysis. Server only.
 *
 * - Premium on the account (bought in the apps and checked with the store,
 *   or on the website with Lemon Squeezy), founders, and the store
 *   reviewers' demo account.
 * - In the apps, someone who paid without an account yet: the server
 *   checked their purchase with the store and gave the app a pass, signed
 *   here, that lasts until the paid period ends (header x-eloq-pass).
 * - The 10-second recording at the end of the app's first questions:
 *   transcription only, and only a short recording.
 * - The website is left as it is (its free practice, guests included):
 *   only requests that say they come from the apps (header x-eloq-client)
 *   are checked.
 */

const PASS_HEADER = "x-eloq-pass";
const CLIENT_HEADER = "x-eloq-client";
const PURPOSE_HEADER = "x-eloq-purpose";
/** A 10-second WAV at 16 kHz is ~320 KB; a little room for a slow stop. */
const TEASER_MAX_BYTES = 420_000;

function passSecret(): string | null {
  const secret = process.env.ELOQ_PASS_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  return secret ? createHmac("sha256", secret).update("eloq-pass-v1").digest("hex") : null;
}

export interface PassClaims {
  store: Store;
  storeId: string;
  /** Unix ms. */
  exp: number;
}

export function signPass(claims: PassClaims): string | null {
  const secret = passSecret();
  if (!secret) return null;
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const mac = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${mac}`;
}

function readPass(value: string | null): PassClaims | null {
  const secret = passSecret();
  if (!value || !secret) return null;
  const [body, mac] = value.split(".");
  if (!body || !mac) return null;
  const expected = createHmac("sha256", secret).update(body).digest();
  const given = Buffer.from(mac, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as PassClaims;
    // A day of slack, as on the phone: renewals are re-checked when the app opens.
    return claims.exp + 86_400_000 > Date.now() ? claims : null;
  } catch {
    return null;
  }
}

/** Premium on the account of whoever is signed in (cookie session). */
export async function accountHasPremium(): Promise<boolean> {
  const supabase = await getSupabaseServerClient();
  const user = (await supabase?.auth.getUser())?.data.user;
  if (!user) return false;
  if (isAdminEmail(user.email) || isReviewAccount(user.email)) return true;
  const admin = getSupabaseAdminClient();
  const { data } = await (admin ?? supabase)!
    .from("profiles")
    .select("subscription_status, current_period_end, store, lemonsqueezy_subscription_id")
    .eq("id", user.id)
    .maybeSingle();
  if (data?.subscription_status !== "pro") return false;
  // A website subscription is kept up to date by its webhook.
  if (!data.store || data.lemonsqueezy_subscription_id) return true;
  // An app one, until the date the store gave (a day of slack, as on the
  // phone: each opening of the app checks it again).
  const end = data.current_period_end ? Date.parse(data.current_period_end) : NaN;
  return !Number.isNaN(end) && end + 86_400_000 > Date.now();
}

export type AiUse = "transcribe" | "analyze";

/**
 * Null when the request may go on; otherwise the response to send (402,
 * with a message the app shows as the paywall).
 */
export async function checkAiAccess(request: Request, use: AiUse, bytes = 0): Promise<Response | null> {
  const client = request.headers.get(CLIENT_HEADER);
  if (client !== "ios" && client !== "android") return null; // the website, as it is
  // Until the store keys are in Vercel, nothing can be checked: paying
  // people must not lose their analysis because of that.
  if (!storeConfigured(client === "ios" ? "apple" : "google")) return null;

  if (readPass(request.headers.get(PASS_HEADER))) return null;
  if (use === "transcribe" && request.headers.get(PURPOSE_HEADER) === "teaser" && bytes > 0 && bytes <= TEASER_MAX_BYTES) {
    return null;
  }
  if (await accountHasPremium().catch(() => false)) return null;
  return Response.json({ error: "premium-required" }, { status: 402 });
}
