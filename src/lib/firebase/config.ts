/**
 * Firebase web configuration (Firebase console → Project settings → Your
 * apps → "Eloq app"). These values identify the project; they travel in
 * every page and are not secrets. What protects the data is
 * firestore.rules and the server.
 *
 * Without them the app runs in demo mode: no accounts, practices kept on
 * the device.
 */

export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ?? "",
};

export const isFirebaseConfigured =
  firebaseConfig.apiKey.length > 0 && firebaseConfig.projectId.length > 0 && firebaseConfig.appId.length > 0;

/** Local development against the Firebase emulators (see README). Never in
 *  a production build. */
export const EMULATORS =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "1";
