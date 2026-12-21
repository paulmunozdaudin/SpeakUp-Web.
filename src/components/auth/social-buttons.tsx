"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useDict } from "@/lib/i18n";
import { cn } from "@/utils/cn";
import { availableProviders, signInWithProvider, type SocialProvider } from "@/lib/social-auth";

/** Google's official 4-color "G" mark (Google's brand guidelines for
 *  sign-in buttons). */
function GoogleIcon() {
  return (
    <svg className="h-4.5 w-4.5" viewBox="0 0 48 48" aria-hidden>
      <path
        fill="#4285F4"
        d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z"
      />
      <path
        fill="#34A853"
        d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z"
      />
      <path
        fill="#FBBC05"
        d="M11.69 28.18A13.98 13.98 0 0 1 10.9 24c0-1.45.25-2.86.69-4.18v-5.7H4.34A21.99 21.99 0 0 0 2 24c0 3.55.85 6.91 2.34 9.88z"
      />
      <path
        fill="#EA4335"
        d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z"
      />
    </svg>
  );
}

/** Apple's logo, as Apple's guidelines draw it on "Sign in with Apple". */
function AppleIcon() {
  return (
    <svg className="h-[18px] w-[18px]" viewBox="0 0 17 20" fill="currentColor" aria-hidden>
      <path d="M14.07 10.62c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.72-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.84.86-3.6 2.18-1.54 2.67-.39 6.61 1.1 8.77.73 1.06 1.6 2.24 2.74 2.2 1.1-.04 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.41 1.2-2.47-.03-.01-2.3-.88-2.32-3.5zM11.9 4.15c.6-.74 1.01-1.75.9-2.77-.87.04-1.94.59-2.56 1.32-.56.64-1.05 1.68-.92 2.68.97.07 1.97-.5 2.58-1.23z" />
    </svg>
  );
}

interface SocialButtonsProps {
  /** Where to go once signed in. Defaults to the home screen. */
  next?: string | null;
  /** Called instead of navigating when sign-in finished on this page (the
   *  native sheets). Browser sign-ins come back through /auth/callback. */
  onSignedIn?: () => void;
  /** Taller buttons, for the app's first screen. */
  large?: boolean;
  /** "or" line under the buttons, before an e-mail form. */
  divider?: boolean;
  /** Small print under the buttons (e.g. the terms on sign-up). */
  note?: React.ReactNode;
  className?: string;
}

/**
 * "Continue with Apple" and "Continue with Google", in that order, showing
 * only the ones this place can offer (see lib/social-auth.ts). Renders
 * nothing when none can be shown, e.g. on iPhone until Apple is set up.
 */
export function SocialButtons({ next, onSignedIn, large, divider, note, className }: SocialButtonsProps) {
  const d = useDict();
  const router = useRouter();
  const [providers, setProviders] = useState<SocialProvider[]>([]);
  const [busy, setBusy] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Which platform this is is only known in the browser.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProviders(availableProviders());
  }, []);

  if (providers.length === 0) return null;

  async function handleClick(provider: SocialProvider) {
    setError(null);
    setBusy(provider);
    const result = await signInWithProvider(provider, next);
    if (result.status === "signedIn") {
      if (onSignedIn) onSignedIn();
      else {
        router.push(next ?? "/home");
        router.refresh();
      }
      return;
    }
    if (result.status === "error") setError(d.auth.genericError);
    // On the web the browser is already leaving for Apple/Google. In the
    // app a sheet is open over this page: if it is closed without signing
    // in, the buttons must work again.
    setBusy(null);
  }

  const base = cn(
    "inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-full font-medium transition-opacity disabled:cursor-default disabled:opacity-60",
    large ? "h-14 rounded-2xl text-[16px]" : "h-10 text-sm",
  );

  return (
    <div className={className}>
      <div className={large ? "space-y-3" : "space-y-2.5"}>
        {providers.map((provider) =>
          provider === "apple" ? (
            <button
              key="apple"
              type="button"
              onClick={() => void handleClick("apple")}
              disabled={busy !== null}
              // Apple's guidelines: black on light backgrounds, white on dark.
              className={cn(base, "bg-black text-white dark:bg-white dark:text-black")}
            >
              <AppleIcon />
              {d.auth.continueWithApple}
            </button>
          ) : (
            <button
              key="google"
              type="button"
              onClick={() => void handleClick("google")}
              disabled={busy !== null}
              className={cn(base, "border border-border bg-surface hover:bg-surface-muted")}
            >
              <GoogleIcon />
              {d.auth.continueWithGoogle}
            </button>
          ),
        )}
      </div>
      {error && <p className="mt-2 text-center text-xs text-danger">{error}</p>}
      {note}
      {divider && (
        <div className="mt-6 flex items-center gap-3 text-xs text-muted">
          <span className="h-px flex-1 bg-border" />
          {d.auth.orDivider}
          <span className="h-px flex-1 bg-border" />
        </div>
      )}
    </div>
  );
}
