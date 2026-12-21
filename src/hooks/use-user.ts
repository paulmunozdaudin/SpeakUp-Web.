"use client";

import { useEffect, useState } from "react";
import { onUser, type AppUser } from "@/lib/firebase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";

interface UseUserResult {
  user: AppUser | null;
  loading: boolean;
}

// Who is signed in, remembered while the app is open, so each screen knows
// it from its first frame instead of starting as "nobody" and correcting.
let known: AppUser | null | undefined;

/** Reactive current-user hook; stays in sync with Firebase Authentication. */
export function useUser(): UseUserResult {
  const [user, setUser] = useState<AppUser | null>(() => known ?? null);
  // In demo mode (no Firebase) there is nothing to load.
  const [loading, setLoading] = useState(() => isFirebaseConfigured && known === undefined);

  useEffect(
    () =>
      onUser((current) => {
        known = current;
        setUser(current);
        setLoading(false);
      }),
    [],
  );

  return { user, loading };
}
