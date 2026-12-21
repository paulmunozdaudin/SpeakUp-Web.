"use client";

/**
 * "Continue with Apple" and "Continue with Google": which ones each place
 * shows, and how each one signs in.
 *
 *  - Website: both through the browser (Supabase redirects to Apple or
 *    Google and back to /auth/callback).
 *  - Android app: Google with Android's own account picker (Credential
 *    Manager, app 1.1+); Apple through a browser sheet that comes back to
 *    the app (com.eloqoral.app://auth/callback, see NativeBridge).
 *  - iPhone app: Apple with the system's Apple sheet (app 1.1+); Google
 *    through the in-app browser sheet. App Store rule 4.8: Google is only
 *    ever shown on iPhone next to Apple, so on iPhone both stay hidden until
 *    Apple is switched on.
 *
 * The apps load this website live, so the 1.0 apps (without the native
 * sign-in plugin) run this code too: there, every sign-in falls back to the
 * browser sheet, which 1.0 already handles.
 *
 * Apple is off until it is set up in Apple Developer and Supabase; then
 * NEXT_PUBLIC_APPLE_SIGNIN=1 in Vercel switches it on everywhere.
 */

import { Capacitor } from "@capacitor/core";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getStoredReferralCode } from "@/lib/referral";
import { isNativeApp, NATIVE_AUTH_CALLBACK } from "@/lib/native";

export type SocialProvider = "apple" | "google";

export const APPLE_SIGNIN_ENABLED = process.env.NEXT_PUBLIC_APPLE_SIGNIN === "1";

/** The Google OAuth "Web application" client that Supabase already uses for
 *  Google sign-in. A public identifier (it travels in every Google sign-in
 *  address), not a secret. Android's account picker issues its sign-in
 *  tokens for this client, which is what Supabase checks. */
const GOOGLE_WEB_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID ??
  "418917842162-ts3gto8qv5v0ouc779gs76ddl4tbsj0j.apps.googleusercontent.com";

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
  const where = platform();
  // The website keeps its own Google button (components/auth/google-button)
  // and is left as it is: these buttons are for the iPhone and Android apps.
  if (where === "web") return [];
  if (where === "ios") return APPLE_SIGNIN_ENABLED ? ["apple", "google"] : [];
  return APPLE_SIGNIN_ENABLED ? ["apple", "google"] : ["google"];
}

export interface SocialResult {
  /** "signedIn": done, the session is on this page now. "redirecting": the
   *  browser (web) is leaving for Apple/Google, or a sheet opened in the
   *  app and will come back through /auth/callback. "cancelled": the
   *  person closed the sheet. */
  status: "signedIn" | "redirecting" | "cancelled" | "error";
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
  const where = platform();
  try {
    if (hasNativeSignIn() && where === "ios" && provider === "apple") return await nativeSignIn("apple");
    if (hasNativeSignIn() && where === "android" && provider === "google") return await nativeSignIn("google");
    return await browserSignIn(provider, next);
  } catch (error) {
    if (isCancel(error)) return { status: "cancelled" };
    return { status: "error", error: error instanceof Error ? error.message : String(error) };
  }
}

/* ── Browser: Supabase's own Apple/Google pages ──────────────────────── */

async function browserSignIn(provider: SocialProvider, next?: string | null): Promise<SocialResult> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return { status: "error" };

  // In the apps the consent screen opens in a browser sheet and comes back
  // into the app through its URL scheme (handled by NativeBridge); Google
  // refuses to sign in inside an embedded web view.
  const native = isNativeApp();
  const redirectTo = new URL(native ? NATIVE_AUTH_CALLBACK : `${window.location.origin}/auth/callback`);
  // Carried in the address itself, so it survives a switch of browser
  // halfway through (see auth/callback).
  const referredBy = getStoredReferralCode();
  if (referredBy) redirectTo.searchParams.set("ref", referredBy);
  const destination = safeNext(next);
  if (destination) redirectTo.searchParams.set("next", destination);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: redirectTo.toString(),
      // Lets people with more than one Google account (personal + school)
      // pick, instead of silently reusing the one signed in.
      queryParams: provider === "google" ? { prompt: "select_account" } : undefined,
      skipBrowserRedirect: native,
    },
  });
  if (error) return { status: "error", error: error.message };
  if (native && data.url) {
    const { Browser } = await import("@capacitor/browser");
    await Browser.open({ url: data.url, presentationStyle: "popover" });
  }
  return { status: "redirecting" };
}

/* ── Native: Apple's sheet on iPhone, Google's picker on Android ─────── */

let initialized: Promise<void> | null = null;

async function nativeSignIn(provider: SocialProvider): Promise<SocialResult> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return { status: "error" };
  const { SocialLogin } = await import("@capgo/capacitor-social-login");

  initialized ??= SocialLogin.initialize(
    provider === "apple"
      ? { apple: {} }
      : // Only the ID token is needed (Supabase checks it); skipping the
        // extra Google API authorization avoids a hang on Capacitor's
        // standard activity.
        { google: { webClientId: GOOGLE_WEB_CLIENT_ID, skipAuthOnlyAuthorizationAfterSignIn: true } },
  ).catch((error) => {
    initialized = null;
    throw error;
  });
  await initialized;

  // A fresh random value per sign-in: Apple/Google put its hash inside the
  // token and Supabase checks it against the original, so a token can't be
  // replayed.
  const rawNonce = randomNonce();
  const hashedNonce = await sha256Hex(rawNonce);

  const res = await SocialLogin.login(
    provider === "apple"
      ? { provider: "apple", options: { scopes: ["email", "name"], nonce: hashedNonce } }
      : { provider: "google", options: { nonce: hashedNonce } },
  );
  const result = res.result as { idToken?: string | null; profile?: { givenName?: string | null; familyName?: string | null } };
  const idToken = result.idToken;
  if (!idToken) return { status: "error" };

  const { data, error } = await supabase.auth.signInWithIdToken({ provider, token: idToken, nonce: rawNonce });
  if (error) return { status: "error", error: error.message };

  // Apple gives the name only the very first time, and never inside the
  // token: keep it on the account so the app can greet people by name.
  const given = result.profile?.givenName?.trim();
  if (provider === "apple" && given && !data.user?.user_metadata?.full_name) {
    const full = [given, result.profile?.familyName?.trim()].filter(Boolean).join(" ");
    await supabase.auth.updateUser({ data: { full_name: full } });
  }
  return { status: "signedIn" };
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
  if (!providers?.includes("apple") || platform() !== "ios" || !hasNativeSignIn()) return null;
  try {
    const { SocialLogin } = await import("@capgo/capacitor-social-login");
    initialized ??= SocialLogin.initialize({ apple: {} });
    await initialized;
    const res = await SocialLogin.login({ provider: "apple", options: { scopes: [] } });
    // Without proper token exchange, the plugin hands Apple's
    // authorization code over as the "access token".
    const result = res.result as { accessToken?: { token?: string } | null; authorizationCode?: string };
    return result.authorizationCode ?? result.accessToken?.token ?? null;
  } catch {
    initialized = null;
    return null;
  }
}
