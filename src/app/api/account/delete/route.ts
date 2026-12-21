import { NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { getSessionUser } from "@/lib/firebase/session";
import { revokeAppleSignIn } from "@/services/auth/apple-revoke";
import { deleteSubscription } from "@/services/billing/subscriptions";

export const runtime = "nodejs";

/**
 * POST /api/account/delete — permanently deletes the signed-in person's
 * account: profile, every practice, Premium and purchase records and
 * waitlist entry in Firestore, then the account itself in Firebase
 * Authentication. Required by the App Store for any app that lets people
 * create an account.
 *
 * The account goes last: if anything before it fails, the person can still
 * sign in and try again.
 *
 * An account made with Apple can send { appleAuthorizationCode } (from the
 * iPhone app's Apple sheet): Apple's access is revoked first, as Apple
 * asks. Best effort: the account is deleted either way.
 */
export async function POST(request: Request) {
  const auth = getAdminAuth();
  const db = getAdminDb();
  if (!auth || !db) {
    return NextResponse.json({ error: "FIREBASE_SERVICE_ACCOUNT_JSON is not configured" }, { status: 503 });
  }
  const user = await getSessionUser(request, { checkRevoked: true });
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { appleAuthorizationCode?: unknown } | null;
  const appleCode = typeof body?.appleAuthorizationCode === "string" ? body.appleAuthorizationCode : null;
  if (appleCode && user.usesApple) await revokeAppleSignIn(appleCode);

  try {
    // The profile and, under it, every practice.
    await db.recursiveDelete(db.collection("profiles").doc(user.id));
    await deleteSubscription(user.id);
    const waitlist = db.collection("waitlist");
    const entries = await Promise.all([
      waitlist.where("userId", "==", user.id).get(),
      ...(user.email ? [waitlist.where("email", "==", user.email.toLowerCase()).get()] : []),
    ]);
    await Promise.all(entries.flatMap((found) => found.docs).map((doc) => doc.ref.delete()));
    await auth.deleteUser(user.id);
  } catch (error) {
    console.error("[account/delete] failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not delete the account." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
