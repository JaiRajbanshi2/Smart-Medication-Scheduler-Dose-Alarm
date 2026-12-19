import type { Config } from '@netlify/functions';
import { handle, methodNotAllowed, requireSameOrigin } from '../lib/http';
import { clearedSessionCookie } from '../lib/session';

/** POST /api/auth/logout: clears the session cookie. */
export default handle(async (req) => {
  if (req.method !== 'POST') return methodNotAllowed();
  requireSameOrigin(req);
  return new Response(null, {
    status: 204,
    headers: { 'Set-Cookie': clearedSessionCookie() },
  });
});

export const config: Config = {
  path: '/api/auth/logout',
};
