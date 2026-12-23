import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { clientAddress, overLimit, tooManyRequests } from "@/services/rate-limit";
import { getSessionUser } from "@/lib/firebase/session";

export const runtime = "nodejs";

/**
 * POST /api/waitlist  { email }
 * Joins the Pro waitlist; no account needed. One entry per e-mail: someone
 * already on the list just gets a yes. The list is only readable in the
 * Firebase console.
 */
export async function POST(request: Request) {
  const db = getAdminDb();
  if (!db) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  if (await overLimit("waitlist", clientAddress(request), 20, 3600)) return tooManyRequests();

  const user = await getSessionUser(request, { checkRevoked: true });
  try {
    const entry = db.collection("waitlist").doc(createHash("sha256").update(email).digest("hex"));
    await db.runTransaction(async (tx) => {
      if ((await tx.get(entry)).exists) return;
      tx.set(entry, { email, userId: user?.id ?? null, createdAt: Timestamp.now() });
    });
  } catch (error) {
    console.error("[waitlist]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
