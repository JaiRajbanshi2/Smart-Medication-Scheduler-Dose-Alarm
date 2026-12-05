import { useState } from 'react';
import SearchBox, { matchesSearch } from '../components/SearchBox';
import { mockMedicines, type TodayMedicine } from '../mocks/medicines';
import { formatDate, formatTime } from '../scheduler/schedule';

type Props = {
  /** Defaults to the mock data; tests can pass their own list. */
  initialMedicines?: TodayMedicine[];
};

export default function TodayPage({ initialMedicines = mockMedicines }: Props) {
  const [medicines, setMedicines] = useState(() =>
    [...initialMedicines].sort((a, b) => a.time.localeCompare(b.time)),
  );
  const takenCount = medicines.filter((med) => med.taken).length;
  const [query, setQuery] = useState('');
  const shown = medicines.filter((med) =>
    matchesSearch(query, med.name, med.dose),
  );

  function toggleTaken(id: string) {
    setMedicines((prev) =>
      prev.map((med) => (med.id === id ? { ...med, taken: !med.taken } : med)),
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">Today</h1>
      <p className="mt-2 text-slate-700">{formatDate(new Date())}</p>
      <p className="mt-1 text-sm text-slate-700">
        Example data only. Changes are not saved.
      </p>

      <p
        className="mt-6 text-lg font-semibold"
        aria-live="polite"
        data-testid="taken-summary"
      >
        {takenCount} of {medicines.length} taken
      </p>

      {medicines.length > 0 && (
        <div className="mt-4">
          <SearchBox
            id="today-search"
            label="Search today’s medicines"
            value={query}
            onChange={setQuery}
            resultCount={shown.length}
            totalCount={medicines.length}
          />
        </div>
      )}

      {medicines.length === 0 ? (
        <p className="mt-4 text-slate-700">No medicines for today.</p>
      ) : shown.length === 0 ? (
        <p className="mt-4 text-slate-700">No medicines match “{query}”.</p>
      ) : (
        <ul className="mt-4 space-y-3" aria-label="Today’s medicines">
          {shown.map((med) => {
            const checkboxId = `taken-${med.id}`;
            return (
              <li
                key={med.id}
                className={`flex items-center justify-between gap-4 rounded-xl border p-4 ${
                  med.taken
                    ? 'border-green-700 bg-green-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <p>
                    <span className="font-semibold">
                      {formatTime(med.time)}
                    </span>{' '}
                    {med.name}
                  </p>
                  <p className="text-sm text-slate-700">{med.dose}</p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id={checkboxId}
                    type="checkbox"
                    checked={med.taken}
                    onChange={() => toggleTaken(med.id)}
                    className="h-5 w-5 accent-green-700"
                  />
                  {/* Visible "Taken" text; screen readers also hear which medicine. */}
                  <label htmlFor={checkboxId} className="font-medium">
                    Taken
                    <span className="sr-only">
                      : {med.name} at {formatTime(med.time)}
                    </span>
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
