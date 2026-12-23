"use client";

import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
  onIdTokenChanged,
  type Auth,
  type User,
} from "firebase/auth";
import { connectFirestoreEmulator, initializeFirestore, type Firestore } from "firebase/firestore/lite";
import { isNativeApp } from "@/lib/native";
import { EMULATORS, firebaseConfig, isFirebaseConfigured } from "./config";

/**
 * Browser-side Firebase (singletons). Everything returns null / "nobody"
 * when Firebase isn't configured, so callers fall back to demo mode
 * instead of crashing.
 */

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured || typeof window === "undefined") return null;
  return getApps()[0] ?? initializeApp(firebaseConfig);
}

let auth: Auth | null = null;
export function getClientAuth(): Auth | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!auth) {
    auth = initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      // Google's pop-up only exists on the website; the apps use the
      // phone's own sheets (lib/social-auth).
      popupRedirectResolver: isNativeApp() ? undefined : browserPopupRedirectResolver,
    });
    if (EMULATORS) connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  }
  return auth;
}

let db: Firestore | null = null;
export function getDb(): Firestore | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!db) {
    db = initializeFirestore(app, { ignoreUndefinedProperties: true });
    if (EMULATORS) connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  return db;
}

/* ── Who is signed in ────────────────────────────────────────────────── */

export interface AppUser {
  id: string;
  /** Only when it is verified: the founders are recognised by it. */
  email: string | null;
  fullName: string | null;
  /** How they can sign in: "password", "google.com", "apple.com". */
  providers: string[];
}

/** An account made with e-mail counts as signed in only once its address
 *  is confirmed (as the server and firestore.rules also check): otherwise
 *  anyone could sign up with someone else's e-mail. */
export function isConfirmed(user: User): boolean {
  return user.emailVerified || user.providerData.some((p) => p.providerId === "google.com" || p.providerId === "apple.com");
}

function toAppUser(user: User | null): AppUser | null {
  if (!user || !isConfirmed(user)) return null;
  return {
    id: user.uid,
    email: user.emailVerified ? user.email : null,
    fullName: user.displayName,
    providers: user.providerData.map((p) => p.providerId),
  };
}

// The same object while nothing about the person changes: Firebase renews
// the session every hour, and screens must not react to that.
let last: AppUser | null = null;
function stable(user: AppUser | null): AppUser | null {
  if (JSON.stringify(user) !== JSON.stringify(last)) last = user;
  return last;
}

/** Calls back with the signed-in person (or null): once as soon as it is
 *  known, then on every sign-in, sign-out and change of name. */
export function onUser(callback: (user: AppUser | null) => void): () => void {
  const clientAuth = getClientAuth();
  if (!clientAuth) return () => {};
  return onIdTokenChanged(clientAuth, (user) => callback(stable(toAppUser(user))));
}

export async function getCurrentUser(): Promise<AppUser | null> {
  const clientAuth = getClientAuth();
  if (!clientAuth) return null;
  await clientAuth.authStateReady();
  return stable(toAppUser(clientAuth.currentUser));
}

/** Header that tells our server who is asking (it checks it with
 *  firebase-admin). Empty for guests. */
export async function authHeaders(): Promise<Record<string, string>> {
  const clientAuth = getClientAuth();
  if (!clientAuth) return {};
  try {
    await clientAuth.authStateReady();
    const token = await clientAuth.currentUser?.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    // No connection to renew the session: the request goes as a guest.
    return {};
  }
}
