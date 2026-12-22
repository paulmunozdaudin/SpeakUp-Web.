"use client";

/**
 * Auth service: thin, typed wrapper around Firebase Authentication for
 * e-mail accounts and the website's Google button (the apps' Apple and
 * Google sheets are in lib/social-auth). All UI components talk to this
 * layer, never to Firebase directly, so swapping/extending the auth
 * backend stays a one-file change.
 */

import { track } from "@vercel/analytics";
import {
  applyActionCode,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  GoogleAuthProvider,
  linkWithCredential,
  OAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type Auth,
  type AuthCredential,
  type AuthError,
  type User,
  type UserCredential,
} from "firebase/auth";
import { authHeaders, getClientAuth, isConfirmed } from "@/lib/firebase/client";
import { logEvent, setUserProperty } from "@/lib/analytics";
import { getStoredReferralCode } from "@/lib/referral";
import { DICTIONARIES, getLocale } from "@/lib/i18n";
import { ensureProfile } from "./profile.service";

export interface AuthResult {
  ok: boolean;
  /** Ready to show, in the person's language. Absent when they simply
   *  closed Google's window. */
  error?: string;
  /** True when the e-mail must be confirmed before the first login. */
  needsEmailConfirmation?: boolean;
  /** True when that e-mail could not be sent (logging in sends it again). */
  confirmationFailed?: boolean;
}

const texts = () => DICTIONARIES[getLocale()].auth;

/** Firebase's error codes, as something a person can act on. */
export function authErrorText(error: unknown): string {
  const t = texts().errors;
  switch ((error as { code?: string } | null)?.code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return t.wrongCredentials;
    case "auth/email-already-in-use":
      return t.emailInUse;
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return t.weakPassword;
    case "auth/invalid-email":
      return texts().validation.emailInvalid;
    case "auth/too-many-requests":
    case "auth/quota-exceeded":
      return t.tooManyRequests;
    case "auth/network-request-failed":
      return t.network;
    case "auth/user-disabled":
      return t.disabled;
    case "auth/expired-action-code":
    case "auth/invalid-action-code":
      return t.linkExpired;
    case "auth/popup-blocked":
      return t.popupBlocked;
    case "auth/account-exists-with-different-credential":
      return t.otherMethod;
    default:
      return texts().genericError;
  }
}

function failed(error: unknown): AuthResult {
  console.error("[auth]", (error as { code?: string } | null)?.code ?? error);
  return { ok: false, error: authErrorText(error) };
}

function configuredAuth(): Auth | null {
  const auth = getClientAuth();
  // Firebase's own e-mails and pages go out in the person's language.
  if (auth) auth.languageCode = getLocale();
  return auth;
}

/* ── Same e-mail, same account ───────────────────────────────────────── */

/** Someone tried Apple or Google with an e-mail that already has an account
 *  made another way. Kept until they sign in that way, then joined to it. */
let pending: { email: string | null; credential: AuthCredential } | null = null;

export function rememberPendingCredential(error: unknown): void {
  const e = error as AuthError;
  if (e?.code !== "auth/account-exists-with-different-credential") return;
  const credential = OAuthProvider.credentialFromError(e) ?? GoogleAuthProvider.credentialFromError(e);
  if (credential) pending = { email: e.customData?.email ?? null, credential };
}

/** What every sign-in does once it worked, whatever the method. */
export async function afterSignIn(result: UserCredential, method: "google" | "apple" | "email"): Promise<void> {
  const { user } = result;
  if (pending) {
    const { email, credential } = pending;
    pending = null;
    if (email && email.toLowerCase() === user.email?.toLowerCase()) {
      await linkWithCredential(user, credential).catch((error) => console.error("[auth] not linked:", error?.code));
    }
  }
  // An e-mail account was already counted when it was created (signUp).
  const isNew = method !== "email" && getAdditionalUserInfo(result)?.isNewUser;
  logEvent(isNew ? "sign_up" : "login", { method });
  setUserProperty("sign_in_method", method);
  await ensureProfile(user.uid, user.displayName);
}

/* ── E-mail and password ─────────────────────────────────────────────── */

async function sendConfirmation(user: User): Promise<void> {
  await sendEmailVerification(user, { url: `${window.location.origin}/login` });
}

/** Creates the account and sends the confirmation e-mail. The person signs
 *  in once they have confirmed it, in any browser. */
export async function signUp(
  fullName: string,
  email: string,
  password: string,
): Promise<AuthResult> {
  const auth = configuredAuth();
  if (!auth) return { ok: false, error: texts().errors.notConfigured };

  let user: User;
  try {
    user = (await createUserWithEmailAndPassword(auth, email, password)).user;
  } catch (error) {
    return failed(error);
  }
  track("signup_completed");
  logEvent("sign_up", { method: "email" });

  // The account exists now: nothing below may make it look as if it failed.
  // (Signing in sends the confirmation e-mail again if it didn't go out.)
  await updateProfile(user, { displayName: fullName }).catch(() => {});
  const [sent] = await Promise.allSettled([sendConfirmation(user), ensureProfile(user.uid, fullName), attachReferral()]);
  await firebaseSignOut(auth).catch(() => {});
  return { ok: true, needsEmailConfirmation: true, confirmationFailed: sent.status === "rejected" };
}

/** They may confirm and sign in from another browser, which won't have the
 *  code: attach it now. */
async function attachReferral(): Promise<void> {
  const code = getStoredReferralCode();
  if (!code) return;
  await fetch("/api/referral/attach", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ code }),
  });
}

export async function signIn(
  email: string,
  password: string,
): Promise<AuthResult> {
  const auth = configuredAuth();
  if (!auth) return { ok: false, error: texts().errors.notConfigured };
  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    if (!isConfirmed(result.user)) {
      const sent = await sendConfirmation(result.user).then(() => true, () => false);
      await firebaseSignOut(auth);
      return { ok: false, error: sent ? texts().errors.notConfirmedSent : texts().errors.notConfirmed };
    }
    await afterSignIn(result, "email");
    return { ok: true };
  } catch (error) {
    return failed(error);
  }
}

export async function signOut(): Promise<AuthResult> {
  const auth = getClientAuth();
  if (!auth) return { ok: false, error: texts().errors.notConfigured };
  try {
    await firebaseSignOut(auth);
    return { ok: true };
  } catch (error) {
    return failed(error);
  }
}

export async function requestPasswordReset(email: string): Promise<AuthResult> {
  const auth = configuredAuth();
  if (!auth) return { ok: false, error: texts().errors.notConfigured };
  try {
    await sendPasswordResetEmail(auth, email, { url: `${window.location.origin}/login` });
    return { ok: true };
  } catch (error) {
    // Whether an e-mail has an account is never revealed.
    if ((error as AuthError).code === "auth/user-not-found") return { ok: true };
    return failed(error);
  }
}

/** Sets the new password with the code from the reset e-mail's link. */
export async function resetPassword(code: string, newPassword: string): Promise<AuthResult> {
  const auth = configuredAuth();
  if (!auth) return { ok: false, error: texts().errors.notConfigured };
  try {
    await confirmPasswordReset(auth, code, newPassword);
    return { ok: true };
  } catch (error) {
    return failed(error);
  }
}

/** Confirms the address with the code from the confirmation e-mail's link. */
export async function confirmEmail(code: string): Promise<AuthResult> {
  const auth = configuredAuth();
  if (!auth) return { ok: false, error: texts().errors.notConfigured };
  try {
    await applyActionCode(auth, code);
    return { ok: true };
  } catch (error) {
    return failed(error);
  }
}

/* ── Google on the website ───────────────────────────────────────────── */

/** Opens Google's window over the page. Must be called straight from a tap
 *  (browsers block the window otherwise). */
export async function signInWithGoogle(): Promise<AuthResult> {
  const auth = configuredAuth();
  if (!auth) return { ok: false, error: texts().errors.notConfigured };
  const provider = new GoogleAuthProvider();
  // Lets people with more than one Google account (personal + school)
  // pick, instead of silently reusing the one signed in.
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await afterSignIn(await signInWithPopup(auth, provider), "google");
    return { ok: true };
  } catch (error) {
    const code = (error as AuthError).code;
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request" || code === "auth/user-cancelled") {
      return { ok: false };
    }
    rememberPendingCredential(error);
    return failed(error);
  }
}
