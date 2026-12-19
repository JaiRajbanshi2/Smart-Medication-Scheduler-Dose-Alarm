import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { forgetUser, identify, track } from '../analytics/analytics';
import { ApiError, request, UNAUTHORIZED_EVENT } from '../api/client';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; email: string; isPremium: boolean };

type AuthContextValue = {
  auth: AuthState;
  signIn: (credential: string, turnstileToken: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Re-reads the signed-in user (e.g. after a payment). */
  refresh: () => Promise<void>;
};

// Without a provider (e.g. a single page in a unit test) count as signed in;
// the real app always wraps pages in <AuthProvider>.
const AuthContext = createContext<AuthContextValue>({
  auth: { status: 'signedIn', email: '', isPremium: false },
  signIn: async () => {},
  signOut: async () => {},
  refresh: async () => {},
});

type Me = { id: string; email: string; isPremium?: boolean };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    request<Me>('GET', '/api/auth/me')
      .then((me) => {
        if (cancelled) return;
        identify(me.id);
        setAuth({
          status: 'signedIn',
          email: me.email,
          isPremium: me.isPremium === true,
        });
      })
      .catch(() => {
        if (!cancelled) setAuth({ status: 'signedOut' });
      });
    // Any API call that comes back 401 means the session ended.
    const onUnauthorized = () => setAuth({ status: 'signedOut' });
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => {
      cancelled = true;
      window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    };
  }, []);

  const signIn = useCallback(
    async (credential: string, turnstileToken: string) => {
      const me = await request<Me>('POST', '/api/auth/google', {
        credential,
        turnstileToken,
      });
      identify(me.id);
      track('signed_in');
      setAuth({
        status: 'signedIn',
        email: me.email,
        isPremium: me.isPremium === true,
      });
    },
    [],
  );

  const signOut = useCallback(async () => {
    try {
      await request<void>('POST', '/api/auth/logout');
    } catch (error) {
      // Even if the server can't be reached, forget the user on this screen.
      if (!(error instanceof ApiError)) throw error;
    }
    forgetUser();
    setAuth({ status: 'signedOut' });
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = await request<Me>('GET', '/api/auth/me');
      setAuth({
        status: 'signedIn',
        email: me.email,
        isPremium: me.isPremium === true,
      });
    } catch {
      // A 401 already signs the user out via UNAUTHORIZED_EVENT.
    }
  }, []);

  const value = useMemo(
    () => ({ auth, signIn, signOut, refresh }),
    [auth, signIn, signOut, refresh],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

export const useAuth = () => useContext(AuthContext);
