"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

interface UseUserResult {
  user: User | null;
  loading: boolean;
}

/** Reactive current-user hook; stays in sync with Supabase auth state. */
// Who is signed in, remembered while the app is open, so each screen knows
// it from its first frame instead of starting as "nobody" and correcting.
let known: User | null | undefined;

export function useUser(): UseUserResult {
  const [user, setUser] = useState<User | null>(() => known ?? null);
  // In demo mode (no Supabase) there is nothing to load.
  const [loading, setLoading] = useState(() => isSupabaseConfigured && known === undefined);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    supabase.auth.getUser().then(({ data }) => {
      known = data.user;
      setUser(data.user);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      known = session?.user ?? null;
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  return { user, loading };
}
