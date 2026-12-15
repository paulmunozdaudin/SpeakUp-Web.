import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { applyAccountSubscription, fetchAccountSubscription } from "@/services/billing/revenuecat";

/**
 * POST /api/revenuecat/sync — the app calls this right after a purchase or
 * a restore (and when someone signs in on the iPhone), so the account shows
 * Premium on the website and other devices at once instead of waiting for
 * the webhook. Only for the signed-in person's own account.
 */
export async function POST() {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const state = await fetchAccountSubscription(user.id);
  if (!state) return NextResponse.json({ synced: false }, { status: 202 });
  const ok = await applyAccountSubscription(user.id, state);
  return NextResponse.json({ synced: ok, active: state.active }, { status: ok ? 200 : 500 });
}
