"use client";

/**
 * "Continue with Apple" and "Continue with Google" in the iPhone and
 * Android apps: which ones each phone shows, and how each one signs in.
 * (The website has its own Google button: components/auth/google-button.)
 *
 *  - Android app: Google with Android's own account picker (Credential
 *    Manager, app 1.1+); Apple, which has no Android sheet, on Apple's web
 *    page in a browser sheet that comes back to the app (api/auth/apple →
 *    com.eloqoral.app://auth/callback → NativeBridge → /auth/callback).
 *  - iPhone app: Apple and Google with their own sheets (app 1.1+). App
 *    Store rule 4.8: Google is only ever shown on iPhone next to Apple, so
 *    both stay hidden until Apple is switched on.
 *
 * Each one ends with a token signed by Apple or Google, which Firebase
 * Authentication checks. The apps load this website live, so the 1.0 apps
 * (without the native sign-in plugin) run this code too: they only show
 * e-mail, as today.
 *
 * Apple is off until it is set up in Apple Developer and Firebase; then
 * NEXT_PUBLIC_APPLE_SIGNIN=1 in Vercel switches it on.
 */

import { Capacitor } from "@capacitor/core";
import { GoogleAuthProvider, OAuthProvider, signInWithCredential, updateProfile, type AuthCredential } from "firebase/auth";
import { getClientAuth } from "@/lib/firebase/client";
import { isNativeApp } from "@/lib/native";
import { afterSignIn, authErrorText, rememberPendingCredential } from "@/services/auth.service";

export type SocialProvider = "apple" | "google";

export const APPLE_SIGNIN_ENABLED = process.env.NEXT_PUBLIC_APPLE_SIGNIN === "1";

/** Public identifiers (they travel in every sign-in), not secrets. All from
 *  the Firebase project: Google's "Web client" (Android's picker issues its
 *  tokens for it), Google's iOS client, and Apple's Services ID (only used
 *  by Apple's web page, on Android). */
const GOOGLE_WEB_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "";
const GOOGLE_IOS_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "";
const APPLE_SERVICE_ID = process.env.NEXT_PUBLIC_APPLE_SERVICE_ID ?? "";

function platform(): "web" | "ios" | "android" {
  if (!isNativeApp()) return "web";
  return Capacitor.getPlatform() === "android" ? "android" : "ios";
}

/** The app was built with the native sign-in plugin (1.1 and later). */
function hasNativeSignIn(): boolean {
  return isNativeApp() && Capacitor.isPluginAvailable("SocialLogin");
}

/** Which buttons to show here, top to bottom (Apple first). */
export function availableProviders(): SocialProvider[] {
  if (!hasNativeSignIn() || !getClientAuth()) return [];
  const providers: SocialProvider[] = [];
  if (platform() === "ios") {
    if (!APPLE_SIGNIN_ENABLED) return [];
    providers.push("apple");
    if (GOOGLE_IOS_CLIENT_ID) providers.push("google");
  } else {
    if (APPLE_SIGNIN_ENABLED && APPLE_SERVICE_ID) providers.push("apple");
    if (GOOGLE_WEB_CLIENT_ID) providers.push("google");
  }
  return providers;
}

export interface SocialResult {
  /** "signedIn": done, the session is on this page now. "redirecting": a
   *  browser sheet opened over the app and will come back through
   *  /auth/callback. "cancelled": the person closed the sheet. */
  status: "signedIn" | "redirecting" | "cancelled" | "error";
  /** Ready to show, in the person's language. */
  error?: string;
}

/** Only an address inside this site: never somewhere else after sign-in. */
export function safeNext(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

export async function signInWithProvider(
  provider: SocialProvider,
  next?: string | null,
): Promise<SocialResult> {
  try {
    if (provider === "google") return await googleSheet();
    return platform() === "ios" ? await appleSheet() : await openApplePage(next);
  } catch (error) {
    if (isCancel(error)) return { status: "cancelled" };
    console.error("[social-auth]", error);
    return { status: "error", error: authErrorText(error) };
  }
}

/** Gives Firebase the token from Apple or Google. */
async function finish(provider: SocialProvider, credential: AuthCredential, name?: string): Promise<SocialResult> {
  const auth = getClientAuth();
  if (!auth) return { status: "error" };
  try {
    const result = await signInWithCredential(auth, credential);
    // Apple gives the name only the very first time, and never inside the
    // token: keep it on the account so the app can greet people by name.
    if (name && !result.user.displayName) {
      await updateProfile(result.user, { displayName: name }).catch(() => {});
      // Tells the screens already open about the name.
      await result.user.getIdToken(true).catch(() => {});
    }
    await afterSignIn(result, provider);
    return { status: "signedIn" };
  } catch (error) {
    rememberPendingCredential(error);
    throw error;
  }
}

/* ── The phone's own sheets ──────────────────────────────────────────── */

let initialized: Promise<void> | null = null;

async function initialize() {
  const { SocialLogin } = await import("@capgo/capacitor-social-login");
  const ios = platform() === "ios";
  initialized ??= SocialLogin.initialize({
    ...(ios ? { apple: {} } : {}),
    ...(ios
      ? GOOGLE_IOS_CLIENT_ID && { google: { iOSClientId: GOOGLE_IOS_CLIENT_ID } }
      : // Only the ID token is needed (Firebase checks it); skipping the
        // extra Google API authorization avoids a hang on Capacitor's
        // standard activity.
        { google: { webClientId: GOOGLE_WEB_CLIENT_ID, skipAuthOnlyAuthorizationAfterSignIn: true } }),
  }).catch((error) => {
    initialized = null;
    throw error;
  });
  await initialized;
  return SocialLogin;
}

async function googleSheet(): Promise<SocialResult> {
  const SocialLogin = await initialize();
  // On iPhone the plugin silently reuses the last Google account: forget it
  // first, so people can always pick.
  if (platform() === "ios") await SocialLogin.logout({ provider: "google" }).catch(() => {});
  const { result } = await SocialLogin.login({ provider: "google", options: {} });
  const idToken = (result as { idToken?: string | null }).idToken;
  if (!idToken) return { status: "error", error: authErrorText(null) };
  return finish("google", GoogleAuthProvider.credential(idToken));
}

function appleCredential(idToken: string, rawNonce: string): AuthCredential {
  return new OAuthProvider("apple.com").credential({ idToken, rawNonce });
}

async function appleSheet(): Promise<SocialResult> {
  const SocialLogin = await initialize();
  // A fresh random value per sign-in: Apple puts its hash inside the token
  // and Firebase checks it against the original, so a token can't be reused.
  const rawNonce = randomNonce();
  const { result } = await SocialLogin.login({
    provider: "apple",
    options: { scopes: ["email", "name"], nonce: await sha256Hex(rawNonce) },
  });
  const { idToken, profile } = result as {
    idToken?: string | null;
    profile?: { givenName?: string | null; familyName?: string | null };
  };
  if (!idToken) return { status: "error", error: authErrorText(null) };
  const name = [profile?.givenName?.trim(), profile?.familyName?.trim()].filter(Boolean).join(" ");
  return finish("apple", appleCredential(idToken, rawNonce), name);
}

/* ── Apple's web page, from the Android app ──────────────────────────── */

const APPLE_PENDING_KEY = "eloq-apple-signin";

async function openApplePage(next?: string | null): Promise<SocialResult> {
  const nonce = randomNonce();
  localStorage.setItem(APPLE_PENDING_KEY, JSON.stringify({ nonce, next: safeNext(next) }));
  const url = new URL("https://appleid.apple.com/auth/authorize");
  url.search = new URLSearchParams({
    client_id: APPLE_SERVICE_ID,
    redirect_uri: `${window.location.origin}/api/auth/apple`,
    response_type: "code id_token",
    response_mode: "form_post",
    scope: "name email",
    nonce: await sha256Hex(nonce),
  }).toString();
  const { Browser } = await import("@capacitor/browser");
  await Browser.open({ url: url.toString() });
  return { status: "redirecting" };
}

/** Finishes that sign-in on /auth/callback, with what Apple sent back. It
 *  only works for a sign-in started on this phone: the token must carry the
 *  random value kept here. Returns where to go next. */
export async function finishApplePage(answer: URLSearchParams): Promise<SocialResult & { next: string | null }> {
  let started: { nonce: string; next: string | null } | null = null;
  try {
    started = JSON.parse(localStorage.getItem(APPLE_PENDING_KEY) ?? "null");
    localStorage.removeItem(APPLE_PENDING_KEY);
  } catch {
    // Nothing started here.
  }
  const next = safeNext(started?.next);
  const idToken = answer.get("id_token");
  if (!idToken || !started) {
    return { status: answer.get("error") === "user_cancelled_authorize" ? "cancelled" : "error", next };
  }
  try {
    return { ...(await finish("apple", appleCredential(idToken, started.nonce), answer.get("name") ?? undefined)), next };
  } catch (error) {
    console.error("[social-auth]", error);
    return { status: "error", error: authErrorText(error), next };
  }
}

function isCancel(error: unknown): boolean {
  const text = (error instanceof Error ? error.message : String(error)).toLowerCase();
  // Apple: ASAuthorizationError 1001 "canceled"; Google (Credential
  // Manager): "cancelled" / "User cancelled the selector".
  return text.includes("cancel") || text.includes("1001");
}

function randomNonce(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/* ── Deleting an account made with Apple ─────────────────────────────── */

/** Apple asks apps that offer Sign in with Apple to revoke Apple's access
 *  when the account is deleted. That takes a fresh one-time code from
 *  Apple: in the iPhone app (1.1+) the Apple sheet asks the person to
 *  confirm, and the server trades the code in (api/account/delete). Null
 *  when it doesn't apply (not an Apple account, not the iPhone app) or the
 *  person closed the sheet: the account is deleted all the same. */
export async function appleCodeForAccountDeletion(providers: string[] | undefined): Promise<string | null> {
  if (!providers?.includes("apple.com") || platform() !== "ios" || !hasNativeSignIn()) return null;
  try {
    const { SocialLogin } = await import("@capgo/capacitor-social-login");
    await initialize();
    const res = await SocialLogin.login({ provider: "apple", options: { scopes: [] } });
    // Without proper token exchange, the plugin hands Apple's
    // authorization code over as the "access token".
    const result = res.result as { accessToken?: { token?: string } | null; authorizationCode?: string };
    return result.authorizationCode ?? result.accessToken?.token ?? null;
  } catch {
    return null;
  }
}
