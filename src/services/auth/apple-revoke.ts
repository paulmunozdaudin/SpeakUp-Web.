import { createPrivateKey, sign } from "node:crypto";

/**
 * Revokes Sign in with Apple for an account being deleted (Apple's rule for
 * apps that offer it). Server only. Needs, as Vercel environment variables
 * (never in the code): APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY
 * (the contents of the .p8 key with Sign in with Apple). The code comes
 * from the iPhone app's Apple sheet, so it was issued for the app's bundle
 * id (APPLE_APP_BUNDLE_ID, com.eloqoral.app by default).
 *
 * Best effort: returns whether Apple confirmed. The account is deleted
 * either way.
 */
export async function revokeAppleSignIn(authorizationCode: string): Promise<boolean> {
  const teamId = process.env.APPLE_TEAM_ID;
  const keyId = process.env.APPLE_KEY_ID;
  const privateKey = process.env.APPLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const clientId = process.env.APPLE_APP_BUNDLE_ID || "com.eloqoral.app";
  if (!teamId || !keyId || !privateKey) {
    console.warn("[apple-revoke] APPLE_TEAM_ID / APPLE_KEY_ID / APPLE_PRIVATE_KEY not set: not revoked");
    return false;
  }

  try {
    const clientSecret = appleClientSecret(teamId, keyId, privateKey, clientId);
    // The one-time code becomes a refresh token, which is what is revoked.
    const tokenResponse = await fetch("https://appleid.apple.com/auth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code: authorizationCode,
        grant_type: "authorization_code",
      }),
    });
    const tokens = (await tokenResponse.json().catch(() => null)) as { refresh_token?: string; access_token?: string } | null;
    const token = tokens?.refresh_token ?? tokens?.access_token;
    if (!tokenResponse.ok || !token) {
      console.error("[apple-revoke] code exchange failed:", tokenResponse.status);
      return false;
    }
    const revokeResponse = await fetch("https://appleid.apple.com/auth/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        token,
        token_type_hint: tokens?.refresh_token ? "refresh_token" : "access_token",
      }),
    });
    if (!revokeResponse.ok) console.error("[apple-revoke] revoke failed:", revokeResponse.status);
    return revokeResponse.ok;
  } catch (error) {
    console.error("[apple-revoke] failed:", error instanceof Error ? error.message : error);
    return false;
  }
}

/** The short-lived ES256 token Apple takes as the client secret. */
function appleClientSecret(teamId: string, keyId: string, privateKey: string, clientId: string): string {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "ES256", kid: keyId })}.${encode({
    iss: teamId,
    iat: now,
    exp: now + 300,
    aud: "https://appleid.apple.com",
    sub: clientId,
  })}`;
  const signature = sign("sha256", Buffer.from(unsigned), {
    key: createPrivateKey(privateKey),
    dsaEncoding: "ieee-p1363",
  });
  return `${unsigned}.${signature.toString("base64url")}`;
}
