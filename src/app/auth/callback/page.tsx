"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDict } from "@/lib/i18n";
import { finishApplePage } from "@/lib/social-auth";

/** End of "Continue with Apple" in the Android app: Apple's answer arrives
 *  after the "#" of the address (see NativeBridge). */
export default function AuthCallbackPage() {
  const d = useDict();
  const router = useRouter();
  // Empty: something failed without a reason to show.
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const answer = new URLSearchParams(window.location.hash.slice(1));
    // The token has no business staying in the address.
    window.history.replaceState(null, "", window.location.pathname);
    void finishApplePage(answer).then((result) => {
      if (result.status === "signedIn") router.replace(result.next ?? "/home");
      else if (result.status === "cancelled") router.replace("/login");
      else setError(result.error ?? "");
    });
  }, [router]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      {error !== null ? (
        <>
          <p role="alert">{error || d.auth.genericError}</p>
          <Link href="/login">
            <Button variant="secondary">{d.auth.backToLogin}</Button>
          </Link>
        </>
      ) : (
        <Loader2 className="h-8 w-8 animate-spin text-muted" />
      )}
    </main>
  );
}
