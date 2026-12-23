"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { AccountsNotice } from "@/components/auth/accounts-notice";
import { LanguageToggle } from "@/components/theme/language-toggle";
import { useDict } from "@/lib/i18n";
import { useUser } from "@/hooks/use-user";
import { AppOnly } from "@/components/web/app-only";

/** Pages that make no sense for someone already signed in. */
const SIGNED_OUT_PAGES = ["/login", "/signup", "/forgot-password"];

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const d = useDict();
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading } = useUser();

  // Already signed in when the page opened: to the app. Only looked at
  // once: someone who signs in here goes where the form sends them.
  const checked = useRef(false);
  useEffect(() => {
    if (loading || checked.current) return;
    checked.current = true;
    if (user && SIGNED_OUT_PAGES.includes(pathname)) router.replace("/dashboard");
  }, [loading, user, pathname, router]);

  const page = (
    <main className="relative flex flex-1 flex-col items-center justify-center px-4 py-16">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[400px] bg-[radial-gradient(ellipse_at_top,var(--accent-soft),transparent_65%)]"
      />
      <Link
        href="/"
        className="absolute left-4 top-[calc(env(safe-area-inset-top)+1rem)] inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground sm:left-6 sm:top-[calc(env(safe-area-inset-top)+1.5rem)]"
      >
        <ArrowLeft className="h-4 w-4" />
        {d.common.home}
      </Link>
      <div className="absolute right-4 top-[calc(env(safe-area-inset-top)+1rem)] sm:right-6 sm:top-[calc(env(safe-area-inset-top)+1.5rem)]">
        <LanguageToggle />
      </div>
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <AccountsNotice />
        <div className="rounded-3xl border border-border bg-surface p-8 shadow-xl shadow-black/5">
          {children}
        </div>
      </div>
    </main>
  );
  // Signing in only happens inside the apps. Setting a new password stays
  // open on the website: the reset email opens in the browser.
  return pathname?.startsWith("/reset-password") ? page : <AppOnly>{page}</AppOnly>;
}
