"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDict } from "@/lib/i18n";
import { confirmEmail } from "@/services/auth.service";

/**
 * Where the links in Firebase's e-mails (confirm the address, new password)
 * land once this address is set as the "action URL" in Firebase console →
 * Authentication → Templates. Until then Firebase shows its own page,
 * which works too.
 */
export default function AuthActionPage() {
  const d = useDict();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const mode = params.get("mode");
    const code = params.get("oobCode") ?? "";
    if (mode === "resetPassword") {
      router.replace(`/reset-password?oobCode=${encodeURIComponent(code)}`);
      return;
    }
    // verifyEmail, and recoverEmail / verifyAndChangeEmail: all just apply
    // the code.
    void confirmEmail(code).then((result) => {
      if (result.ok) router.replace("/login?done=email");
      else setError(result.error ?? d.auth.genericError);
    });
  }, [router, d]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      {error ? (
        <>
          <p role="alert">{error}</p>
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
