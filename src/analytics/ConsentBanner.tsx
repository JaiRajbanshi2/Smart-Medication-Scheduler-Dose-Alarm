import { useState } from 'react';
import { browserSaysNo, getConsent, setConsent } from './analytics';

const buttonClass =
  'rounded-lg border border-slate-400 bg-white px-4 py-2 font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700';

/**
 * Asks once whether usage analytics are allowed. Both buttons look the same,
 * so neither is pushed. "Analytics settings" in the footer opens it again.
 */
export default function ConsentBanner({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [choice, setChoice] = useState(getConsent);
  if (!open && choice !== null) return null;

  const decide = (value: 'granted' | 'denied') => {
    setConsent(value);
    setChoice(value);
    onClose();
  };

  return (
    <section
      aria-labelledby="consent-heading"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-300 bg-white p-4 shadow-lg"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="consent-heading" className="font-semibold">
            Analytics
          </h2>
          <p className="text-sm text-slate-700">
            May we count which pages and buttons are used? We never send
            medicine details. This is a learning project.
            {browserSaysNo() &&
              ' Your browser asks not to be tracked, so analytics stay off.'}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {!browserSaysNo() && (
            <button
              type="button"
              className={buttonClass}
              onClick={() => decide('granted')}
            >
              Allow
            </button>
          )}
          <button
            type="button"
            className={buttonClass}
            onClick={() => decide('denied')}
          >
            Decline
          </button>
        </div>
      </div>
    </section>
  );
}
