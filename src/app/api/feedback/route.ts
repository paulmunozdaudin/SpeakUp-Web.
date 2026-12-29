import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { clientAddress, overLimit, tooManyRequests } from "@/services/rate-limit";
import { CHALLENGE_TYPES, PRACTICE_MODES } from "@/types";

export const runtime = "nodejs";

const DAY = 86_400_000;
const MAX_TEXT = 1000;

/**
 * POST /api/feedback  { id, type, vote, text?, mode?, challengeType?, locale, createdAt }
 * The thumb after a practice or the stars for the app. Anonymous: no name,
 * e-mail or account id is asked for or saved. The same id again completes
 * what was saved (the text comes after the vote). The list is only readable
 * in the Firebase console.
 */
export async function POST(request: Request) {
  const db = getAdminDb();
  if (!db) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const { id, type, vote, locale } = body ?? {};
  const validVote =
    type === "practice"
      ? vote === "up" || vote === "down"
      : type === "app" && Number.isInteger(vote) && (vote as number) >= 1 && (vote as number) <= 5;
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id) || !validVote || !["es", "en", "fr"].includes(locale as string)) {
    return NextResponse.json({ error: "Invalid feedback" }, { status: 400 });
  }

  if (await overLimit("feedback", clientAddress(request), 30, 3600)) return tooManyRequests();

  const text = typeof body?.text === "string" ? body.text.trim().slice(0, MAX_TEXT) : "";
  const mode = PRACTICE_MODES.find((known) => known === body?.mode);
  // Which challenge it was: only on the thumb after one.
  const challengeType =
    type === "practice" && mode === "challenge" ? CHALLENGE_TYPES.find((known) => known === body?.challengeType) : undefined;
  // When it was given, which may be long before it arrives (offline).
  const given = typeof body?.createdAt === "string" ? Date.parse(body.createdAt) : NaN;
  const now = Date.now();
  const createdAt = given > now - 90 * DAY && given < now + DAY ? given : now;

  try {
    await db
      .collection("feedback")
      .doc(id)
      .set(
        {
          type,
          vote,
          locale,
          createdAt: Timestamp.fromMillis(createdAt),
          ...(mode && { mode }),
          ...(challengeType && { challengeType }),
          ...(text && { text }),
        },
        { merge: true },
      );
  } catch (error) {
    console.error("[feedback]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Could not save" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
