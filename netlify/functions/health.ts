import type { Config } from '@netlify/functions';
import { ping } from '../lib/repo';

/**
 * GET /api/health: API status, environment, whether the database answers,
 * and whether payments are configured. Only true/false, never any value.
 */
export default async () =>
  Response.json({
    status: 'ok',
    env: process.env.APP_ENV ?? 'local',
    database: await ping(),
    payments: {
      secretKey: process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_') === true,
      priceId: process.env.STRIPE_PRICE_ID?.startsWith('price_') === true,
      webhookSecret:
        process.env.STRIPE_WEBHOOK_SECRET?.startsWith('whsec_') === true,
    },
  });

export const config: Config = {
  path: '/api/health',
};
