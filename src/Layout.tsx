import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { track } from './analytics/analytics';
import ConsentBanner from './analytics/ConsentBanner';
import { useAuth } from './auth/AuthContext';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
    isActive
      ? 'bg-blue-50 text-blue-800 underline underline-offset-4'
      : 'text-slate-800 hover:bg-slate-100'
  }`;

/** Shared page frame: skip link, nav bar, main content and disclaimer footer. */
export default function Layout() {
  const { auth, signOut } = useAuth();
  const location = useLocation();
  const [consentOpen, setConsentOpen] = useState(false);

  // One page view per page, path only (never query strings).
  useEffect(() => {
    track('$pageview', { path: location.pathname });
  }, [location.pathname]);
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-10 focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:shadow"
      >
        Skip to main content
      </a>

      <header className="border-b border-slate-200">
        <nav
          aria-label="Main"
          className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6"
        >
          <span className="font-bold">Smart Medication Scheduler</span>
          <ul className="flex gap-1">
            <li>
              {/* NavLink marks the current page with aria-current="page". */}
              <NavLink to="/" end className={navLinkClass}>
                Home
              </NavLink>
            </li>
            <li>
              <NavLink to="/today" className={navLinkClass}>
                Today
              </NavLink>
            </li>
            <li>
              <NavLink to="/medicines" className={navLinkClass}>
                Medicines
              </NavLink>
            </li>
            <li>
              <NavLink to="/support" className={navLinkClass}>
                Support
              </NavLink>
            </li>
            <li>
              <NavLink to="/about" className={navLinkClass}>
                About
              </NavLink>
            </li>
          </ul>
          <div className="flex items-center gap-2 text-sm">
            {auth.status === 'signedIn' && (
              <>
                {auth.isPremium && (
                  <span className="rounded-full bg-green-100 px-2 py-0.5 font-semibold text-green-800">
                    Supporter
                  </span>
                )}
                {auth.email && (
                  <span className="text-slate-700">{auth.email}</span>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    navigate('/');
                  }}
                  className="rounded-lg border border-slate-400 px-3 py-1.5 font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  Sign out
                </button>
              </>
            )}
            {auth.status === 'signedOut' && (
              <NavLink to="/login" className={navLinkClass}>
                Sign in
              </NavLink>
            )}
          </div>
        </nav>
      </header>

      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 px-4 py-6 text-center text-sm text-slate-700 sm:px-6">
        <p>
          For education only. Not medical advice. In an emergency, call your
          local emergency number.
        </p>
        <button
          type="button"
          onClick={() => setConsentOpen(true)}
          className="mt-2 underline hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Analytics settings
        </button>
      </footer>
      <ConsentBanner open={consentOpen} onClose={() => setConsentOpen(false)} />
    </div>
  );
}
