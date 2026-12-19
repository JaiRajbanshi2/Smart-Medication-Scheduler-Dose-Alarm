import type { Config } from '@netlify/functions';
import {
  badRequest,
  handle,
  json,
  methodNotAllowed,
  notFound,
  readJson,
  requireSameOrigin,
  requireUser,
} from '../lib/http';
import { clearDose, listDoses, setDose } from '../lib/repo';
import { dateQuery, doseInput, doseKeyInput } from '../lib/validation';

/**
 * GET    /api/doses?date=YYYY-MM-DD   my marked doses for that day
 * PUT    /api/doses   { medicineId, date, time, status }  mark taken/skipped
 * DELETE /api/doses   { medicineId, date, time }          undo -> 204 / 404
 */
export default handle(async (req) => {
  requireSameOrigin(req);
  // Every query below is limited to this signed-in user.
  const userId = await requireUser(req);

  if (req.method === 'GET') {
    const date = dateQuery.safeParse(new URL(req.url).searchParams.get('date'));
    if (!date.success) return badRequest(date.error);
    return json(await listDoses(userId, date.data));
  }
  if (req.method === 'PUT') {
    const parsed = doseInput.safeParse(await readJson(req));
    if (!parsed.success) return badRequest(parsed.error);
    return (await setDose(userId, parsed.data))
      ? json({ ok: true })
      : notFound();
  }
  if (req.method === 'DELETE') {
    const parsed = doseKeyInput.safeParse(await readJson(req));
    if (!parsed.success) return badRequest(parsed.error);
    return (await clearDose(userId, parsed.data))
      ? new Response(null, { status: 204 })
      : notFound();
  }
  return methodNotAllowed();
});

export const config: Config = {
  path: '/api/doses',
};
