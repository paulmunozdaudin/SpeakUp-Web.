"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useFreeQuota } from "@/hooks/use-free-quota";
import { paywallSeen } from "@/lib/paywall-entry";

/** Still reachable once the free practice is used: the paywall itself,
 *  Settings (account, sign-in to restore a plan, deleting the account,
 *  legal), the results (their score), and the practice screens, which
 *  send to the paywall themselves before recording — and must not be
 *  pulled away mid-analysis of the free practice. */
const OPEN = ["/premium", "/settings", "/results", "/challenges/play", "/practice", "/interview", "/exam"];

/**
 * After their first practice, someone without Premium lands on the Premium
 * screen when they open the app. Once they close it (see paywall-entry),
 * they can look around, and starting anything leads back to Premium.
 * Renders nothing.
 */
export function PaywallGate() {
  const pathname = usePathname();
  const router = useRouter();
  const quota = useFreeQuota(); // null while loading and for Premium
  const locked = quota !== null && quota.left === 0;

  useEffect(() => {
    if (locked && !paywallSeen() && !OPEN.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
      router.replace("/premium?limit=1");
    }
  }, [locked, pathname, router]);

  return null;
}
