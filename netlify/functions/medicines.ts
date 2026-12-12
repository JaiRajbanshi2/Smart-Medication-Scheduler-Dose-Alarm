import type { Config } from '@netlify/functions';
import {
  badRequest,
  currentUserId,
  handle,
  json,
  methodNotAllowed,
  readJson,
} from '../lib/http';
import { createMedicine, listMedicines } from '../lib/repo';
import { medicineInput } from '../lib/validation';

/**
 * GET  /api/medicines   list my medicines
 * POST /api/medicines   add one -> 201
 * (Changing or removing one: see medicine.ts)
 */
export default handle(async (req) => {
  const userId = await currentUserId();
  if (req.method === 'GET') return json(await listMedicines(userId));
  if (req.method === 'POST') {
    const parsed = medicineInput.safeParse(await readJson(req));
    if (!parsed.success) return badRequest(parsed.error);
    return json(await createMedicine(userId, parsed.data), 201);
  }
  return methodNotAllowed();
});

export const config: Config = {
  path: '/api/medicines',
};
