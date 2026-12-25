"use client";

import { useEffect } from "react";
import { usePremium } from "@/hooks/use-premium";
import { useDict } from "@/lib/i18n";
import { keepReminding } from "@/lib/reminders";

/** Someone who asked for reminders before subscribing only got the first
 *  three: once they have Premium, the rest. Renders nothing. */
export function KeepReminding() {
  const r = useDict().challenges.reminder;
  const { isPremium } = usePremium();

  useEffect(() => {
    if (isPremium) void keepReminding({ title: r.notificationTitle, body: r.notificationBody });
  }, [isPremium, r]);

  return null;
}
