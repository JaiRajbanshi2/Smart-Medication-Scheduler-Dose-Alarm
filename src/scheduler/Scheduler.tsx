import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  dateKey,
  describeSchedule,
  dosesForDay,
  formatDate,
  formatTime,
  newId,
  timeOfDay,
  type DoseStatus,
  type DoseLog,
  type Medication,
  type Repeat,
} from './schedule';
import { loadLog, loadMedications, saveLog, saveMedications } from './storage';

const inputClass =
  'mt-1 block w-full rounded-lg border border-slate-400 px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-700';
const buttonClass =
  'rounded-lg px-4 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700';
const primaryButton = `${buttonClass} bg-blue-700 text-white hover:bg-blue-800`;
const secondaryButton = `${buttonClass} border border-slate-400 bg-white text-slate-900 hover:bg-slate-100`;

function useNow(intervalMs = 15_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export default function Scheduler() {
  const [medications, setMedications] = useState<Medication[]>(loadMedications);
  const [log, setLog] = useState<DoseLog>(loadLog);
  const now = useNow();

  useEffect(() => saveMedications(medications), [medications]);
  useEffect(() => saveLog(log), [log]);

  const today = dateKey(now);
  const currentTime = timeOfDay(now);
  const todayLog = useMemo(() => log[today] ?? {}, [log, today]);
  const doses = useMemo(
    () => dosesForDay(medications, today),
    [medications, today],
  );
  const dueDoses = useMemo(
    () =>
      doses.filter((dose) => dose.time <= currentTime && !todayLog[dose.key]),
    [doses, currentTime, todayLog],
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
    setLog((prev) => {
      const day = { ...(prev[today] ?? {}) };
      if (status) day[key] = status;
      else delete day[key];
      return { ...prev, [today]: day };
    });
  }

  function removeMedication(id: string) {
    setMedications((prev) => prev.filter((med) => med.id !== id));
  }

  return (
    <div className="mx-auto max-w-5xl">
      <h2
        id="scheduler-heading"
        className="text-center text-2xl font-bold sm:text-3xl"
      >
        Your schedule
      </h2>
      <p className="mt-2 text-center text-slate-700">
        Saved in this browser only. Keep this page open to get dose alarms.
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

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="today-heading">
          <h3 id="today-heading" className="text-xl font-semibold">
            Today{' '}
            <span className="font-normal text-slate-700">
              · {formatDate(now)}
            </span>
          </h3>
          {doses.length === 0 ? (
            <p className="mt-3 text-slate-700">
              {medications.length === 0
                ? 'No doses yet. Add a medication to build your schedule.'
                : 'No doses scheduled for today.'}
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
                            className={primaryButton}
                            aria-label={`Mark ${label} as taken`}
                          >
                            Taken
                          </button>
                          <button
                            type="button"
                            onClick={() => markDose(dose.key, 'skipped')}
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

        <section aria-labelledby="add-heading">
          <h3 id="add-heading" className="text-xl font-semibold">
            Add a medication
          </h3>
          <AddMedicationForm
            onAdd={(med) => setMedications((prev) => [...prev, med])}
          />

          {medications.length > 0 && (
            <>
              <h3 className="mt-8 text-xl font-semibold">Your medications</h3>
              <ul className="mt-3 space-y-2">
                {medications.map((med) => (
                  <li
                    key={med.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div>
                      <p>
                        <span className="font-semibold">{med.name}</span>{' '}
                        <span className="text-slate-700">
                          · {med.dose} · {med.times.map(formatTime).join(', ')}
                        </span>
                      </p>
                      <p className="text-sm text-slate-700">
                        {describeSchedule(med)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeMedication(med.id)}
                      className={`${buttonClass} border border-red-700 bg-white text-red-700 hover:bg-red-50`}
                      aria-label={`Remove ${med.name}`}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function AddMedicationForm({ onAdd }: { onAdd: (med: Medication) => void }) {
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [time, setTime] = useState('08:00');
  const [times, setTimes] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(() => dateKey(new Date()));
  const [repeat, setRepeat] = useState<Repeat>('daily');
  const [endDate, setEndDate] = useState('');
  const [error, setError] = useState('');

  function addTime() {
    if (time && !times.includes(time))
      setTimes((prev) => [...prev, time].sort());
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    // A time picked but not yet added with "Add time" counts too.
    const allTimes =
      time && !times.includes(time) ? [...times, time].sort() : times;
    if (!name.trim() || !dose.trim() || allTimes.length === 0 || !startDate) {
      setError('Enter a name, a dose, a start date and at least one time.');
      return;
    }
    const hasEnd = repeat !== 'once' && endDate !== '';
    if (hasEnd && endDate < startDate) {
      setError('The end date can’t be before the start date.');
      return;
    }
    onAdd({
      id: newId(),
      name: name.trim(),
      dose: dose.trim(),
      times: allTimes,
      repeat,
      startDate,
      ...(hasEnd ? { endDate } : {}),
    });
    setEndDate('');
    setName('');
    setDose('');
    setTimes([]);
    setError('');
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mt-3 space-y-4 rounded-xl border border-slate-200 bg-white p-4"
    >
      <div>
        <label htmlFor="med-name" className="font-medium">
          Medication name
        </label>
        <input
          id="med-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
          autoComplete="off"
        />
      </div>
      <div>
        <label htmlFor="med-dose" className="font-medium">
          Dose
        </label>
        <input
          id="med-dose"
          value={dose}
          onChange={(e) => setDose(e.target.value)}
          placeholder="e.g. 1 tablet, 5 ml"
          className={inputClass}
          autoComplete="off"
        />
      </div>
      <div>
        <label htmlFor="med-start" className="font-medium">
          {repeat === 'once' ? 'Date' : 'Start date'}
        </label>
        <input
          id="med-start"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className={inputClass}
        />
      </div>
      <fieldset>
        <legend className="font-medium">Repeats</legend>
        <div className="mt-1 flex flex-wrap gap-x-6 gap-y-2">
          {(
            [
              ['once', 'Just once'],
              ['daily', 'Every day'],
              ['weekly', 'Once a week'],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2">
              <input
                type="radio"
                name="repeat"
                value={value}
                checked={repeat === value}
                onChange={() => setRepeat(value)}
                className="h-4 w-4 accent-blue-700"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {repeat !== 'once' && (
        <div>
          <label htmlFor="med-end" className="font-medium">
            End date{' '}
            <span className="font-normal text-slate-700">(optional)</span>
          </label>
          <input
            id="med-end"
            type="date"
            value={endDate}
            min={startDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={inputClass}
          />
        </div>
      )}
      {startDate && (
        <p className="text-sm text-slate-700">
          {describeSchedule({
            id: '',
            name: '',
            dose: '',
            times: [],
            repeat,
            startDate,
            ...(repeat !== 'once' && endDate ? { endDate } : {}),
          })}
        </p>
      )}
      <div>
        <label htmlFor="med-time" className="font-medium">
          Time
        </label>
        <div className="flex gap-2">
          <input
            id="med-time"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={inputClass}
          />
          <button
            type="button"
            onClick={addTime}
            className={`${secondaryButton} mt-1 shrink-0`}
          >
            Add time
          </button>
        </div>
        {times.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2" aria-label="Times added">
            {times.map((t) => (
              <li
                key={t}
                className="flex items-center gap-1 rounded-full bg-slate-100 py-1 pr-1 pl-3 text-sm"
              >
                {formatTime(t)}
                <button
                  type="button"
                  onClick={() =>
                    setTimes((prev) => prev.filter((x) => x !== t))
                  }
                  className="rounded-full px-2 hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-blue-700"
                  aria-label={`Remove ${formatTime(t)}`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && (
        <p role="alert" className="font-medium text-red-700">
          {error}
        </p>
      )}
      <button type="submit" className={`${primaryButton} w-full`}>
        Add medication
      </button>
    </form>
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
