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
import { isNativeApp } from "@/lib/native";
import { FREE_WEEKLY_PRACTICES } from "@/lib/plans";
import { getDevicePremium, isStoreReady } from "@/lib/purchases";

const LOCAL_KEY = "eloq-sessions";
const GUEST_USER_ID = "guest";

/** Thrown by checkFreeQuota() specifically, so callers can tell a
 *  capped-out free user apart from any other failure and show an upgrade
 *  prompt instead of a generic error. */
export class QuotaExceededError extends Error {}

/** Free-plan sessions per calendar week (Monday-Sunday) — matches the
 *  pricing page copy. Guests (no account) are never capped; the limit only
 *  applies once practices start syncing to a real account, to give Pro a
 *  reason to exist. */
const FREE_WEEKLY_SESSION_LIMIT = FREE_WEEKLY_PRACTICES;

/** 1-minute challenges are meant to be done daily, so they never count
 *  toward (or are blocked by) the weekly free limit. */
export function isQuotaExempt(mode: PracticeMode): boolean {
  return mode === "challenge";
}

/** Midnight of the Monday that starts the current calendar week. */
function startOfWeek(): Date {
  const date = new Date();
  const daysSinceMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysSinceMonday);
  date.setHours(0, 0, 0, 0);
  return date;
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

export async function listSessions(): Promise<PracticeSession[]> {
  const { supabase, userId } = await getCurrentUserId();
  if (!supabase || !userId) {
    return readLocal().sort(
      (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt),
    );
  }

  const { data, error } = await supabase
    .from("practice_sessions")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data as SessionRow[]).map(rowToSession);
}

export async function getSession(id: string): Promise<PracticeSession | null> {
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

/** Throws if a free-plan user has hit their weekly session cap. A no-op
 *  for Premium (bought in the app or tied to the account). On the website
 *  guests are never capped; in the app they are (once the App Store can
 *  sell Premium), counted from the practices saved on the device —
 *  otherwise Premium would only ever matter to people with an account. Callers should run this BEFORE
 *  spending an OpenAI call on analysis, not just before the DB insert —
 *  otherwise a capped user still pays for (and immediately loses) a full
 *  AI analysis before being told they're over quota. */
export async function checkFreeQuota(): Promise<void> {
  if (getDevicePremium()) return;

  const { supabase, userId, email } = await getCurrentUserId();
  if (!supabase || !userId) {
    if (!isNativeApp() || !isStoreReady()) return;
    const weekStart = startOfWeek().getTime();
    const used = readLocal().filter(
      (s) => s.mode !== "challenge" && new Date(s.createdAt).getTime() >= weekStart,
    ).length;
    if (used >= FREE_WEEKLY_SESSION_LIMIT) {
      throw new QuotaExceededError(DICTIONARIES[getLocale()].billing.quotaExceeded);
    }
    return;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("subscription_status")
    .eq("id", userId)
    .maybeSingle();

  // (Founders previewing the app as free users get the limit too.)
  if (profile?.subscription_status === "pro" && !accountPremiumHidden(email)) return;

  const { count } = await supabase
    .from("practice_sessions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .neq("mode", "challenge")
    .gte("created_at", startOfWeek().toISOString());

  if ((count ?? 0) >= FREE_WEEKLY_SESSION_LIMIT) {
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
    return session;
  }

  // Re-checked here (not just before the OpenAI call in analyzeAndSave) as
  // defense-in-depth against a race between two concurrent submissions.
  if (!isQuotaExempt(input.mode)) await checkFreeQuota();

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
  return rowToSession(data as SessionRow);
}

export async function deleteSession(id: string): Promise<void> {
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
