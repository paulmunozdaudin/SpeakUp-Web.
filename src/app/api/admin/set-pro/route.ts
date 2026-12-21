import { NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebase/admin";
import { getSessionUser } from "@/lib/firebase/session";
import { isAdminEmail } from "@/lib/admin";
import { NO_SUBSCRIPTION, setSubscription } from "@/services/billing/subscriptions";

export const runtime = "nodejs";

/**
 * POST /api/admin/set-pro  { email, pro }
 * Founder-only manual override: gives or removes Premium without a store,
 * for payments collected by hand (Bizum, PayPal, etc.).
 */
export async function POST(request: Request) {
  const auth = getAdminAuth();
  if (!auth) {
    return NextResponse.json({ error: "FIREBASE_SERVICE_ACCOUNT_JSON is not configured" }, { status: 503 });
  }
  const user = await getSessionUser(request);
  if (!isAdminEmail(user?.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as { email?: unknown; pro?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email) return NextResponse.json({ error: "Missing email" }, { status: 400 });

  const target = await auth.getUserByEmail(email).catch(() => null);
  if (!target) {
    return NextResponse.json({ error: "No account found with that email" }, { status: 404 });
  }

  const pro = body?.pro === true;
  try {
    await setSubscription(target.uid, pro ? { ...NO_SUBSCRIPTION, pro: true, store: "manual" } : NO_SUBSCRIPTION);
  } catch (error) {
    console.error("[admin/set-pro]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    userId: target.uid,
    email: target.email,
    subscriptionStatus: pro ? "pro" : "free",
  });
}
