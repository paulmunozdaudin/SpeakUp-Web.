import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { getSessionUser } from "@/lib/firebase/session";

export const runtime = "nodejs";

/**
 * POST /api/referral/attach  { code }
 * Called by the signed-in person's own browser, at sign-up and right after
 * login, to attach whatever referral code it remembers (src/lib/referral.ts)
 * to their own profile. The same for every way of signing in. Only written
 * when the profile has none yet; firestore.rules keep people from writing
 * it themselves.
 */
export async function POST(request: Request) {
  const db = getAdminDb();
  if (!db) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  // At sign-up the e-mail isn't confirmed yet.
  const user = await getSessionUser(request, { allowUnconfirmed: true, checkRevoked: true });
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code.trim().slice(0, 100) : "";
  if (!code) return NextResponse.json({ error: "Missing code" }, { status: 400 });

  const profile = db.collection("profiles").doc(user.id);
  await db.runTransaction(async (tx) => {
    if ((await tx.get(profile)).data()?.referredBy) return;
    tx.set(profile, { referredBy: code }, { merge: true });
  });
  return NextResponse.json({ ok: true });
}
