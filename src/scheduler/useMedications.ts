import { useEffect, useState } from 'react';
import type { Medication } from './schedule';
import { loadMedications, saveMedications } from './storage';

/** Medications saved in this browser; each page loads them when it opens. */
export function useMedications() {
  const [medications, setMedications] = useState<Medication[]>(loadMedications);

  useEffect(() => saveMedications(medications), [medications]);

  return {
    medications,
    addMedication: (med: Medication) =>
      setMedications((prev) => [...prev, med]),
    updateMedication: (med: Medication) =>
      setMedications((prev) => prev.map((m) => (m.id === med.id ? med : m))),
    removeMedication: (id: string) =>
      setMedications((prev) => prev.filter((m) => m.id !== id)),
  };
}
