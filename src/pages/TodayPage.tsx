import { useState } from 'react';
import { Link } from 'react-router';
import { track } from '../analytics/analytics';
import SearchBox, { matchesSearch } from '../components/SearchBox';
import {
  dateKey,
  dosesForDay,
  formatDate,
  formatTime,
} from '../scheduler/schedule';
import { useDoseLog } from '../scheduler/useDoseLog';
import { useMedications } from '../scheduler/useMedications';
import { useNow } from '../scheduler/useNow';

const linkClass =
  'font-semibold text-blue-700 underline hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700';

/** A checklist of today's doses. Ticks are shared with the Home page. */
export default function TodayPage() {
  const { medications, status: loadStatus } = useMedications();
  // Re-renders regularly, so the page moves to the new day after midnight.
  const now = useNow();
  const today = dateKey(now);
  const {
    dayLog: todayLog,
    setStatus,
    loaded: dosesLoaded,
    loadError: dosesLoadError,
    saveError,
    isSaving,
  } = useDoseLog(today);

  const doses = dosesForDay(medications, today);
  const takenCount = doses.filter(
    (dose) => todayLog[dose.key] === 'taken',
  ).length;
  const [query, setQuery] = useState('');
  const shown = doses.filter((dose) =>
    matchesSearch(query, dose.medication.name, dose.medication.dose),
  );

  function toggleTaken(key: string) {
    // Ticking marks it Taken (even if it was Skipped); unticking clears it, like Undo on Home.
    const next = todayLog[key] === 'taken' ? null : 'taken';
    void setStatus(key, next);
    track('dose_marked', { status: next ?? 'undone', page: 'today' });
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">Today</h1>
      <p className="mt-2 text-slate-700">{formatDate(now)}</p>
      <p className="mt-1 text-sm text-slate-700">
        Use made-up example medicines only.
      </p>

      {doses.length > 0 && dosesLoaded && (
        <>
          <p
            className="mt-6 text-lg font-semibold"
            aria-live="polite"
            data-testid="taken-summary"
          >
            {takenCount} of {doses.length} taken
          </p>
          <div className="mt-4">
            <SearchBox
              id="today-search"
              label="Search today’s medicines"
              value={query}
              onChange={setQuery}
              resultCount={shown.length}
              totalCount={doses.length}
            />
          </div>
        </>
      )}

      {saveError && (
        <p role="alert" className="mt-4 font-medium text-red-700">
          {saveError}
        </p>
      )}

      {loadStatus === 'loading' ? (
        <p className="mt-6 text-slate-700">Loading your medicines…</p>
      ) : loadStatus === 'error' ? (
        <p role="alert" className="mt-6 font-medium text-red-700">
          Couldn’t load your medicines. Please refresh the page.
        </p>
      ) : medications.length === 0 ? (
        <p className="mt-6 text-slate-700">
          No medicines yet.{' '}
          <Link to="/medicines" className={linkClass}>
            Add one on the Medicines page
          </Link>
          .
        </p>
      ) : doses.length === 0 ? (
        <p className="mt-6 text-slate-700">Nothing scheduled for today.</p>
      ) : dosesLoadError ? (
        // Never show doses as "not taken" when we don't actually know.
        <p role="alert" className="mt-6 font-medium text-red-700">
          Couldn’t load today’s ticks. Please refresh the page.
        </p>
      ) : !dosesLoaded ? (
        <p className="mt-6 text-slate-700">Loading your medicines…</p>
      ) : shown.length === 0 ? (
        <p className="mt-4 text-slate-700">No medicines match “{query}”.</p>
      ) : (
        <ul className="mt-4 space-y-3" aria-label="Today’s medicines">
          {shown.map((dose) => {
            const status = todayLog[dose.key];
            const taken = status === 'taken';
            const checkboxId = `taken-${dose.key}`;
            const label = `${dose.medication.name} at ${formatTime(dose.time)}`;
            return (
              <li
                key={dose.key}
                className={`flex items-center justify-between gap-4 rounded-xl border p-4 ${
                  taken
                    ? 'border-green-700 bg-green-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <p>
                    <span className="font-semibold">
                      {formatTime(dose.time)}
                    </span>{' '}
                    {dose.medication.name}
                  </p>
                  <p className="text-sm text-slate-700">
                    {dose.medication.dose}
                    {status === 'skipped' && (
                      <span className="ml-2 font-medium text-slate-900">
                        · Skipped
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id={checkboxId}
                    type="checkbox"
                    checked={taken}
                    disabled={isSaving(dose.key)}
                    onChange={() => toggleTaken(dose.key)}
                    className="h-5 w-5 accent-green-700"
                  />
                  {/* Visible "Taken" text; screen readers also hear which dose. */}
                  <label htmlFor={checkboxId} className="font-medium">
                    Taken
                    <span className="sr-only">: {label}</span>
                  </label>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
