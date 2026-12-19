import type { Config } from '@netlify/functions';
import {
  handle,
  HttpError,
  json,
  methodNotAllowed,
  requireUser,
} from '../lib/http';
import { getUser } from '../lib/repo';

/** GET /api/auth/me: who is signed in (email only), or 401. */
export default handle(async (req) => {
  if (req.method !== 'GET') return methodNotAllowed();
  const userId = await requireUser(req);
  const user = await getUser(userId);
  if (!user) throw new HttpError(json({ error: 'Not signed in' }, 401));
  return json({ id: userId, email: user.email, isPremium: user.isPremium });
});

export const config: Config = {
  path: '/api/auth/me',
};
