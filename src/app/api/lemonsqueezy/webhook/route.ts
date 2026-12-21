import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  isLemonSqueezyConfigured,
  LEMONSQUEEZY_WEBHOOK_SECRET,
} from "@/lib/lemonsqueezy/config";
import { getAdminAuth } from "@/lib/firebase/admin";
import { isPlanId } from "@/lib/plans";
import { purchaseOwner, savePurchase } from "@/services/billing/subscriptions";

export const runtime = "nodejs";

/** Subscription statuses that count as an active Pro plan. */
const ACTIVE_STATUSES = new Set(["active", "on_trial"]);

/**
 * Real subscription lifecycle events — deliberately NOT a prefix match on
 * "subscription_", because Lemon Squeezy also fires subscription_payment_*
 * events (success/failed/recovered/refunded) whose `data` is a Subscription
 * Invoice, not a Subscription: a different shape (no renews_at/ends_at,
 * status is "paid"/"pending"/"void"/"refunded") that would otherwise get
 * misread as an inactive subscription and wrongly downgrade the user.
 */
const SUBSCRIPTION_EVENT_NAMES = new Set([
  "subscription_created",
  "subscription_updated",
  "subscription_cancelled",
  "subscription_resumed",
  "subscription_expired",
  "subscription_paused",
  "subscription_unpaused",
]);

interface SubscriptionEventPayload {
  meta: {
    event_name: string;
    custom_data?: Record<string, unknown>;
  };
  data: {
    id: string;
    attributes: {
      customer_id: number;
      status: string;
      renews_at: string | null;
      ends_at: string | null;
    };
  };
}

function verifySignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const digest = createHmac("sha256", LEMONSQUEEZY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");
  const digestBuffer = Buffer.from(digest, "hex");
  const signatureBuffer = Buffer.from(signature, "hex");
  return (
    digestBuffer.length === signatureBuffer.length &&
    timingSafeEqual(digestBuffer, signatureBuffer)
  );
}

async function syncSubscription(
  subscription: SubscriptionEventPayload["data"],
  customData: Record<string, unknown> | undefined,
) {
  const { attributes } = subscription;

  // "cancelled" means the user already paid for the current period and is
  // on a grace period until ends_at — they stay Pro until it actually
  // lapses. Access only drops once Lemon Squeezy sends subscription_expired
  // (or ends_at has already passed, e.g. after a missed event).
  const onCancelledGracePeriod =
    attributes.status === "cancelled" &&
    !!attributes.ends_at &&
    new Date(attributes.ends_at).getTime() > Date.now();

  const isActive = ACTIVE_STATUSES.has(attributes.status) || onCancelledGracePeriod;

  // The checkout carries the account's id; an event without it is matched
  // by the subscription saved the first time.
  const fromCheckout = customData?.user_id;
  const userId = typeof fromCheckout === "string" ? fromCheckout : await purchaseOwner("web", subscription.id);
  if (!userId || !(await accountExists(userId))) return;

  await savePurchase(userId, {
    pro: isActive,
    expiresAt: attributes.renews_at ?? attributes.ends_at,
    store: "web",
    plan: isPlanId(customData?.plan) ? customData.plan : null,
    purchaseId: subscription.id,
  });
}

/** An event can arrive after the account was deleted: nothing is written
 *  for it then. */
async function accountExists(userId: string): Promise<boolean> {
  const auth = getAdminAuth();
  if (!auth) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not configured");
  try {
    await auth.getUser(userId);
    return true;
  } catch (error) {
    if ((error as { code?: string }).code === "auth/user-not-found") return false;
    throw error;
  }
}

/**
 * POST /api/lemonsqueezy/webhook
 * Lemon Squeezy calls this whenever a subscription is created or its status
 * changes. The client never writes its own subscription. If saving fails it
 * answers 500, so Lemon Squeezy sends the event again.
 */
export async function POST(request: Request) {
  if (!isLemonSqueezyConfigured) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-signature");

  if (!verifySignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const payload = JSON.parse(rawBody) as SubscriptionEventPayload;
  const { event_name, custom_data } = payload.meta;

  if (SUBSCRIPTION_EVENT_NAMES.has(event_name)) {
    try {
      await syncSubscription(payload.data, custom_data);
    } catch (error) {
      console.error("[lemonsqueezy/webhook]", error instanceof Error ? error.message : error);
      return NextResponse.json({ error: "Could not save" }, { status: 500 });
    }
  }

  return NextResponse.json({ received: true });
}
