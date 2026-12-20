"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useFreeQuota } from "@/hooks/use-free-quota";

/** Still reachable once the free practice is used: the paywall itself,
 *  Settings (account, sign-in to restore a plan, deleting the account,
 *  legal), the results (their score), and the practice screens, which
 *  send to the paywall themselves before recording — and must not be
 *  pulled away mid-analysis of the free practice. */
const OPEN = ["/premium", "/settings", "/results", "/challenges/play", "/practice", "/interview", "/exam"];

/**
 * The hard paywall: after their first practice, someone without Premium who
 * opens any other screen of the app lands on Premium. Renders nothing.
 */
export function PaywallGate() {
  const pathname = usePathname();
  const router = useRouter();
  const quota = useFreeQuota(); // null while loading and for Premium
  const locked = quota !== null && quota.left === 0;

  useEffect(() => {
    if (locked && !OPEN.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
      router.replace("/premium?limit=1");
    }
  }, [locked, pathname, router]);

  return null;
}
