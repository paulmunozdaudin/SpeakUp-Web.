"use client";

import { useEffect } from "react";
import { logScreen } from "@/lib/analytics";

/** Counts the screen being seen, for pages with several screens inside
 *  (the rest are counted by their address: components/analytics/app-tracker).
 *  Null: nothing to count yet. */
export function useScreen(name: string | null): void {
  useEffect(() => {
    if (name) logScreen(name);
  }, [name]);
}
