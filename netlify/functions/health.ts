import type { Config } from '@netlify/functions';
import { ping } from '../lib/repo';

/** GET /api/health: API status, environment, and whether the database answers (true/false only). */
export default async () =>
  Response.json({
    status: 'ok',
    env: process.env.APP_ENV ?? 'local',
    database: await ping(),
  });

export const config: Config = {
  path: '/api/health',
};
