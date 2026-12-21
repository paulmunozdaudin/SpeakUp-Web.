import { createHmac, timingSafeEqual } from "node:crypto";
import { getSessionUser } from "@/lib/firebase/session";
import { isAdminEmail, isReviewAccount } from "@/lib/admin";
import { getFreshSubscription } from "@/services/billing/refresh";
import { givesPremium } from "@/services/billing/subscriptions";
import { clientAddress, overLimit, tooManyRequests } from "@/services/rate-limit";
import { storeConfigured, type Store } from "@/services/billing/store-verify";

/**
 * Who may use the server's voice analysis. Server only.
 *
 * - Premium on the account (bought in the apps and checked with the store,
 *   or on the website with Lemon Squeezy), founders, and the store
 *   reviewers' demo account.
 * - In the apps, someone who paid without an account yet: the server
 *   checked their purchase with the store and gave the app a pass, signed
 *   here, that lasts one day (header x-eloq-pass). The app renews it by
 *   checking the purchase again, so a refund ends it within a day.
 * - The 10-second recording at the end of the app's first questions:
 *   transcription only, only a short recording, and a few per connection.
 * - Everyone else is refused, whether or not the request says it comes from
 *   the apps (header x-eloq-client): nobody practises on the public website
 *   (lib/web-mode). Vercel previews and localhost stay open for a browser,
 *   to test the whole app.
 */

const PASS_HEADER = "x-eloq-pass";
const CLIENT_HEADER = "x-eloq-client";
const PURPOSE_HEADER = "x-eloq-purpose";
/** A 10-second WAV at 16 kHz is ~320 KB; a little room for a slow stop. */
const TEASER_MAX_BYTES = 420_000;
const PASS_LIFE = 86_400_000;

function passSecret(): string | null {
  const secret = process.env.ELOQ_PASS_SECRET || process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  return secret ? createHmac("sha256", secret).update("eloq-pass-v1").digest("hex") : null;
}

export interface PassClaims {
  store: Store;
  storeId: string;
  /** Unix ms. */
  exp: number;
}

export function signPass(purchase: Omit<PassClaims, "exp">): string | null {
  const secret = passSecret();
  if (!secret) return null;
  const body = Buffer.from(JSON.stringify({ ...purchase, exp: Date.now() + PASS_LIFE })).toString("base64url");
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
    return claims.exp > Date.now() ? claims : null;
  } catch {
    return null;
  }
}

/** Premium on the account of whoever is signed in. */
export async function accountHasPremium(request: Request): Promise<boolean> {
  const user = await getSessionUser(request);
  if (!user) return false;
  if (isAdminEmail(user.email) || isReviewAccount(user.email)) return true;
  return givesPremium(await getFreshSubscription(user.id));
}

export type AiUse = "transcribe" | "analyze";

/**
 * Null when the request may go on; otherwise the response to send (402,
 * with a message the app shows as the paywall).
 */
export async function checkAiAccess(request: Request, use: AiUse, bytes = 0): Promise<Response | null> {
  const client = request.headers.get(CLIENT_HEADER);
  if (client === "ios" || client === "android") {
    // Until the store keys are in Vercel, nothing can be checked: paying
    // people must not lose their analysis because of that.
    if (!storeConfigured(client === "ios" ? "apple" : "google")) return null;
  } else if (process.env.VERCEL_ENV !== "production") return null;

  if (readPass(request.headers.get(PASS_HEADER))) return null;
  if (use === "transcribe" && request.headers.get(PURPOSE_HEADER) === "teaser" && bytes > 0 && bytes <= TEASER_MAX_BYTES) {
    return (await overLimit("teaser", clientAddress(request), 40, 3600)) ? tooManyRequests() : null;
  }
  if (await accountHasPremium(request).catch(() => false)) return null;
  return Response.json({ error: "premium-required" }, { status: 402 });
}
