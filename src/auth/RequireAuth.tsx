import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from './AuthContext';

/** Shows its page only when signed in; otherwise sends you to /login. */
export default function RequireAuth({ children }: { children: ReactNode }) {
  const { auth } = useAuth();
  const location = useLocation();

  if (auth.status === 'loading') {
    return (
      <p className="mx-auto max-w-3xl px-4 py-12 text-slate-700 sm:px-6">
        Checking your sign-in…
      </p>
    );
  }
  if (auth.status === 'signedOut') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
