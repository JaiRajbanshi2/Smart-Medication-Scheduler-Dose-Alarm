import { useState } from 'react';
import {
  dateKey,
  describeSchedule,
  formatTime,
  newId,
  type Medication,
  type Repeat,
} from './schedule';
import { inputClass, primaryButton, secondaryButton } from './ui';

type Props = {
  /** The medication being edited; leave out to add a new one. */
  initial?: Medication;
  submitLabel: string;
  /** May be async; if it throws, the form keeps its values and shows the error. */
  onSubmit: (med: Medication) => void | Promise<void>;
  onCancel?: () => void;
};

export default function MedicationForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [dose, setDose] = useState(initial?.dose ?? '');
  // When editing, the existing times are already in the list, so start the picker empty.
  const [time, setTime] = useState(initial ? '' : '08:00');
  const [times, setTimes] = useState<string[]>(initial?.times ?? []);
  const [startDate, setStartDate] = useState(
    () => initial?.startDate ?? dateKey(new Date()),
  );
  const [repeat, setRepeat] = useState<Repeat>(initial?.repeat ?? 'daily');
  const [endDate, setEndDate] = useState(initial?.endDate ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function addTime() {
    if (time && !times.includes(time))
      setTimes((prev) => [...prev, time].sort());
  }

  async function handleSubmit() {
    if (saving) return;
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
    setSaving(true);
    setError('');
    try {
      await onSubmit({
        // New medicines get their real id from the server.
        id: initial?.id ?? newId(),
        name: name.trim(),
        dose: dose.trim(),
        times: allTimes,
        repeat,
        startDate,
        ...(hasEnd ? { endDate } : {}),
      });
    } catch (err) {
      // Keep what was typed so nothing is lost.
      setError(
        err instanceof Error ? err.message : 'Couldn’t save. Please try again.',
      );
      setSaving(false);
      return;
    }
    setSaving(false);
    if (!initial) {
      setName('');
      setDose('');
      setTimes([]);
      setEndDate('');
    }
    setError('');
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void handleSubmit();
      }}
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
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={saving}
          aria-disabled={saving}
          className={`${primaryButton} flex-1 disabled:opacity-60`}
        >
          {saving ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className={secondaryButton}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
