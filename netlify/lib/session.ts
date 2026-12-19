// Signed session cookie. It holds only the user's internal id, signed with
// SESSION_SECRET so it can't be forged or changed in the browser.
import { SignJWT, jwtVerify } from 'jose';

export const SESSION_COOKIE = 'sms_session';
export const SESSION_MAX_AGE = 7 * 24 * 60 * 60; // 7 days, in seconds

function secretKey() {
  const secret = process.env.SESSION_SECRET;
  // Never log the value; only say that it's missing or too short.
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET is not configured');
  }
  return new TextEncoder().encode(secret);
}

export function createSessionToken(
  userId: string,
  version: number,
): Promise<string> {
  return new SignJWT({ v: version })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secretKey());
}

/** The user id and session version in a valid, unexpired token; otherwise null. */
export async function verifySessionToken(
  token: string,
): Promise<{ userId: string; version: number } | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: ['HS256'],
    });
    return typeof payload.sub === 'string' && typeof payload.v === 'number'
      ? { userId: payload.sub, version: payload.v }
      : null;
  } catch (error) {
    // A missing SESSION_SECRET is a server problem, not a bad cookie.
    if (error instanceof Error && error.message.includes('SESSION_SECRET')) {
      throw error;
    }
    return null;
  }
}

/**
 * The cookie flags:
 * - HttpOnly: page JavaScript can't read it (stops cookie theft via XSS).
 * - Secure: only sent over HTTPS (skipped locally, where it's plain http).
 * - SameSite=Lax: not sent on requests started by other websites' forms
 *   or scripts, which blocks most cross-site request forgery.
 * - Path=/: sent to every page and /api route of this site.
 * - Max-Age: the browser deletes it after 7 days.
 */
function cookieFlags(maxAge: number) {
  const secure = process.env.APP_ENV === 'local' ? '' : '; Secure';
  return `HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

export const sessionCookie = (token: string) =>
  `${SESSION_COOKIE}=${token}; ${cookieFlags(SESSION_MAX_AGE)}`;

export const clearedSessionCookie = () =>
  `${SESSION_COOKIE}=; ${cookieFlags(0)}`;

/** Reads one cookie's value from the request, or undefined. */
export function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.headers.get('cookie') ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return undefined;
}
