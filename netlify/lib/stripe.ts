import Stripe from 'stripe';

let client: Stripe | undefined;

/**
 * The Stripe client. Refuses to run with anything but a test-mode key, so
 * real money can never be taken. Never logs the key itself.
 */
export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key?.startsWith('sk_test_')) {
    throw new Error('STRIPE_SECRET_KEY must be a test-mode key (sk_test_)');
  }
  client ??= new Stripe(key);
  return client;
}
