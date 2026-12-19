import type { Config } from '@netlify/functions';
import { handle, methodNotAllowed, requireSameOrigin } from '../lib/http';
import { endAllSessions } from '../lib/repo';
import {
  clearedSessionCookie,
  readCookie,
  SESSION_COOKIE,
  verifySessionToken,
} from '../lib/session';

/**
 * POST /api/auth/logout: ends the session on the server (so a copied cookie
 * stops working too) and clears the cookie in this browser.
 */
export default handle(async (req) => {
  if (req.method !== 'POST') return methodNotAllowed();
  requireSameOrigin(req);
  const token = readCookie(req, SESSION_COOKIE);
  const session = token ? await verifySessionToken(token) : null;
  if (session) await endAllSessions(session.userId);
  return new Response(null, {
    status: 204,
    headers: { 'Set-Cookie': clearedSessionCookie() },
  });
});

export const config: Config = {
  path: '/api/auth/logout',
};
