import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { getSessionUser } from "@/lib/firebase/session";
import { isAdminEmail } from "@/lib/admin";
import { getSubscription, givesPremium } from "@/services/billing/subscriptions";

export const runtime = "nodejs";

/**
 * GET /api/admin/referrals?code=xxx
 * Founder-only: lists everyone who signed up through a given referral code
 * (eloq-oral.com/?ref=code), for crediting creator affiliate commissions.
 */
export async function GET(request: Request) {
  const auth = getAdminAuth();
  const db = getAdminDb();
  if (!auth || !db) {
    return NextResponse.json({ error: "FIREBASE_SERVICE_ACCOUNT_JSON is not configured" }, { status: 503 });
  }
  const user = await getSessionUser(request);
  if (!isAdminEmail(user?.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const code = new URL(request.url).searchParams.get("code")?.trim();
  if (!code) return NextResponse.json({ error: "Missing code" }, { status: 400 });

  const profiles = await db.collection("profiles").where("referredBy", "==", code).get();
  const referrals = await Promise.all(
    profiles.docs.map(async (doc) => {
      const [account, subscription] = await Promise.all([
        auth.getUser(doc.id).catch(() => null),
        getSubscription(doc.id),
      ]);
      const createdAt = doc.data().createdAt;
      return {
        email: account?.email || "(unknown)",
        createdAt: createdAt instanceof Timestamp ? createdAt.toDate().toISOString() : "",
        subscriptionStatus: givesPremium(subscription) ? "pro" : "free",
      };
    }),
  );
  referrals.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return NextResponse.json({ referrals });
}
