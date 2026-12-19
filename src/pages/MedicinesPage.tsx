import { useState } from 'react';
import { track } from '../analytics/analytics';
import SearchBox, { matchesSearch } from '../components/SearchBox';
import MedicationForm from '../scheduler/MedicationForm';
import { describeSchedule, formatTime } from '../scheduler/schedule';
import { dangerButton, secondaryButton } from '../scheduler/ui';
import { useMedications } from '../scheduler/useMedications';

export default function MedicinesPage() {
  const {
    medications,
    status,
    addMedication,
    updateMedication,
    removeMedication,
  } = useMedications();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState('');
  const editing = medications.find((med) => med.id === editingId);
  const [query, setQuery] = useState('');
  const shown = medications.filter((med) =>
    matchesSearch(query, med.name, med.dose),
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">Medicines</h1>
      <p className="mt-2 text-slate-700">
        Add, edit or remove your medicines. Use made-up example data only. Do
        not enter real medication information.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="form-heading">
          <h2 id="form-heading" className="text-xl font-semibold">
            {editing ? `Edit ${editing.name}` : 'Add a medicine'}
          </h2>
          <MedicationForm
            // A new key resets the form when switching between adding and editing.
            key={editing?.id ?? 'new'}
            initial={editing}
            submitLabel={editing ? 'Save changes' : 'Add medicine'}
            // The form waits for the save and shows any server error itself.
            onSubmit={async (med) => {
              if (editing) {
                await updateMedication(med);
                setEditingId(null);
              } else {
                await addMedication(med);
                track('medicine_added', { repeat: med.repeat ?? 'daily' });
              }
            }}
            onCancel={editing ? () => setEditingId(null) : undefined}
          />
        </section>

        <section aria-labelledby="list-heading">
          <h2 id="list-heading" className="text-xl font-semibold">
            Your medicines
          </h2>
          {medications.length > 0 && (
            <div className="mt-3">
              <SearchBox
                id="medicine-search"
                label="Search medicines"
                value={query}
                onChange={setQuery}
                resultCount={shown.length}
                totalCount={medications.length}
              />
            </div>
          )}
          {removeError && (
            <p role="alert" className="mt-3 font-medium text-red-700">
              {removeError}
            </p>
          )}
          {status === 'loading' ? (
            <p className="mt-3 text-slate-700">Loading your medicines…</p>
          ) : status === 'error' ? (
            <p role="alert" className="mt-3 font-medium text-red-700">
              Couldn’t load your medicines. Please refresh the page.
            </p>
          ) : medications.length === 0 ? (
            <p className="mt-3 text-slate-700">No medicines added yet.</p>
          ) : shown.length === 0 ? (
            <p className="mt-3 text-slate-700">No medicines match “{query}”.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {shown.map((med) => (
                <li
                  key={med.id}
                  className={`rounded-xl border bg-white p-4 ${
                    med.id === editingId
                      ? 'border-blue-700'
                      : 'border-slate-200'
                  }`}
                >
                  <p>
                    <span className="font-semibold">{med.name}</span>{' '}
                    <span className="text-slate-700">
                      · {med.dose} · {med.times.map(formatTime).join(', ')}
                    </span>
                  </p>
                  <p className="text-sm text-slate-700">
                    {describeSchedule(med)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(med.id)}
                      className={secondaryButton}
                      aria-label={`Edit ${med.name}`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        setRemoveError('');
                        try {
                          await removeMedication(med.id);
                          track('medicine_removed');
                          if (med.id === editingId) setEditingId(null);
                        } catch (error) {
                          setRemoveError(
                            error instanceof Error
                              ? error.message
                              : 'Couldn’t remove that medicine.',
                          );
                        }
                      }}
                      className={dangerButton}
                      aria-label={`Remove ${med.name}`}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
