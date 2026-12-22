"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { SocialButtons } from "@/components/auth/social-buttons";
import { useDict } from "@/lib/i18n";
import { useUser } from "@/hooks/use-user";

/** Where the app goes once the account is done (or skipped): home, with
 *  the short tutorial that leads into the first practice. */
const AFTER = "/home?tutorial=1";

/**
 * Right after paying (new people pay before having an account): create the
 * account with Apple or Google, so Premium and progress follow them to any
 * phone. E-mail stays possible but discreet. The purchase already belongs
 * to their Apple ID / Google account, so it works even if they skip this.
 */
export default function AccountAfterPurchasePage() {
  const d = useDict();
  const router = useRouter();
  const { user, loading } = useUser();

  useEffect(() => {
    if (!loading && user) router.replace(AFTER);
  }, [loading, user, router]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-[calc(env(safe-area-inset-top)+0.75rem)]">
      <div className="flex flex-1 flex-col justify-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <ShieldCheck className="h-8 w-8" />
        </span>
        <h1 className="mt-6 text-[30px] font-bold leading-tight tracking-tight">{d.auth.afterPurchaseTitle}</h1>
        <p className="mt-2 text-[16px] leading-snug text-muted">{d.auth.afterPurchaseSubtitle}</p>
      </div>
      {/* Leaving is up to the effect above, so it only happens once. */}
      <SocialButtons
        large
        next={AFTER}
        onSignedIn={() => {}}
        note={
          <p className="mx-auto mt-4 max-w-xs text-center text-[12.5px] leading-snug text-muted">
            {d.auth.afterPurchaseLegal.split(/(\{\w+\})/).map((part) =>
              part === "{terms}" ? (
                <Link key={part} href="/terms" className="underline underline-offset-4">
                  {d.auth.legalTerms}
                </Link>
              ) : part === "{privacy}" ? (
                <Link key={part} href="/privacy" className="underline underline-offset-4">
                  {d.auth.legalPrivacy}
                </Link>
              ) : (
                part
              ),
            )}
          </p>
        }
      />
      <Link
        href={`/signup?next=${encodeURIComponent(AFTER)}`}
        className="mt-5 block text-center text-[15px] font-medium text-muted"
      >
        {d.auth.continueWithEmail}
      </Link>
      <Link href={AFTER} className="mt-4 block text-center text-[14px] text-muted">
        {d.onboarding.notNow}
      </Link>
    </main>
  );
}
