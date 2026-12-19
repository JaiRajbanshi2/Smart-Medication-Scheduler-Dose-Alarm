import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { track } from '../analytics/analytics';
import { request } from '../api/client';
import { useAuth } from '../auth/AuthContext';

const buttonClass =
  'rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700';

/**
 * A one-time "Supporter" payment in Stripe's test mode. It only unlocks a
 * thank-you badge: every scheduling feature stays free for everyone.
 */
export default function SupportPage() {
  const { auth, refresh } = useAuth();
  const [params] = useSearchParams();
  const status = params.get('status');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isPremium = auth.status === 'signedIn' && auth.isPremium;

  // Back from Stripe: the webhook may take a moment, so check a few times.
  useEffect(() => {
    if (status !== 'success' || isPremium) return;
    let tries = 0;
    const id = setInterval(() => {
      tries += 1;
      void refresh();
      if (tries >= 5) clearInterval(id);
    }, 2000);
    return () => clearInterval(id);
  }, [status, isPremium, refresh]);

  useEffect(() => {
    if (status === 'success' && isPremium) {
      track('checkout_completed', { plan: 'supporter' });
    }
  }, [status, isPremium]);

  async function startCheckout() {
    setBusy(true);
    setError('');
    track('checkout_started', { plan: 'supporter' });
    try {
      const { url } = await request<{ url: string }>('POST', '/api/checkout');
      window.location.assign(url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Couldn’t start the payment.',
      );
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">Support the project</h1>
      <p className="mt-2 text-slate-700">
        Becoming a supporter is a one-time thank-you. It doesn’t unlock or
        change any feature: medicines, the Today checklist and dose alarms are
        free for everyone, always.
      </p>
      <p className="mt-4 rounded-lg border-2 border-amber-600 bg-amber-50 p-3 font-medium">
        TEST MODE: no real money is charged. Use card 4242 4242 4242 4242, any
        future date and any 3-digit code.
      </p>

      <div aria-live="polite" className="mt-6">
        {isPremium ? (
          <p className="text-lg font-semibold text-green-800">
            Thank you, you’re a supporter!
          </p>
        ) : status === 'success' ? (
          <p className="text-slate-700">Confirming your payment…</p>
        ) : status === 'cancelled' ? (
          <p className="text-slate-700">
            Payment cancelled, nothing was charged.
          </p>
        ) : null}
      </div>

      {!isPremium && (
        <button
          type="button"
          onClick={startCheckout}
          disabled={busy}
          className={`${buttonClass} mt-4`}
        >
          {busy ? 'Opening Stripe…' : 'Become a supporter (test mode)'}
        </button>
      )}
      {error && (
        <p role="alert" className="mt-3 font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
