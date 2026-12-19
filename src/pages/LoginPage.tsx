import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { loadScript } from '../auth/loadScript';

const GOOGLE_SCRIPT = 'https://accounts.google.com/gsi/client';
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;

const TURNSTILE_SCRIPT =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export default function LoginPage() {
  const { auth, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/today';

  const googleButton = useRef<HTMLDivElement>(null);
  const turnstileBox = useRef<HTMLDivElement>(null);
  const turnstileId = useRef<string | undefined>(undefined);
  // Read inside Google's callback, so keep the latest token in a ref.
  const turnstileToken = useRef('');
  const [botCheckDone, setBotCheckDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (auth.status !== 'signedOut') return;
    let cancelled = false;
    if (!clientId || !siteKey) return;

    const resetBotCheck = () => {
      turnstileToken.current = '';
      setBotCheckDone(false);
      window.turnstile?.reset(turnstileId.current);
    };

    Promise.all([loadScript(TURNSTILE_SCRIPT), loadScript(GOOGLE_SCRIPT)])
      .then(() => {
        if (cancelled || !turnstileBox.current || !googleButton.current) return;
        turnstileId.current = window.turnstile!.render(turnstileBox.current, {
          sitekey: siteKey,
          callback: (token) => {
            turnstileToken.current = token;
            setBotCheckDone(true);
          },
          'expired-callback': resetBotCheck,
          'error-callback': () =>
            setError('The bot check couldn’t load. Please refresh the page.'),
        });
        window.google!.accounts.id.initialize({
          client_id: clientId,
          callback: ({ credential }) => {
            if (!turnstileToken.current) {
              setError('Please finish the “I’m human” check first.');
              return;
            }
            setBusy(true);
            setError('');
            signIn(credential, turnstileToken.current)
              .then(() => navigate(from, { replace: true }))
              .catch((err: unknown) => {
                setError(
                  err instanceof Error
                    ? err.message
                    : 'Sign-in failed, please try again.',
                );
                // Turnstile tokens work once; get a fresh one for the retry.
                resetBotCheck();
              })
              .finally(() => setBusy(false));
          },
        });
        window.google!.accounts.id.renderButton(googleButton.current, {
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
        });
      })
      .catch(() => {
        if (!cancelled) {
          setError(
            'Couldn’t load the sign-in tools. Check your connection or turn off blockers for this site.',
          );
        }
      });

    return () => {
      cancelled = true;
      if (turnstileId.current) window.turnstile?.remove(turnstileId.current);
      turnstileId.current = undefined;
    };
  }, [auth.status, signIn, navigate, from]);

  if (auth.status === 'signedIn') return <Navigate to={from} replace />;

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">Sign in</h1>
      <p className="mt-2 text-slate-700">
        Sign in with your Google account to see your medicines and today’s
        checklist.
      </p>
      <p className="mt-2 text-sm text-slate-700">
        Learning project: use made-up example medicines only. Not medical
        advice.
      </p>

      <ol className="mt-8 space-y-6">
        <li>
          <p className="font-medium">1. Show you’re a person</p>
          <div ref={turnstileBox} className="mt-2 min-h-[65px]" />
          {botCheckDone && (
            <p className="text-sm text-green-800">Check complete.</p>
          )}
        </li>
        <li>
          <p className="font-medium">2. Sign in with Google</p>
          <div ref={googleButton} className="mt-2 min-h-[44px]" />
        </li>
      </ol>

      <div aria-live="polite" className="mt-4">
        {busy && <p className="text-slate-700">Signing you in…</p>}
      </div>
      {(!clientId || !siteKey) && (
        <p role="alert" className="mt-2 font-medium text-red-700">
          Sign-in isn’t set up on this site yet.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
