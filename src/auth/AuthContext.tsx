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
  | { status: 'signedIn'; email: string };

type AuthContextValue = {
  auth: AuthState;
  signIn: (credential: string, turnstileToken: string) => Promise<void>;
  signOut: () => Promise<void>;
};

// Without a provider (e.g. a single page in a unit test) count as signed in;
// the real app always wraps pages in <AuthProvider>.
const AuthContext = createContext<AuthContextValue>({
  auth: { status: 'signedIn', email: '' },
  signIn: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    request<{ id: string; email: string }>('GET', '/api/auth/me')
      .then((me) => {
        if (cancelled) return;
        identify(me.id);
        setAuth({ status: 'signedIn', email: me.email });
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
      const me = await request<{ id: string; email: string }>(
        'POST',
        '/api/auth/google',
        {
          credential,
          turnstileToken,
        },
      );
      identify(me.id);
      track('signed_in');
      setAuth({ status: 'signedIn', email: me.email });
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

  const value = useMemo(
    () => ({ auth, signIn, signOut }),
    [auth, signIn, signOut],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

export const useAuth = () => useContext(AuthContext);
