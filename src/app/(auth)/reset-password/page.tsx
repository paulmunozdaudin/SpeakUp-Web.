"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resetPassword } from "@/services/auth.service";
import { useDict } from "@/lib/i18n";
import { isInformativeWeb } from "@/lib/web-mode";
import { checkForm } from "@/lib/form-check";

/**
 * Where the password-recovery e-mail lands (through /auth/action). The
 * link carries a one-time code that Firebase trades for the new password.
 */
function ResetPasswordForm() {
  const d = useDict();
  const router = useRouter();
  const code = useSearchParams().get("oobCode");
  const [loading, setLoading] = useState(false);
  const [backToApp, setBackToApp] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const invalid = checkForm(event.currentTarget, d);
    if (invalid) return setError(invalid);

    const form = new FormData(event.currentTarget);
    const password = form.get("password") as string;
    const confirm = form.get("confirm") as string;

    if (password !== confirm) {
      setError(d.auth.passwordsDontMatch);
      return;
    }

    setLoading(true);
    const result = await resetPassword(code!, password);

    if (!result.ok) {
      setError(result.error ?? d.auth.genericError);
      setLoading(false);
      return;
    }
    // On the public website there is nowhere to sign in: that's in the app.
    if (isInformativeWeb()) setBackToApp(true);
    else router.push("/login?done=password");
  }

  if (backToApp) {
    return (
      <p className="text-center" role="status">
        {d.auth.doneBackToApp}
      </p>
    );
  }

  if (!code) {
    return (
      <div className="text-center">
        <p className="text-sm text-muted">{d.auth.errors.linkExpired}</p>
        {!isInformativeWeb() && (
          <Link href="/forgot-password" className="mt-6 inline-block">
            <Button variant="secondary">{d.auth.sendResetLink}</Button>
          </Link>
        )}
      </div>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        {d.auth.resetTitle}
      </h1>
      <p className="mt-1.5 text-sm text-muted">{d.auth.resetSubtitle}</p>
      <form noValidate onSubmit={handleSubmit} className="mt-8 space-y-4">
        <Input
          label={d.auth.newPassword}
          name="password"
          type="password"
          placeholder={d.auth.passwordPlaceholder}
          autoComplete="new-password"
          minLength={8}
          required
        />
        <Input
          label={d.auth.confirmPassword}
          name="confirm"
          type="password"
          placeholder={d.auth.confirmPasswordPlaceholder}
          autoComplete="new-password"
          minLength={8}
          required
        />
        {error && (
          <p className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" loading={loading} className="w-full">
          {d.auth.updatePassword}
        </Button>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
