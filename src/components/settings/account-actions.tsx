"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ROW, Section } from "@/components/settings/ui";
import { useUser } from "@/hooks/use-user";
import { authHeaders } from "@/lib/firebase/client";
import { useDict } from "@/lib/i18n";
import { isNativeApp } from "@/lib/native";
import { appleCodeForAccountDeletion } from "@/lib/social-auth";
import { signOut } from "@/services/auth.service";
import { deleteTakesOf } from "@/lib/take-audio";
import { cn } from "@/utils/cn";

/** Deleting the account and, in Settings, signing out. In the apps it is
 *  also on the Privacy page, where people without Premium find it. Nothing
 *  without an account. */
export function AccountActions({ withSignOut = false }: { withSignOut?: boolean }) {
  const d = useDict();
  const router = useRouter();
  const { user } = useUser();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSignOut() {
    setBusy(true);
    await signOut();
    router.push(isNativeApp() ? "/home" : "/");
  }

  async function handleDelete() {
    setBusy(true);
    setFailed(false);
    // Made with Apple: Apple asks to confirm, so its access can be revoked.
    const appleAuthorizationCode = await appleCodeForAccountDeletion(user?.providers);
    const response = await fetch("/api/account/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify(appleAuthorizationCode ? { appleAuthorizationCode } : {}),
    }).catch(() => null);
    if (!response?.ok) {
      setFailed(true);
      setBusy(false);
      return;
    }
    if (user) void deleteTakesOf(user.id);
    await signOut().catch(() => {});
    router.push(isNativeApp() ? "/home" : "/");
  }

  if (!user) return null;

  return (
    <>
      {(withSignOut || !confirming) && (
        <Section>
          {withSignOut && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSignOut}
              className={cn(ROW, "cursor-pointer justify-center font-semibold text-danger disabled:opacity-60")}
            >
              {d.common.logOut}
            </button>
          )}
          {!confirming && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirming(true)}
              className={cn(ROW, "cursor-pointer justify-center font-medium text-danger disabled:opacity-60")}
            >
              {d.profile.deleteAccount}
            </button>
          )}
        </Section>
      )}

      {confirming && (
        <div className="rounded-3xl border border-danger/30 bg-danger/10 p-4">
          <p className="text-sm text-danger">{d.profile.deleteAccountWarning}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleDelete}
              className="h-11 cursor-pointer rounded-2xl bg-danger px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              {d.profile.deleteAccountConfirm}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirming(false)}
              className="h-11 cursor-pointer rounded-2xl bg-surface px-4 text-sm font-semibold"
            >
              {d.common.cancel}
            </button>
          </div>
          {failed && <p className="mt-3 text-sm text-danger">{d.profile.deleteAccountError}</p>}
        </div>
      )}
    </>
  );
}
