import type { Config } from '@netlify/functions';
import {
  badRequest,
  currentUserId,
  handle,
  json,
  methodNotAllowed,
  notFound,
  readJson,
} from '../lib/http';
import { clearDose, listDoses, setDose } from '../lib/repo';
import { dateQuery, doseInput, doseKeyInput } from '../lib/validation';

/**
 * GET    /api/doses?date=YYYY-MM-DD   my marked doses for that day
 * PUT    /api/doses   { medicineId, date, time, status }  mark taken/skipped
 * DELETE /api/doses   { medicineId, date, time }          undo -> 204
 */
export default handle(async (req) => {
  const userId = await currentUserId();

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
    await clearDose(userId, parsed.data);
    return new Response(null, { status: 204 });
  }
  return methodNotAllowed();
});

export const config: Config = {
  path: '/api/doses',
};
