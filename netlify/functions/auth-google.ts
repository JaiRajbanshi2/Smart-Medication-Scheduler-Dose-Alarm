import type { Config } from '@netlify/functions';
import { z } from 'zod';
import {
  badRequest,
  handle,
  json,
  methodNotAllowed,
  readJson,
  requireSameOrigin,
} from '../lib/http';
import { findOrCreateUser } from '../lib/repo';
import { createSessionToken, sessionCookie } from '../lib/session';
import { verifyGoogleCredential, verifyTurnstile } from '../lib/verify';

const signInInput = z.object({
  credential: z.string().min(1).max(4096),
  turnstileToken: z.string().min(1).max(2048),
});

/**
 * POST /api/auth/google  { credential, turnstileToken }
 * 1. Check the input with Zod.
 * 2. Check Turnstile with Cloudflare (bots stop here)    -> 403
 * 3. Check the Google ID token with Google               -> 401
 * 4. Find or create the user and set the session cookie  -> 200
 */
export default handle(async (req) => {
  if (req.method !== 'POST') return methodNotAllowed();
  requireSameOrigin(req);

  const parsed = signInInput.safeParse(await readJson(req));
  if (!parsed.success) return badRequest(parsed.error);

  if (!(await verifyTurnstile(parsed.data.turnstileToken))) {
    return json({ error: 'The bot check failed. Please try again.' }, 403);
  }

  const google = await verifyGoogleCredential(parsed.data.credential);
  if (!google) {
    // No details about why: they would only help an attacker.
    return json({ error: 'Sign-in failed, please try again.' }, 401);
  }

  const user = await findOrCreateUser(google.sub, google.email);
  const token = await createSessionToken(user.id, user.sessionVersion);
  return json({ id: user.id, email: google.email }, 200, {
    'Set-Cookie': sessionCookie(token),
  });
});

export const config: Config = {
  path: '/api/auth/google',
};
