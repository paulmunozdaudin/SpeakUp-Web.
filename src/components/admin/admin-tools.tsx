"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminProToggle } from "@/components/admin/admin-pro-toggle";
import { ReferralsLookup } from "@/components/admin/referrals-lookup";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { useUser } from "@/hooks/use-user";
import { isAdminEmail } from "@/lib/admin";
import { authHeaders } from "@/lib/firebase/client";

export function AdminTools() {
  const router = useRouter();
  const { user, loading } = useUser();
  const allowed = isAdminEmail(user?.email);

  useEffect(() => {
    if (!loading && !allowed) router.replace("/");
  }, [loading, allowed, router]);

  if (!allowed) return null;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
      <div className="flex flex-wrap gap-6">
        <AdminProToggle />
        <ReferralsLookup />
        <TranscriptionTest />
      </div>
    </div>
  );
}

/** Asks our server to try every transcription model (api/transcribe/selftest). */
function TranscriptionTest() {
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setReport(null);
    try {
      const response = await fetch("/api/transcribe/selftest", { headers: await authHeaders() });
      setReport(JSON.stringify(await response.json(), null, 2));
    } catch {
      setReport("Network error — try again.");
    }
    setBusy(false);
  }

  return (
    <Card className="max-w-md space-y-4">
      <CardTitle>Test the transcription</CardTitle>
      <Button variant="secondary" loading={busy} onClick={run}>
        Run
      </Button>
      {report && <pre className="overflow-x-auto text-xs text-muted">{report}</pre>}
    </Card>
  );
}
