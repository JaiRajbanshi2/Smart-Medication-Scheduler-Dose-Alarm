import type { Config } from '@netlify/functions';

/** GET /api/health: shows the API is running and which environment it is. */
export default async () =>
  Response.json({ status: 'ok', env: process.env.APP_ENV ?? 'local' });

export const config: Config = {
  path: '/api/health',
};
