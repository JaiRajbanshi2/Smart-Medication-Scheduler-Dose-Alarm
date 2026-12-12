import { useEffect, useState } from 'react';
import * as api from '../api/client';
import type { DayLog, DoseStatus } from './schedule';

/** Splits a dose key `${medicineId}@${time}` back into its parts. */
function splitKey(key: string) {
  const at = key.lastIndexOf('@');
  return { medicineId: key.slice(0, at), time: key.slice(at + 1) };
}

/**
 * Taken/skipped status of each dose on `day`, saved on the server.
 * Home and /today both use this, so they always show the same ticks.
 */
export function useDoseLog(day: string) {
  const [log, setLog] = useState<{ day: string; doses: DayLog } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .listDoses(day)
      .then((rows) => {
        if (cancelled) return;
        const doses: DayLog = {};
        for (const r of rows) doses[`${r.medicineId}@${r.time}`] = r.status;
        setLog({ day, doses });
      })
      .catch(() => {
        if (!cancelled) setError('Couldn’t load today’s doses.');
      });
    return () => {
      cancelled = true;
    };
  }, [day]);

  // Ignore a log that belongs to another day (e.g. just after midnight).
  const dayLog: DayLog = log?.day === day ? log.doses : {};

  /**
   * Shows the change straight away, then saves it. If saving fails, the
   * change is undone and an error is shown, so the screen never claims a
   * dose was recorded when it wasn't.
   */
  async function setStatus(key: string, status: DoseStatus | null) {
    const previous = dayLog[key];
    const apply = (value: DoseStatus | undefined) =>
      setLog((prev) => {
        const doses = { ...(prev?.day === day ? prev.doses : {}) };
        if (value) doses[key] = value;
        else delete doses[key];
        return { day, doses };
      });

    apply(status ?? undefined);
    setError('');
    const { medicineId, time } = splitKey(key);
    try {
      if (status) await api.setDose({ medicineId, date: day, time, status });
      else await api.clearDose({ medicineId, date: day, time });
    } catch {
      apply(previous);
      setError('Couldn’t save that change. Please try again.');
    }
  }

  return { dayLog, setStatus, error, loaded: log?.day === day };
}
