"use client";

/**
 * The last list of practices that was loaded, kept in memory while the app
 * is open. Every tab needs that list (home, challenges, progress,
 * profile…); without this, each one would start empty and flash its
 * loading state on every change of tab. With it they draw at once from
 * what is already known and quietly refresh.
 */

import type { PracticeSession } from "@/types";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

let cached: PracticeSession[] | null = null;

// A different person signing in (or out) must never see the previous list.
let knownUserId: string | null | undefined;
let watching = false;
function watchAuth() {
  if (watching || typeof window === "undefined") return;
  watching = true;
  getSupabaseBrowserClient()?.auth.onAuthStateChange((_event, session) => {
    const id = session?.user?.id ?? null;
    if (knownUserId !== undefined && knownUserId !== id) cached = null;
    knownUserId = id;
  });
}

export const sessionsCache = {
  get(): PracticeSession[] | null {
    watchAuth();
    return cached;
  },
  set(sessions: PracticeSession[]) {
    watchAuth();
    cached = sessions;
  },
  add(session: PracticeSession) {
    if (cached) cached = [session, ...cached];
  },
  remove(id: string) {
    if (cached) cached = cached.filter((s) => s.id !== id);
  },
};
