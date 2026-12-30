import { createPrivateKey, sign } from "node:crypto";
import { planForAppleProduct, type PlanId } from "@/lib/plans";
import { readSignedTransaction, type AppleTransaction } from "@/services/billing/apple-signature";

/**
 * Checks an app purchase directly with the store that sold it — Google
 * Play or the App Store — instead of trusting what the phone says. Server
 * only. Needs, as Vercel environment variables (never in the code):
 *
 * - Google Play: GOOGLE_PLAY_SERVICE_ACCOUNT_JSON, the JSON key of a
 *   Google Cloud service account invited in Play Console with permission
 *   to see financial data / manage orders and subscriptions.
 *   GOOGLE_PLAY_PACKAGE_NAME (com.eloqoral.app by default).
 * - App Store: APPSTORE_ISSUER_ID, APPSTORE_KEY_ID and APPSTORE_PRIVATE_KEY
 *   (the .p8 "In-App Purchase" key from App Store Connect → Users and
 *   Access → Integrations). APPLE_APP_BUNDLE_ID (com.eloqoral.app by
 *   default).
 */

export type Store = "google" | "apple";

export interface StoreReceipt {
  store: Store;
  /** Store product id, e.g. com.eloqoral.app.premium.yearly. */
  productId?: string;
  /** Google Play: the purchase token. */
  purchaseToken?: string;
  /** App Store: the transaction as Apple signed it on the phone. Never
   *  just its number, which proves nothing about who bought it. */
  signedTransaction?: string;
}

export interface VerifiedPurchase {
  store: Store;
  plan: PlanId | null;
  active: boolean;
  /** When the paid (or trial) period ends. */
  expiresAt: string | null;
  /** What identifies this subscription for good: Apple's original
   *  transaction id, or Google's purchase token. Kept on the account so
   *  the server can check it again later, from any phone. */
  storeId: string;
  /** The store's own proof, for RevenueCat (billing/revenuecat): Google's
   *  purchase token, or the transaction as Apple's server signed it. */
  proof: string | null;
  /** Bought in the test environment (TestFlight / license tester). */
  test: boolean;
}

export class StoreNotConfigured extends Error {}

const BUNDLE_ID = () => process.env.APPLE_APP_BUNDLE_ID || "com.eloqoral.app";
const PACKAGE_NAME = () => process.env.GOOGLE_PLAY_PACKAGE_NAME || "com.eloqoral.app";

export function storeConfigured(store: Store): boolean {
  if (store === "google") return Boolean(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON);
  return Boolean(process.env.APPSTORE_ISSUER_ID && process.env.APPSTORE_KEY_ID && process.env.APPSTORE_PRIVATE_KEY);
}

function base64url(value: Buffer | string): string {
  return Buffer.from(value).toString("base64url");
}

function signedJwt(header: object, payload: object, pem: string, algorithm: "RS256" | "ES256"): string {
  const input = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(payload))}`;
  const key = createPrivateKey(pem);
  const signature =
    algorithm === "RS256"
      ? sign("RSA-SHA256", Buffer.from(input), key)
      : sign("sha256", Buffer.from(input), { key, dsaEncoding: "ieee-p1363" });
  return `${input}.${base64url(signature)}`;
}

/* ── Google Play ─────────────────────────────────────────────────────── */

let googleToken: { value: string; expires: number } | null = null;

async function googleAccessToken(): Promise<string> {
  if (googleToken && googleToken.expires > Date.now() + 60_000) return googleToken.value;
  const raw = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new StoreNotConfigured("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON is not set");
  const account = JSON.parse(raw) as { client_email: string; private_key: string; token_uri?: string };
  const now = Math.floor(Date.now() / 1000);
  const tokenUri = account.token_uri || "https://oauth2.googleapis.com/token";
  const assertion = signedJwt(
    { alg: "RS256", typ: "JWT" },
    {
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      aud: tokenUri,
      iat: now,
      exp: now + 3600,
    },
    account.private_key.replace(/\\n/g, "\n"),
    "RS256",
  );
  const response = await fetch(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const body = (await response.json().catch(() => null)) as { access_token?: string; expires_in?: number } | null;
  if (!response.ok || !body?.access_token) throw new Error(`Google token ${response.status}`);
  googleToken = { value: body.access_token, expires: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return body.access_token;
}

interface GoogleSubscription {
  subscriptionState?: string;
  testPurchase?: object;
  lineItems?: { productId?: string; expiryTime?: string }[];
}

/** States in which the person has access (until expiryTime): active, a
 *  failed renewal still being retried, or cancelled but not yet ended. */
const GOOGLE_ACCESS = new Set([
  "SUBSCRIPTION_STATE_ACTIVE",
  "SUBSCRIPTION_STATE_IN_GRACE_PERIOD",
  "SUBSCRIPTION_STATE_CANCELED",
]);

async function verifyGooglePurchase(purchaseToken: string): Promise<VerifiedPurchase | null> {
  const token = await googleAccessToken();
  const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(
    PACKAGE_NAME(),
  )}/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`;
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  // Unknown or not ours: no purchase.
  if (response.status === 404 || response.status === 400 || response.status === 410) return null;
  if (!response.ok) throw new Error(`Google Play ${response.status}`);
  const body = (await response.json()) as GoogleSubscription;
  const item = [...(body.lineItems ?? [])].sort((a, b) => (b.expiryTime ?? "").localeCompare(a.expiryTime ?? ""))[0];
  const expiresAt = item?.expiryTime ?? null;
  const plan = item?.productId ? planForAppleProduct(item.productId) : null;
  const active =
    GOOGLE_ACCESS.has(body.subscriptionState ?? "") && Boolean(plan) && expiresAt !== null && Date.parse(expiresAt) > Date.now();
  return { store: "google", plan, active, expiresAt, storeId: purchaseToken, proof: purchaseToken, test: Boolean(body.testPurchase) };
}

/* ── App Store ───────────────────────────────────────────────────────── */

function appStoreJwt(): string {
  const issuer = process.env.APPSTORE_ISSUER_ID;
  const keyId = process.env.APPSTORE_KEY_ID;
  const pem = process.env.APPSTORE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!issuer || !keyId || !pem) throw new StoreNotConfigured("APPSTORE_ISSUER_ID / APPSTORE_KEY_ID / APPSTORE_PRIVATE_KEY not set");
  const now = Math.floor(Date.now() / 1000);
  return signedJwt(
    { alg: "ES256", kid: keyId, typ: "JWT" },
    { iss: issuer, iat: now, exp: now + 1200, aud: "appstoreconnect-v1", bid: BUNDLE_ID() },
    pem,
    "ES256",
  );
}

interface AppleStatuses {
  data?: { lastTransactions?: {
    originalTransactionId?: string;
    status?: number;
    signedTransactionInfo?: string;
    signedRenewalInfo?: string;
  }[] }[];
}

/** The payload of a JWS that came straight from Apple's own server over
 *  HTTPS (so it is Apple's word, without re-checking its certificate). */
function jwsPayload<T>(jws: string | undefined): T | null {
  const part = jws?.split(".")[1];
  if (!part) return null;
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

/** Apple's subscription statuses with access: 1 active, 4 billing grace
 *  period (3 = billing retry, no access; 2 expired; 5 revoked). */
const APPLE_ACCESS = new Set([1, 4]);

const APPLE_HOSTS = ["https://api.storekit.itunes.apple.com", "https://api.storekit-sandbox.itunes.apple.com"];

async function verifyApplePurchase(transactionId: string): Promise<VerifiedPurchase | null> {
  const jwt = appStoreJwt();
  // Production first; TestFlight and App Review purchases live in the sandbox.
  let refused = 0;
  for (const host of APPLE_HOSTS) {
    const response = await fetch(`${host}/inApps/v1/subscriptions/${encodeURIComponent(transactionId)}`, {
      headers: { Authorization: `Bearer ${jwt}` },
    });
    if (response.status === 404 || response.status === 400) continue;
    // Until the app has a version for sale, Apple's production server answers
    // 401 to a perfectly good key: the sandbox still has to be asked.
    if (response.status === 401) {
      refused = response.status;
      continue;
    }
    if (!response.ok) throw new Error(`App Store ${response.status}`);
    const body = (await response.json()) as AppleStatuses;
    const last = (body.data ?? []).flatMap((group) => group.lastTransactions ?? []);
    let best: VerifiedPurchase | null = null;
    for (const entry of last) {
      const info = jwsPayload<AppleTransaction>(entry.signedTransactionInfo);
      if (!info || info.bundleId !== BUNDLE_ID()) continue;
      const plan = info.productId ? planForAppleProduct(info.productId) : null;
      // In the grace period the paid period is already over: access lasts
      // until the end of the grace, which only the renewal info says.
      const grace =
        entry.status === 4 ? jwsPayload<{ gracePeriodExpiresDate?: number }>(entry.signedRenewalInfo)?.gracePeriodExpiresDate : undefined;
      const until = entry.status === 4 ? grace : info.expiresDate;
      const end = until ?? info.expiresDate;
      const expiresAt = end ? new Date(end).toISOString() : null;
      const active =
        APPLE_ACCESS.has(entry.status ?? 0) && Boolean(plan) && !info.revocationDate && until !== undefined && until > Date.now();
      const candidate: VerifiedPurchase = {
        store: "apple",
        plan,
        active,
        expiresAt,
        storeId: info.originalTransactionId ?? entry.originalTransactionId ?? transactionId,
        proof: entry.signedTransactionInfo ?? null,
        test: info.environment !== "Production",
      };
      if (!best || (candidate.active && !best.active) || (candidate.active === best.active && (candidate.expiresAt ?? "") > (best.expiresAt ?? ""))) {
        best = candidate;
      }
    }
    return best;
  }
  // One of the two servers didn't look: that isn't "no such purchase".
  if (refused) throw new Error(`App Store ${refused}`);
  return null;
}

/** Checks what a phone sent. */
export async function verifyReceipt(receipt: StoreReceipt): Promise<VerifiedPurchase | null> {
  if (receipt.store === "google" && receipt.purchaseToken) return verifyGooglePurchase(receipt.purchaseToken);
  if (receipt.store === "apple" && receipt.signedTransaction) {
    const signed = readSignedTransaction(receipt.signedTransaction);
    const id = signed?.originalTransactionId ?? signed?.transactionId;
    if (!id || signed?.bundleId !== BUNDLE_ID()) return null;
    return verifyApplePurchase(id);
  }
  return null;
}

/** Checks again a purchase already saved on an account. Only with the
 *  number our own database holds, never with one a phone sends. */
export async function verifySaved(store: Store, storeId: string): Promise<VerifiedPurchase | null> {
  return store === "google" ? verifyGooglePurchase(storeId) : verifyApplePurchase(storeId);
}
