import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router';
import {
  dateKey,
  dosesForDay,
  formatDate,
  formatTime,
  timeOfDay,
  type DoseStatus,
} from './schedule';
import { track } from '../analytics/analytics';
import { primaryButton, secondaryButton } from './ui';
import { useDoseLog } from './useDoseLog';
import { useMedications } from './useMedications';
import { useNow } from './useNow';

const linkClass =
  'font-semibold text-blue-700 underline hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700';

/** Today's doses and the dose alarm. Medicines are managed on /medicines. */
export default function Scheduler() {
  const { medications, status: loadStatus } = useMedications();
  const now = useNow();
  const today = dateKey(now);
  const {
    dayLog: todayLog,
    setStatus,
    saveError,
    loaded,
    loadError: dosesLoadError,
    isSaving,
  } = useDoseLog(today);

  const currentTime = timeOfDay(now);
  const doses = useMemo(
    () => dosesForDay(medications, today),
    [medications, today],
  );
  // Wait until today's ticks have loaded, so already-taken doses don't alarm.
  const dueDoses = useMemo(
    () =>
      loaded
        ? doses.filter(
            (dose) => dose.time <= currentTime && !todayLog[dose.key],
          )
        : [],
    [doses, currentTime, todayLog, loaded],
  );

  // Alarm: beep once for each dose the moment it becomes due.
  const alerted = useRef(new Set<string>());
  useEffect(() => {
    const fresh = dueDoses.filter(
      (dose) => !alerted.current.has(`${today}:${dose.key}`),
    );
    if (fresh.length === 0) return;
    fresh.forEach((dose) => alerted.current.add(`${today}:${dose.key}`));
    beep();
  }, [dueDoses, today]);

  function markDose(key: string, status: DoseStatus | null) {
    void setStatus(key, status);
    track('dose_marked', { status: status ?? 'undone', page: 'home' });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h2
        id="scheduler-heading"
        className="text-center text-2xl font-bold sm:text-3xl"
      >
        Your schedule
      </h2>
      <p className="mt-2 text-center text-slate-700">
        Keep this page open to get dose alarms. Use made-up example medicines
        only.
      </p>

      <div role="alert" className="mt-6">
        {dueDoses.length > 0 && (
          <div className="rounded-xl border-2 border-amber-600 bg-amber-50 p-4">
            <p className="font-semibold">
              {dueDoses.length === 1
                ? 'A dose is due:'
                : `${dueDoses.length} doses are due:`}
            </p>
            <ul className="mt-1 list-disc pl-5">
              {dueDoses.map((dose) => (
                <li key={dose.key}>
                  {dose.medication.name} ({dose.medication.dose}) at{' '}
                  {formatTime(dose.time)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <section aria-labelledby="today-heading" className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="today-heading" className="text-xl font-semibold">
            Today{' '}
            <span className="font-normal text-slate-700">
              · {formatDate(now)}
            </span>
          </h3>
          <Link to="/medicines" className={linkClass}>
            Manage medicines
          </Link>
        </div>
        {saveError && (
          <p role="alert" className="mt-3 font-medium text-red-700">
            {saveError}
          </p>
        )}
        {loadStatus === 'loading' ? (
          <p className="mt-3 text-slate-700">Loading your medicines…</p>
        ) : loadStatus === 'error' ? (
          <p role="alert" className="mt-3 font-medium text-red-700">
            Couldn’t load your medicines. Please refresh the page.
          </p>
        ) : dosesLoadError ? (
          <p role="alert" className="mt-3 font-medium text-red-700">
            Couldn’t load today’s ticks. Please refresh the page.
          </p>
        ) : doses.length === 0 ? (
          <p className="mt-3 text-slate-700">
            {medications.length === 0 ? (
              <>
                No doses yet.{' '}
                <Link to="/medicines" className={linkClass}>
                  Add a medicine
                </Link>{' '}
                to build your schedule.
              </>
            ) : (
              'No doses scheduled for today.'
            )}
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {doses.map((dose) => {
              const status = todayLog[dose.key];
              const isDue = !status && dose.time <= currentTime;
              const label = `${dose.medication.name} at ${formatTime(dose.time)}`;
              const statusText =
                status === 'taken'
                  ? 'Taken'
                  : status === 'skipped'
                    ? 'Skipped'
                    : isDue
                      ? 'Due now'
                      : 'Upcoming';
              return (
                <li
                  key={dose.key}
                  className={`rounded-xl border p-4 ${
                    isDue
                      ? 'border-amber-600 bg-amber-50'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p>
                      <span className="font-semibold">
                        {formatTime(dose.time)}
                      </span>{' '}
                      {dose.medication.name}{' '}
                      <span className="text-slate-700">
                        · {dose.medication.dose}
                      </span>
                    </p>
                    <p className="text-sm font-medium">{statusText}</p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {status ? (
                      <button
                        type="button"
                        onClick={() => markDose(dose.key, null)}
                        disabled={!loaded || isSaving(dose.key)}
                        className={secondaryButton}
                        aria-label={`Undo ${label}`}
                      >
                        Undo
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => markDose(dose.key, 'taken')}
                          disabled={!loaded || isSaving(dose.key)}
                          className={primaryButton}
                          aria-label={`Mark ${label} as taken`}
                        >
                          Taken
                        </button>
                        <button
                          type="button"
                          onClick={() => markDose(dose.key, 'skipped')}
                          disabled={!loaded || isSaving(dose.key)}
                          className={secondaryButton}
                          aria-label={`Mark ${label} as skipped`}
                        >
                          Skip
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function beep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.value = 0.1;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
    osc.onended = () => void ctx.close();
  } catch {
    // No audio available (or blocked until the user interacts); the on-screen alert still shows.
  }
}
