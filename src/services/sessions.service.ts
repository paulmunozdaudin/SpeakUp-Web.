"use client";

/**
 * Sessions service: the single data-access layer for practice sessions.
 *
 * Storage strategy:
 *  - Signed-in user + Supabase configured -> `practice_sessions` table
 *    (RLS-protected, synced across devices).
 *  - Everyone else (no Supabase configured, OR Supabase configured but the
 *    visitor isn't logged in) -> localStorage on this device.
 *
 * Practicing and getting AI feedback NEVER requires an account — only
 * syncing history across devices does. This file is the one place that
 * decision is made; every page/hook consumes THIS module, never Supabase
 * directly.
 */

import type {
  AnalysisResult,
  PracticeMode,
  PracticeSession,
  PracticeSessionSummary,
  UserStats,
} from "@/types";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getLocale, DICTIONARIES } from "@/lib/i18n";
import { accountPremiumHidden } from "@/lib/admin-preview";
import { isAdminEmail, isReviewAccount } from "@/lib/admin";
import { FREE_PRACTICES } from "@/lib/plans";
import { isNativeApp } from "@/lib/native";
import { getDevicePremium } from "@/lib/purchases";
import { sessionsCache } from "@/lib/sessions-cache";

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

/* ── Supabase backend (signed-in users) ──────────────────────────────── */

interface SessionRow {
  id: string;
  user_id: string;
  topic: string;
  mode: PracticeMode;
  duration_seconds: number;
  created_at: string;
  analysis: AnalysisResult;
}

function rowToSession(row: SessionRow): PracticeSession {
  return {
    id: row.id,
    userId: row.user_id,
    topic: row.topic,
    mode: row.mode,
    durationSeconds: row.duration_seconds,
    createdAt: row.created_at,
    analysis: row.analysis,
  };
}

/** Resolves the current signed-in user, if any — used to decide the
 *  storage backend for every call below. Returns null for guests, and also
 *  when Supabase isn't configured at all. */
async function getCurrentUserId(): Promise<{
  supabase: ReturnType<typeof getSupabaseBrowserClient>;
  userId: string | null;
  email: string | null;
}> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return { supabase: null, userId: null, email: null };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, userId: user?.id ?? null, email: user?.email ?? null };
}

/* ── Public API ──────────────────────────────────────────────────────── */

/** Newest first. Also refreshes the in-memory copy the screens start from. */
export async function listSessions(): Promise<PracticeSession[]> {
  const { supabase, userId } = await getCurrentUserId();
  if (!supabase || !userId) {
    const local = readLocal().sort(
      (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt),
    );
    sessionsCache.set(local);
    return local;
  }

  const { data, error } = await supabase
    .from("practice_sessions")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  const sessions = (data as SessionRow[]).map(rowToSession);
  sessionsCache.set(sessions);
  return sessions;
}

export async function getSession(id: string): Promise<PracticeSession | null> {
  // Already loaded with the list (a practice just finished, or one opened
  // from the history): no need to ask again.
  const known = sessionsCache.get()?.find((s) => s.id === id);
  if (known) return known;
  const { supabase, userId } = await getCurrentUserId();
  if (!supabase || !userId) {
    return readLocal().find((s) => s.id === id) ?? null;
  }

  const { data, error } = await supabase
    .from("practice_sessions")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? rowToSession(data as SessionRow) : null;
}

/** Throws if a free-plan user has used up the week's free practices. A
 *  no-op for Premium (bought in the app or tied to the account). It counts
 *  the practices saved this week — on the account, or on the device for
 *  guests — so it is the same rule everywhere. Callers should run this
 *  BEFORE recording and before spending an OpenAI call on analysis, not
 *  just before the DB insert — otherwise a capped user records a whole
 *  take (and we pay for its analysis) only to be told they're over quota. */
export async function checkFreeQuota(): Promise<void> {
  if (getDevicePremium()) return;

  const { supabase, userId, email } = await getCurrentUserId();
  // The store reviewers' demo account always has Premium.
  if (isReviewAccount(email)) return;
  // Founders: the Settings switch decides, whatever the database says.
  if (isAdminEmail(email)) {
    if (!accountPremiumHidden(email)) return;
  } else if (supabase && userId) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("subscription_status")
      .eq("id", userId)
      .maybeSingle();
    // (Founders previewing the app as free users get the limit too.)
    if (profile?.subscription_status === "pro" && !accountPremiumHidden(email)) return;
  }

  if (freePracticesUsed(await listSessions()) >= freePracticeLimit()) {
    throw new QuotaExceededError(DICTIONARIES[getLocale()].billing.quotaExceeded);
  }
}

export async function createSession(
  input: CreateSessionInput,
): Promise<PracticeSession> {
  const { supabase, userId } = await getCurrentUserId();

  if (!supabase || !userId) {
    const session: PracticeSession = {
      id: crypto.randomUUID(),
      userId: GUEST_USER_ID,
      createdAt: new Date().toISOString(),
      ...input,
    };
    writeLocal([session, ...readLocal()]);
    countDevicePractice();
    sessionsCache.add(session);
    return session;
  }

  // Re-checked here (not just before the OpenAI call in analyzeAndSave) as
  // defense-in-depth against a race between two concurrent submissions.
  await checkFreeQuota();

  const { data, error } = await supabase
    .from("practice_sessions")
    .insert({
      user_id: userId,
      topic: input.topic,
      mode: input.mode,
      duration_seconds: input.durationSeconds,
      analysis: input.analysis,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  countDevicePractice();
  const saved = rowToSession(data as SessionRow);
  sessionsCache.add(saved);
  return saved;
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
  const { supabase, userId } = await getCurrentUserId();
  if (!supabase || !userId) return 0;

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
    const { error } = await supabase.from("practice_sessions").insert(
      local.map((session) => ({
        user_id: userId,
        topic: session.topic,
        mode: session.mode,
        duration_seconds: session.durationSeconds,
        analysis: session.analysis,
        created_at: session.createdAt,
      })),
    );
    // Not moved: they stay on the device and the next sign-in tries again.
    if (error) return 0;
    localStorage.setItem(DEVICE_COUNT_KEY, String(Math.max(devicePracticeCount(), local.length)));
    writeLocal([]);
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
  const { supabase, userId } = await getCurrentUserId();
  if (!supabase || !userId) {
    writeLocal(readLocal().filter((s) => s.id !== id));
    return;
  }

  const { error } = await supabase
    .from("practice_sessions")
    .delete()
    .eq("id", id);
  if (error) throw new Error(error.message);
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
