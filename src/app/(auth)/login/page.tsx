"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GoogleButton } from "@/components/auth/google-button";
import { SocialButtons } from "@/components/auth/social-buttons";
import { signIn } from "@/services/auth.service";
import { useDict } from "@/lib/i18n";
import { checkForm } from "@/lib/form-check";
import { safeNext } from "@/lib/social-auth";

function LoginForm() {
  const d = useDict();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Back from the link in an e-mail (/auth/action, /reset-password).
  const done = searchParams.get("done");
  const notice = done === "email" ? d.auth.emailConfirmed : done === "password" ? d.auth.passwordChanged : null;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const invalid = checkForm(event.currentTarget, d);
    if (invalid) return setError(invalid);
    setLoading(true);

    const form = new FormData(event.currentTarget);
    const result = await signIn(
      form.get("email") as string,
      form.get("password") as string,
    );

    if (!result.ok) {
      setError(result.error ?? d.auth.genericError);
      setLoading(false);
      return;
    }
    router.push(safeNext(searchParams.get("next")) ?? "/home");
    router.refresh();
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        {d.auth.loginTitle}
      </h1>
      <p className="mt-1.5 text-sm text-muted">{d.auth.loginSubtitle}</p>
      {notice && (
        <p className="mt-4 rounded-xl bg-accent-soft px-3.5 py-2.5 text-sm" role="status">
          {notice}
        </p>
      )}

      <div className="web-only mt-8">
        <GoogleButton />
      </div>
      <div className="web-only my-6 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-border" />
        {d.auth.orDivider}
        <span className="h-px flex-1 bg-border" />
      </div>
      {/* In the iPhone and Android apps: Apple / Google with the phone's own
          sheets. Renders nothing on the website, which keeps the button above. */}
      <SocialButtons next={safeNext(searchParams.get("next"))} divider className="mb-6 mt-8" />

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <Input
          label={d.auth.email}
          name="email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          required
        />
        <div className="space-y-1.5">
          <Input
            label={d.auth.password}
            name="password"
            type="password"
            placeholder="••••••••"
            autoComplete="current-password"
            required
          />
          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-xs text-accent hover:underline"
            >
              {d.auth.forgotPassword}
            </Link>
          </div>
        </div>
        {error && (
          <p className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" loading={loading} className="w-full">
          {d.common.logIn}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {d.auth.noAccount}{" "}
        <Link href="/signup" className="font-medium text-accent hover:underline">
          {d.common.signUp}
        </Link>
      </p>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
