import { NextResponse } from "next/server";
import { createCheckout } from "@lemonsqueezy/lemonsqueezy.js";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { ensureLemonSqueezyConfigured } from "@/lib/lemonsqueezy/client";
import {
  isLemonSqueezyConfigured,
  LEMONSQUEEZY_STORE_ID,
  LEMONSQUEEZY_VARIANT_IDS,
} from "@/lib/lemonsqueezy/config";
import { isPlanId, PLAN_IDS, type PlanId } from "@/lib/plans";
import { getWebPrices } from "@/lib/lemonsqueezy/prices";

export const runtime = "nodejs";

/**
 * GET /api/lemonsqueezy/checkout
 * Which Premium plans can be bought online right now, and at what price:
 * the ones with a Lemon Squeezy variant, priced as in Lemon Squeezy (never
 * in the code). The website only offers plans with a price. While billing
 * isn't set up at all, every plan is listed without prices.
 */
export async function GET() {
  if (!isLemonSqueezyConfigured) return NextResponse.json({ plans: [...PLAN_IDS] });
  const web = await getWebPrices();
  const plans = PLAN_IDS.filter((plan) => LEMONSQUEEZY_VARIANT_IDS[plan] && web?.prices[plan]);
  return NextResponse.json(
    { plans, currency: web?.currency, prices: web?.prices ?? {} },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
  );
}

/**
 * POST /api/lemonsqueezy/checkout
 * Body: { plan?: "weekly" | "monthly" | "yearly" } (monthly by default).
 * Creates a Lemon Squeezy Checkout for the signed-in user to subscribe to
 * Premium on that plan, and returns its URL for the browser to redirect to. Requires auth —
 * practicing never requires an account, but paying for Pro does, since the
 * subscription has to be tied to a profile.
 */
export async function POST(request: Request) {
  if (!ensureLemonSqueezyConfigured()) {
    return NextResponse.json(
      { error: "Billing is not configured yet." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as { plan?: unknown } | null;
  const plan: PlanId = isPlanId(body?.plan) ? body.plan : "monthly";
  const variantId = LEMONSQUEEZY_VARIANT_IDS[plan];
  // A plan whose variant hasn't been created yet reads as "not configured".
  if (!variantId) {
    return NextResponse.json(
      { error: "This plan is not available yet." },
      { status: 503 },
    );
  }

  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = (await supabase?.auth.getUser()) ?? { data: { user: null } };

  if (!supabase || !user) {
    return NextResponse.json(
      { error: "You need an account to upgrade to Premium." },
      { status: 401 },
    );
  }

  try {
    const origin = new URL(request.url).origin;

    const { data, error } = await createCheckout(
      LEMONSQUEEZY_STORE_ID,
      variantId,
      {
        checkoutData: {
          email: user.email ?? undefined,
          // Read back in the webhook to tie the resulting subscription to
          // this Supabase user — the Lemon Squeezy equivalent of Stripe's
          // client_reference_id.
          custom: { supabase_user_id: user.id },
        },
        productOptions: {
          redirectUrl: `${origin}/profile?checkout=success`,
        },
      },
    );

    if (error || !data?.data.attributes.url) {
      return NextResponse.json(
        { error: error?.message ?? "Could not start checkout. Please try again." },
        { status: 502 },
      );
    }

    return NextResponse.json({ url: data.data.attributes.url });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Could not start checkout. Please try again.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
