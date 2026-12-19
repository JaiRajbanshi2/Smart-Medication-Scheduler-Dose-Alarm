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
import { deleteMedicine, updateMedicine } from '../lib/repo';
import { idParam, medicineInput } from '../lib/validation';

/**
 * PATCH  /api/medicines/:id  change one  -> 200 / 404
 * DELETE /api/medicines/:id  remove one  -> 204 / 404
 * 404 when the medicine doesn't exist or belongs to someone else.
 */
export default handle(async (req, params) => {
  requireSameOrigin(req);
  // Every query below is limited to this signed-in user.
  const userId = await requireUser(req);
  // Prefer the route param. `netlify dev` sometimes leaves context.params
  // empty, so fall back to reading the id from the URL. Don't remove this:
  // without it, PATCH/DELETE return 405 locally (tested in api.test.ts).
  const rawId =
    params.id ||
    new URL(req.url).pathname.match(/^\/api\/medicines\/([^/]+)\/?$/)?.[1];
  const id = idParam.safeParse(rawId);
  // An id that isn't a valid uuid can't be one of this user's medicines.
  if (!id.success) return notFound();

  if (req.method === 'PATCH') {
    const parsed = medicineInput.safeParse(await readJson(req));
    if (!parsed.success) return badRequest(parsed.error);
    const row = await updateMedicine(userId, id.data, parsed.data);
    return row ? json(row) : notFound();
  }
  if (req.method === 'DELETE') {
    return (await deleteMedicine(userId, id.data))
      ? new Response(null, { status: 204 })
      : notFound();
  }
  return methodNotAllowed();
});

export const config: Config = {
  path: '/api/medicines/:id',
};
