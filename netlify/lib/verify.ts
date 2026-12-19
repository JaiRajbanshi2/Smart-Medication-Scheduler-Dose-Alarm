// Checks done with outside services during sign-in. Both run on the server
// only: the browser can't be trusted to say "I passed" or "I am this user".
import { OAuth2Client } from 'google-auth-library';

/** True only if Cloudflare confirms the Turnstile token is valid. */
export async function verifyTurnstile(token: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) throw new Error('TURNSTILE_SECRET_KEY is not configured');
  try {
    const res = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        body: new URLSearchParams({ secret, response: token }),
      },
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

let googleClient: OAuth2Client | undefined;

/**
 * Verifies a Google ID token: signature, issuer, expiry and that it was made
 * for our app (audience = GOOGLE_CLIENT_ID). Returns null if any check fails
 * or the email isn't verified.
 */
export async function verifyGoogleCredential(
  credential: string,
): Promise<{ sub: string; email: string } | null> {
  const audience = process.env.GOOGLE_CLIENT_ID;
  if (!audience) throw new Error('GOOGLE_CLIENT_ID is not configured');
  googleClient ??= new OAuth2Client();
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience,
    });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
      return null;
    }
    return { sub: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}
