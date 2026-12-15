import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  applyAccountSubscription,
  fetchAccountSubscription,
  isAccountId,
  type AccountSubscription,
} from "@/services/billing/revenuecat";

/**
 * POST /api/revenuecat/webhook — RevenueCat calls this on every change to
 * an in-app subscription: purchase, renewal, cancellation, expiration,
 * refund, billing problem, or a purchase moving to another account.
 *
 * It is authenticated by the Authorization header configured on the
 * webhook in the RevenueCat dashboard (REVENUECAT_WEBHOOK_AUTH). For each
 * Eloq account the event concerns, the current state is read back from
 * RevenueCat (the event alone can be out of order) and written to the
 * profile; without the secret key it falls back to the event's own dates.
 */

interface RevenueCatEvent {
  type?: string;
  app_user_id?: string;
  original_app_user_id?: string;
  aliases?: string[];
  transferred_from?: string[];
  transferred_to?: string[];
  expiration_at_ms?: number | null;
}

function authorized(header: string | null): boolean {
  const expected = process.env.REVENUECAT_WEBHOOK_AUTH;
  if (!expected || !header) return false;
  const a = Buffer.from(header.replace(/^Bearer\s+/i, ""));
  const b = Buffer.from(expected.replace(/^Bearer\s+/i, ""));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** What the event itself says about the account it names. */
function fromEvent(event: RevenueCatEvent): AccountSubscription | null {
  if (event.type === "TRANSFER" || event.type === "TEST") return null;
  const end = typeof event.expiration_at_ms === "number" ? event.expiration_at_ms : null;
  const active = event.type !== "EXPIRATION" && (end === null || end > Date.now());
  return { active, expiresAt: end === null ? null : new Date(end).toISOString(), everSubscribed: true };
}

export async function POST(request: Request) {
  if (!authorized(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { event?: RevenueCatEvent } | null;
  const event = body?.event;
  if (!event) return NextResponse.json({ error: "No event" }, { status: 400 });
  if (event.type === "TEST") return NextResponse.json({ ok: true });

  const accounts = [
    ...new Set(
      [
        event.app_user_id,
        event.original_app_user_id,
        ...(event.aliases ?? []),
        ...(event.transferred_from ?? []),
        ...(event.transferred_to ?? []),
      ].filter(isAccountId),
    ),
  ];

  let failed = false;
  for (const userId of accounts) {
    const state =
      (await fetchAccountSubscription(userId)) ?? (userId === event.app_user_id ? fromEvent(event) : null);
    if (state && !(await applyAccountSubscription(userId, state))) failed = true;
  }
  // A failed write answers 500 so RevenueCat retries the event later.
  return failed ? NextResponse.json({ error: "Update failed" }, { status: 500 }) : NextResponse.json({ ok: true });
}
