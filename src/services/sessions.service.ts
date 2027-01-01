"use client";

/**
 * Sessions service: the single data-access layer for practice sessions.
 *
 * Storage strategy:
 *  - Signed-in user -> Firestore, profiles/{user id}/practices (each
 *    person only reaches their own, see firestore.rules; synced across
 *    devices).
 *  - Everyone else (not signed in, or no Firebase configured) ->
 *    localStorage on this device.
 *
 * Practicing and getting AI feedback NEVER requires an account — only
 * syncing history across devices does. This file is the one place that
 * decision is made; every page/hook consumes THIS module, never Firestore
 * directly.
 */

import type {
  AnalysisResult,
  PracticeMode,
  PracticeSession,
  PracticeSessionSummary,
  UserStats,
} from "@/types";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  Timestamp,
  writeBatch,
  type DocumentData,
  type Firestore,
} from "firebase/firestore/lite";
import { getCurrentUser, getDb } from "@/lib/firebase/client";
import { getLocale, DICTIONARIES } from "@/lib/i18n";
import { accountPremiumHidden } from "@/lib/admin-preview";
import { isAdminEmail, isReviewAccount } from "@/lib/admin";
import { FREE_PRACTICES } from "@/lib/plans";
import { isNativeApp } from "@/lib/native";
import { getDevicePremium } from "@/lib/purchases";
import { sessionsCache } from "@/lib/sessions-cache";
import { deleteTake, moveTakes } from "@/lib/take-audio";

const LOCAL_KEY = "eloq-sessions";
const GUEST_USER_ID = "guest";

/** Thrown by checkFreeQuota() specifically, so callers can tell a
 *  capped-out free user apart from any other failure and show an upgrade
 *  prompt instead of a generic error. */
export class QuotaExceededError extends Error {}

/** How many practices were ever saved on this device, by anyone (guest
 *  or any account). Never goes down: deleting a practice, signing in,
 *  signing out or creating a new account doesn't give the free practice
 *  back. */
const DEVICE_COUNT_KEY = "eloq-device-practices";

function devicePracticeCount(): number {
  if (typeof window === "undefined") return 0;
  try {
    return Number(localStorage.getItem(DEVICE_COUNT_KEY)) || 0;
  } catch {
    return 0;
  }
}

function countDevicePractice() {
  try {
    localStorage.setItem(DEVICE_COUNT_KEY, String(devicePracticeCount() + 1));
  } catch {
    // No storage: the account's own list still counts.
  }
}

/** How many practices count against the free plan: all of them, ever
 *  (see FREE_PRACTICES) — the ones in the list shown (account or guest),
 *  the guest ones still on this device after signing in, and every one
 *  ever done on this device. */
export function freePracticesUsed(sessions: PracticeSession[]): number {
  return Math.max(sessions.length, readLocal().length, devicePracticeCount());
}

/** Free practices here. In the apps there are none: a new person answers
 *  the first questions and goes straight to the Premium screen, whose
 *  yearly plan has the store's free trial. The website keeps its free
 *  practice (it has no free trial). */
export function freePracticeLimit(): number {
  return isNativeApp() ? 0 : FREE_PRACTICES;
}

export interface CreateSessionInput {
  topic: string;
  mode: PracticeMode;
  durationSeconds: number;
  analysis: AnalysisResult;
}

/* ── localStorage backend (guest / no account) ───────────────────────── */

function readLocal(): PracticeSession[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function writeLocal(sessions: PracticeSession[]) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(sessions));
}

/* ── Firestore backend (signed-in users) ─────────────────────────────── */

const practices = (db: Firestore, userId: string) => collection(db, "profiles", userId, "practices");

function toPractice(id: string, userId: string, data: DocumentData): PracticeSession {
  return {
    id,
    userId,
    topic: data.topic,
    mode: data.mode,
    durationSeconds: data.durationSeconds,
    createdAt: (data.createdAt as Timestamp).toDate().toISOString(),
    analysis: data.analysis,
  };
}

function toDocument(session: PracticeSession): DocumentData {
  return {
    topic: session.topic,
    mode: session.mode,
    durationSeconds: session.durationSeconds,
    createdAt: Timestamp.fromDate(new Date(session.createdAt)),
    analysis: session.analysis,
  };
}

/** The signed-in person's place in Firestore, or null for guests (and when
 *  Firebase isn't configured) — decides the storage for every call below. */
async function getAccount(): Promise<{ db: Firestore; userId: string; email: string | null } | null> {
  const user = await getCurrentUser();
  const db = getDb();
  return user && db ? { db, userId: user.id, email: user.email } : null;
}

const DAY = 86_400_000;

/** Whether the account has Premium, as our server saved it
 *  (subscriptions/{user id}, which only the server can write). One bought
 *  in the apps counts until its end date, with a day of slack, as on the
 *  phone and on the server. */
export async function accountIsPro(userId: string): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  const data = (await getDoc(doc(db, "subscriptions", userId))).data();
  if (data?.manual === true) return true;
  if (data?.pro !== true) return false;
  if (data.store === "web") return true;
  return data.expiresAt instanceof Timestamp && data.expiresAt.toMillis() + DAY > Date.now();
}

/* ── Public API ──────────────────────────────────────────────────────── */

/** Newest first. Also refreshes the in-memory copy the screens start from. */
export async function listSessions(): Promise<PracticeSession[]> {
  const account = await getAccount();
  if (!account) {
    const local = readLocal().sort(
      (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt),
    );
    sessionsCache.set(local);
    return local;
  }

  const { db, userId } = account;
  const found = await getDocs(query(practices(db, userId), orderBy("createdAt", "desc")));
  const sessions = found.docs.map((d) => toPractice(d.id, userId, d.data()));
  sessionsCache.set(sessions);
  return sessions;
}

export async function getSession(id: string): Promise<PracticeSession | null> {
  // Already loaded with the list (a practice just finished, or one opened
  // from the history): no need to ask again.
  const known = sessionsCache.get()?.find((s) => s.id === id);
  if (known) return known;
  const account = await getAccount();
  if (!account) {
    return readLocal().find((s) => s.id === id) ?? null;
  }

  const found = await getDoc(doc(practices(account.db, account.userId), id));
  return found.exists() ? toPractice(found.id, account.userId, found.data()) : null;
}

/** Throws if a free-plan user has used up the week's free practices. A
 *  no-op for Premium (bought in the app or tied to the account). It counts
 *  the practices saved this week — on the account, or on the device for
 *  guests — so it is the same rule everywhere. Callers should run this
 *  BEFORE recording and before spending an OpenAI call on analysis, not
 *  just before saving — otherwise a capped user records a whole
 *  take (and we pay for its analysis) only to be told they're over quota. */
export async function checkFreeQuota(): Promise<void> {
  if (getDevicePremium()) return;

  const account = await getAccount();
  const email = account?.email;
  // The store reviewers' demo account always has Premium.
  if (isReviewAccount(email)) return;
  // Founders: the Settings switch decides, whatever the database says.
  if (isAdminEmail(email)) {
    if (!accountPremiumHidden(email)) return;
  } else if (account) {
    // (Founders previewing the app as free users get the limit too.)
    if ((await accountIsPro(account.userId)) && !accountPremiumHidden(email)) return;
  }

  if (freePracticesUsed(await listSessions()) >= freePracticeLimit()) {
    throw new QuotaExceededError(DICTIONARIES[getLocale()].billing.quotaExceeded);
  }
}

export async function createSession(
  input: CreateSessionInput,
): Promise<PracticeSession> {
  const account = await getAccount();
  const session: PracticeSession = {
    id: crypto.randomUUID(),
    userId: account?.userId ?? GUEST_USER_ID,
    createdAt: new Date().toISOString(),
    ...input,
  };

  if (!account) {
    writeLocal([session, ...readLocal()]);
    countDevicePractice();
    sessionsCache.add(session);
    return session;
  }

  // Re-checked here (not just before the OpenAI call in analyzeAndSave) as
  // defense-in-depth against a race between two concurrent submissions.
  await checkFreeQuota();

  await setDoc(doc(practices(account.db, account.userId), session.id), toDocument(session));
  countDevicePractice();
  sessionsCache.add(session);
  return session;
}

export const SESSIONS_CHANGED_EVENT = "eloq-sessions-changed";

/** Practices done as a guest on this device move into the account when
 *  someone signs in (with Apple, Google or e-mail), so their history, XP
 *  and streak aren't left behind. They keep their original dates. The
 *  free practice is not given back: the device's own counter already
 *  holds every practice done here (raised to at least the guest ones, for
 *  practices from before that counter existed). Returns how many moved. */
export async function moveGuestSessionsToAccount(): Promise<number> {
  const local = readLocal();
  if (local.length === 0) return 0;
  const account = await getAccount();
  if (!account) return 0;

  // One move at a time, even with two tabs open.
  const LOCK_KEY = "eloq-sessions-moving";
  try {
    const started = Number(localStorage.getItem(LOCK_KEY));
    if (started && Date.now() - started < 30_000) return 0;
    localStorage.setItem(LOCK_KEY, String(Date.now()));
  } catch {
    // No storage: nothing to move anyway.
    return 0;
  }

  try {
    // They keep their ids, so trying again never makes copies.
    const batch = writeBatch(account.db);
    for (const session of local) {
      batch.set(doc(practices(account.db, account.userId), session.id), toDocument(session));
    }
    // If it fails, they stay on the device and the next sign-in tries again.
    await batch.commit();
    localStorage.setItem(DEVICE_COUNT_KEY, String(Math.max(devicePracticeCount(), local.length)));
    writeLocal([]);
    void moveTakes(local.map((session) => session.id), account.userId);
    await listSessions();
    window.dispatchEvent(new Event(SESSIONS_CHANGED_EVENT));
    return local.length;
  } finally {
    try {
      localStorage.removeItem(LOCK_KEY);
    } catch {
      // Ignore.
    }
  }
}

export async function deleteSession(id: string): Promise<void> {
  sessionsCache.remove(id);
  const account = await getAccount();
  if (!account) {
    writeLocal(readLocal().filter((s) => s.id !== id));
    void deleteTake(id);
    return;
  }

  await deleteDoc(doc(practices(account.db, account.userId), id));
  void deleteTake(id);
}

/* ── Derived data ────────────────────────────────────────────────────── */

export function toSummary(session: PracticeSession): PracticeSessionSummary {
  return {
    id: session.id,
    topic: session.topic,
    mode: session.mode,
    durationSeconds: session.durationSeconds,
    createdAt: session.createdAt,
    overallScore: session.analysis.overallScore,
  };
}

/** Aggregate stats for dashboard & profile, computed client-side. */
export function computeStats(sessions: PracticeSession[]): UserStats {
  const sorted = [...sessions].sort(
    (a, b) => +new Date(a.createdAt) - +new Date(b.createdAt),
  );

  const averageScore =
    sorted.length === 0
      ? 0
      : Math.round(
          sorted.reduce((sum, s) => sum + s.analysis.overallScore, 0) /
            sorted.length,
        );

  // Streak: consecutive days (ending today or yesterday) with ≥1 practice.
  const days = new Set(
    sorted.map((s) => new Date(s.createdAt).toDateString()),
  );
  let streak = 0;
  const cursor = new Date();
  if (!days.has(cursor.toDateString())) cursor.setDate(cursor.getDate() - 1);
  while (days.has(cursor.toDateString())) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    totalSessions: sorted.length,
    averageScore,
    currentStreakDays: streak,
    scoreTrend: sorted.map((s) => ({
      date: s.createdAt,
      score: s.analysis.overallScore,
    })),
  };
}
