import { createHash } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";

/**
 * How many times one connection may call an open route in a period.
 * Counted in Firestore (rateLimits/{hash}), because each Vercel function
 * may run on a different machine; and in memory first, so a flood that
 * reaches one machine doesn't use up the database's daily quota. The
 * address itself is never saved, only a hash of it. Server only.
 */

const blockedHere = new Map<string, number>();

export function clientAddress(request: Request): string {
  // Vercel sets these itself: a visitor can't choose them.
  return request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

/** Whether this call goes over the limit. If the count can't be read, the
 *  call goes on: a paying person must not be stopped by it. */
export async function overLimit(route: string, who: string, max: number, seconds: number): Promise<boolean> {
  const db = getAdminDb();
  if (!db) return false;
  const now = Date.now();
  const id = createHash("sha256").update(`${route}:${who}`).digest("hex");
  if ((blockedHere.get(id) ?? 0) > now) return true;

  const counters = db.collection("rateLimits");
  try {
    const { until, isNew } = await db.runTransaction(async (tx) => {
      const data = (await tx.get(counters.doc(id))).data();
      const resetAt = data?.resetAt instanceof Timestamp ? data.resetAt.toMillis() : 0;
      if (resetAt <= now) {
        tx.set(counters.doc(id), { count: 1, resetAt: Timestamp.fromMillis(now + seconds * 1000) });
        return { until: 0, isNew: true };
      }
      if (data?.count >= max) return { until: resetAt, isNew: false };
      tx.update(counters.doc(id), { count: data?.count + 1 });
      return { until: 0, isNew: false };
    });
    if (until > 0) {
      if (blockedHere.size > 5000) blockedHere.clear();
      blockedHere.set(id, until);
      return true;
    }
    // Now and then, finished counters are cleared away.
    if (isNew && Math.random() < 0.05) {
      const old = await counters.where("resetAt", "<", Timestamp.fromMillis(now)).limit(100).get();
      const batch = db.batch();
      old.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    }
    return false;
  } catch (error) {
    console.error("[rate-limit]", error instanceof Error ? error.message : error);
    return false;
  }
}

export function tooManyRequests(): Response {
  return Response.json({ error: "Too many requests. Try again later." }, { status: 429 });
}
