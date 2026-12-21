import { getAdminAuth } from "./admin";

export interface SessionUser {
  id: string;
  /** Only when it is verified. */
  email: string | null;
  usesApple: boolean;
}

const SOCIAL = new Set(["google.com", "apple.com"]);

/**
 * Who is making this request, from the Firebase session the browser sends
 * (header "Authorization: Bearer …", see authHeaders in ./client), checked
 * with firebase-admin. Null for guests and for anything that doesn't check
 * out. Server only.
 *
 * The founders and the store reviewers are recognised by their e-mail
 * (lib/admin), so `email` is only filled in when it is verified, whatever
 * the way of signing in. An e-mail account whose address isn't confirmed
 * counts as nobody. A Google or Apple account without a verified e-mail
 * (Apple lets people hide it) is still that person's account.
 */
export async function getSessionUser(
  request: Request,
  { allowUnconfirmed = false, checkRevoked = false } = {},
): Promise<SessionUser | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const auth = getAdminAuth();
  if (!token || !auth) return null;
  try {
    const claims = await auth.verifyIdToken(token, checkRevoked);
    const verified = claims.email_verified === true;
    const confirmed = verified || SOCIAL.has(claims.firebase.sign_in_provider);
    if (!confirmed && !allowUnconfirmed) return null;
    return {
      id: claims.uid,
      email: verified ? (claims.email ?? null) : null,
      usesApple: Boolean(claims.firebase.identities?.["apple.com"]),
    };
  } catch {
    return null;
  }
}
