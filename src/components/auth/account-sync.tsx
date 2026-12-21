"use client";

import { useEffect } from "react";
import { useUser } from "@/hooks/use-user";
import { isNativeApp } from "@/lib/native";
import { moveGuestSessionsToAccount } from "@/services/sessions.service";

/**
 * Mounted once in the root layout (renders nothing): whenever someone is
 * signed in — right after Apple, Google or e-mail sign-in, or on a later
 * visit — the practices they did on this device as a guest move into
 * their account, so no history, XP or streak is lost. Only in the iPhone
 * and Android apps: the website is left as it is.
 */
export function AccountSync() {
  const { user } = useUser();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId || !isNativeApp()) return;
    void moveGuestSessionsToAccount().catch(() => {
      // Left on the device; the next visit tries again.
    });
  }, [userId]);

  return null;
}
