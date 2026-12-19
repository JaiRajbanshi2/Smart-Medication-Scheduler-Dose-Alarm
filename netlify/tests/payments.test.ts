// @vitest-environment node
import Stripe from 'stripe';
import checkout from '../functions/checkout';
import stripeWebhook from '../functions/stripe-webhook';
import * as repo from '../lib/repo';
import { createSessionToken } from '../lib/session';
import { getStripe } from '../lib/stripe';

vi.mock('../lib/repo', () => ({
  getSessionVersion: vi.fn(async () => 0),
  markPremiumOnce: vi.fn(async () => true),
}));

// Real Stripe webhook signing, but no network: only checkout.sessions.create
// is replaced.
const createSession = vi.fn(async () => ({
  url: 'https://checkout.stripe.test/s',
}));
vi.mock('../lib/stripe', async (original) => {
  const real = await original<typeof import('../lib/stripe')>();
  return {
    getStripe: () => {
      const s = real.getStripe();
      return Object.assign(Object.create(s), {
        webhooks: s.webhooks,
        checkout: { sessions: { create: createSession } },
      });
    },
  };
});

const USER = '11111111-1111-4111-8111-111111111111';
const WEBHOOK_SECRET = 'whsec_test_secret_value';

beforeEach(() => {
  vi.clearAllMocks();
  process.env.SESSION_SECRET = 'test-secret-that-is-at-least-32-chars-long';
  process.env.STRIPE_SECRET_KEY = 'sk_test_fake_key_for_tests';
  process.env.STRIPE_PRICE_ID = 'price_server_side';
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

async function signedIn(body?: unknown) {
  return new Request('https://app.example/api/checkout', {
    method: 'POST',
    headers: {
      cookie: `sms_session=${await createSessionToken(USER, 0)}`,
      'content-type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe('POST /api/checkout', () => {
  test('signed out gives 401 and creates no checkout', async () => {
    const res = await checkout(
      new Request('https://app.example/api/checkout', { method: 'POST' }),
    );
    expect(res.status).toBe(401);
    expect(createSession).not.toHaveBeenCalled();
  });

  test('uses the server’s price (not the browser’s) and links the user', async () => {
    const res = await checkout(await signedIn({ price: 'price_cheap_hack' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: 'https://checkout.stripe.test/s' });
    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'payment',
        line_items: [{ price: 'price_server_side', quantity: 1 }],
        client_reference_id: USER,
        success_url: 'https://app.example/support?status=success',
        cancel_url: 'https://app.example/support?status=cancelled',
      }),
    );
  });

  test('refuses to run with a live (non-test) key, without showing it', async () => {
    process.env.STRIPE_SECRET_KEY = 'sk_live_should_never_be_used';
    const res = await checkout(await signedIn());
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('sk_live');
    expect(createSession).not.toHaveBeenCalled();
  });
});

describe('POST /api/stripe-webhook', () => {
  function completedEvent(userId: string | null, paid = true) {
    return JSON.stringify({
      id: 'evt_test_1',
      object: 'event',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_1',
          object: 'checkout.session',
          client_reference_id: userId,
          payment_status: paid ? 'paid' : 'unpaid',
        },
      },
    });
  }

  function webhook(body: string, signature?: string) {
    return new Request('https://app.example/api/stripe-webhook', {
      method: 'POST',
      headers: signature ? { 'stripe-signature': signature } : {},
      body,
    });
  }

  const sign = (body: string, secret = WEBHOOK_SECRET) =>
    getStripe().webhooks.generateTestHeaderString({ payload: body, secret });

  test('no signature gives 400 and changes nothing', async () => {
    const res = await stripeWebhook(webhook(completedEvent(USER)));
    expect(res.status).toBe(400);
    expect(repo.markPremiumOnce).not.toHaveBeenCalled();
  });

  test('a fake signature (wrong secret) gives 400 and changes nothing', async () => {
    const body = completedEvent(USER);
    const res = await stripeWebhook(
      webhook(body, sign(body, 'whsec_attackers_guess')),
    );
    expect(res.status).toBe(400);
    expect(repo.markPremiumOnce).not.toHaveBeenCalled();
  });

  test('a body changed after signing gives 400', async () => {
    const body = completedEvent(USER);
    const signature = sign(body);
    const res = await stripeWebhook(
      webhook(
        body.replace(USER, '22222222-2222-4222-8222-222222222222'),
        signature,
      ),
    );
    expect(res.status).toBe(400);
  });

  test('a correctly signed, paid checkout marks the user Premium (once per event)', async () => {
    const body = completedEvent(USER);
    const res = await stripeWebhook(webhook(body, sign(body)));
    expect(res.status).toBe(200);
    expect(repo.markPremiumOnce).toHaveBeenCalledWith('evt_test_1', USER);
  });

  test('an unpaid checkout or one without a valid user changes nothing', async () => {
    for (const body of [
      completedEvent(USER, false),
      completedEvent('not-a-uuid'),
    ]) {
      const res = await stripeWebhook(webhook(body, sign(body)));
      expect(res.status).toBe(200);
    }
    expect(repo.markPremiumOnce).not.toHaveBeenCalled();
  });

  test('stripe is the real library (sanity check)', () => {
    expect(getStripe()).toBeInstanceOf(Stripe);
  });
});
