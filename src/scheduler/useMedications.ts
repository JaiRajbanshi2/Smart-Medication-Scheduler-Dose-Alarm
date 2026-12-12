import { useEffect, useState } from 'react';
import * as api from '../api/client';
import type { Medication } from './schedule';

export type LoadStatus = 'loading' | 'ready' | 'error';

/** The signed-in user's medicines, loaded from and saved to the server. */
export function useMedications() {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [status, setStatus] = useState<LoadStatus>('loading');

  useEffect(() => {
    let cancelled = false;
    api
      .listMedicines()
      .then((rows) => {
        if (cancelled) return;
        setMedications(rows);
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // These wait for the server, so the screen only shows what was really saved.
  // They throw an ApiError (with a readable message) if saving fails.
  return {
    medications,
    status,
    addMedication: async (med: Medication) => {
      const saved = await api.createMedicine(med);
      setMedications((prev) => [...prev, saved]);
    },
    updateMedication: async (med: Medication) => {
      const saved = await api.updateMedicine(med);
      setMedications((prev) =>
        prev.map((m) => (m.id === saved.id ? saved : m)),
      );
    },
    removeMedication: async (id: string) => {
      await api.deleteMedicine(id);
      setMedications((prev) => prev.filter((m) => m.id !== id));
    },
  };
}
