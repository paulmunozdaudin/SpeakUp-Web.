import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { initializeFirestore, type Firestore } from "firebase-admin/firestore";
import { firebaseConfig } from "./config";

/**
 * firebase-admin: reads and writes past firestore.rules. Server only, never
 * import from a "use client" file.
 *
 * Needs FIREBASE_SERVICE_ACCOUNT_JSON (secret, only in Vercel): the whole
 * JSON key from Firebase console → Project settings → Service accounts.
 */

const emulated = process.env.NODE_ENV !== "production" && Boolean(process.env.FIRESTORE_EMULATOR_HOST);

let app: App | null | undefined;
function getAdminApp(): App | null {
  if (app !== undefined) return app;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (getApps().length > 0) app = getApps()[0];
  else if (raw) {
    try {
      const account = JSON.parse(raw) as { project_id: string; client_email: string; private_key: string };
      app = initializeApp({
        credential: cert({
          projectId: account.project_id,
          clientEmail: account.client_email,
          privateKey: account.private_key.replace(/\\n/g, "\n"),
        }),
      });
    } catch {
      // Never log the value itself.
      console.error("[firebase-admin] FIREBASE_SERVICE_ACCOUNT_JSON is not a valid service account key");
      app = null;
    }
  } else app = emulated ? initializeApp({ projectId: firebaseConfig.projectId }) : null;
  return app;
}

export function getAdminAuth(): Auth | null {
  const adminApp = getAdminApp();
  return adminApp && getAuth(adminApp);
}

let db: Firestore | null = null;
export function getAdminDb(): Firestore | null {
  const adminApp = getAdminApp();
  if (!adminApp) return null;
  // REST instead of gRPC: much faster to start in a Vercel function. (It
  // needs a real key, so not against a bare emulator.)
  db ??= initializeFirestore(adminApp, { preferRest: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON) });
  return db;
}
