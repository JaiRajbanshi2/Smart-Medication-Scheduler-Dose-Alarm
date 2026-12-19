import type { Config } from '@netlify/functions';
import { handle, json, methodNotAllowed } from '../lib/http';
import { markPremiumOnce } from '../lib/repo';
import { getStripe } from '../lib/stripe';
import { idParam } from '../lib/validation';

/**
 * POST /api/stripe-webhook  (called by Stripe, not by the browser)
 * 1. Verify the Stripe signature using the RAW body and STRIPE_WEBHOOK_SECRET.
 *    Unsigned or fake requests get 400 and change nothing.
 * 2. On checkout.session.completed (paid), mark that user Premium, once.
 * The browser's success page is never trusted on its own.
 */
export default handle(async (req) => {
  if (req.method !== 'POST') return methodNotAllowed();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret?.startsWith('whsec_')) {
    throw new Error('STRIPE_WEBHOOK_SECRET is not configured');
  }

  const signature = req.headers.get('stripe-signature');
  const rawBody = await req.text(); // must be the exact bytes Stripe signed
  let event;
  try {
    if (!signature) throw new Error('missing signature');
    event = await getStripe().webhooks.constructEventAsync(
      rawBody,
      signature,
      secret,
    );
  } catch {
    return json({ error: 'Invalid signature' }, 400);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const userId = session.client_reference_id;
    if (
      session.payment_status === 'paid' &&
      idParam.safeParse(userId).success
    ) {
      await markPremiumOnce(event.id, userId!);
    }
  }
  return json({ received: true });
});

export const config: Config = {
  path: '/api/stripe-webhook',
};
