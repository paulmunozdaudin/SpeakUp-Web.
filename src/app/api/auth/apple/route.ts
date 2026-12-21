import { NATIVE_AUTH_CALLBACK } from "@/lib/native-callback";

export const runtime = "nodejs";

/**
 * POST /api/auth/apple — where Apple's web page sends the answer when
 * someone signs in with Apple from the Android app (Apple has no Android
 * sheet; see lib/social-auth). It only hands the answer back to the app,
 * at a fixed address. The app then signs in with it: the token is useless
 * to anyone else, because it is tied to a secret only that phone has.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const text = (key: string) => {
    const value = form?.get(key);
    return typeof value === "string" ? value : "";
  };
  const back = new URLSearchParams();
  const token = text("id_token");
  if (token) back.set("id_token", token);
  else back.set("error", text("error") || "no_token");
  // Apple sends the name only the first time, and never inside the token.
  try {
    const name = (JSON.parse(text("user")) as { name?: { firstName?: string; lastName?: string } }).name;
    const full = [name?.firstName, name?.lastName].filter(Boolean).join(" ").slice(0, 200);
    if (full) back.set("name", full);
  } catch {
    // Not the first time: no name.
  }
  return new Response(null, {
    status: 303,
    headers: { Location: `${NATIVE_AUTH_CALLBACK}?${back}`, "Cache-Control": "no-store" },
  });
}
