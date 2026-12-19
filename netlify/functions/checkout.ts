import type { Config } from '@netlify/functions';
import {
  handle,
  json,
  methodNotAllowed,
  requireSameOrigin,
  requireUser,
} from '../lib/http';
import { getStripe } from '../lib/stripe';

/**
 * POST /api/checkout  (signed-in users only)
 * Creates a Stripe Checkout Session for the Supporter price and returns its
 * URL. The price comes from server config (STRIPE_PRICE_ID), never from the
 * browser, so nobody can change what they pay.
 */
export default handle(async (req) => {
  if (req.method !== 'POST') return methodNotAllowed();
  requireSameOrigin(req);
  const userId = await requireUser(req);

  const price = process.env.STRIPE_PRICE_ID;
  if (!price) throw new Error('STRIPE_PRICE_ID is not configured');

  const origin = new URL(req.url).origin;
  const session = await getStripe().checkout.sessions.create({
    mode: 'payment',
    line_items: [{ price, quantity: 1 }],
    // Ties the payment to this user; the webhook reads it back.
    client_reference_id: userId,
    success_url: `${origin}/support?status=success`,
    cancel_url: `${origin}/support?status=cancelled`,
  });
  return json({ url: session.url });
});

export const config: Config = {
  path: '/api/checkout',
};
