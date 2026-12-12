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
  const [loadError, setLoadError] = useState<{ day: string } | null>(null);
  const [saveError, setSaveError] = useState('');
  // Doses with a save in progress: no second change until the first finishes.
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    api
      .listDoses(day)
      .then((rows) => {
        if (cancelled) return;
        const doses: DayLog = {};
        for (const r of rows) doses[`${r.medicineId}@${r.time}`] = r.status;
        setLog({ day, doses });
        setLoadError(null);
      })
      .catch(() => {
        if (!cancelled) setLoadError({ day });
      });
    return () => {
      cancelled = true;
    };
  }, [day]);

  // Ignore a log (or error) that belongs to another day, e.g. just after midnight.
  const loaded = log?.day === day;
  const dayLog: DayLog = loaded ? log.doses : {};

  /**
   * Shows the change straight away, then saves it. If saving fails, the
   * change is undone and an error is shown, so the screen never claims a
   * dose was recorded when it wasn't. Ignored while that dose is still saving
   * or before today's doses have loaded.
   */
  async function setStatus(key: string, status: DoseStatus | null) {
    if (!loaded || saving.has(key)) return;
    const previous = dayLog[key];
    const apply = (value: DoseStatus | undefined) =>
      setLog((prev) => {
        const doses = { ...(prev?.day === day ? prev.doses : {}) };
        if (value) doses[key] = value;
        else delete doses[key];
        return { day, doses };
      });

    apply(status ?? undefined);
    setSaveError('');
    setSaving((prev) => new Set(prev).add(key));
    const { medicineId, time } = splitKey(key);
    try {
      if (status) await api.setDose({ medicineId, date: day, time, status });
      else await api.clearDose({ medicineId, date: day, time });
    } catch {
      apply(previous);
      setSaveError('Couldn’t save that change. Please try again.');
    } finally {
      setSaving((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }

  return {
    dayLog,
    setStatus,
    loaded,
    loadError: loadError?.day === day && !loaded,
    saveError,
    isSaving: (key: string) => saving.has(key),
  };
}
