import { getAdminAuth } from "./admin";

export interface SessionUser {
  id: string;
  email: string | null;
  usesApple: boolean;
}

/**
 * Who is making this request, from the Firebase session the browser sends
 * (header "Authorization: Bearer …", see authHeaders in ./client), checked
 * with firebase-admin. Null for guests and for anything that doesn't check
 * out. Server only.
 *
 * An e-mail account whose address isn't confirmed counts as nobody: the
 * founders and the store reviewers are recognised by their e-mail
 * (lib/admin), so an unconfirmed one must never be trusted.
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
    const confirmed = claims.email_verified === true || claims.firebase.sign_in_provider !== "password";
    if (!confirmed && !allowUnconfirmed) return null;
    return {
      id: claims.uid,
      email: claims.email ?? null,
      usesApple: Boolean(claims.firebase.identities?.["apple.com"]),
    };
  } catch {
    return null;
  }
}
