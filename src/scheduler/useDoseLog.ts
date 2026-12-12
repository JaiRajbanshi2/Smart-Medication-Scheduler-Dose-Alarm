import { useEffect, useState } from 'react';
import type { DoseLog, DoseStatus } from './schedule';
import { loadLog, saveLog } from './storage';

/**
 * Taken/skipped status of each dose, saved in this browser.
 * Home and /today both use this, so they always show the same ticks.
 */
export function useDoseLog() {
  const [log, setLog] = useState<DoseLog>(loadLog);

  useEffect(() => saveLog(log), [log]);

  function setStatus(day: string, key: string, status: DoseStatus | null) {
    setLog((prev) => {
      const dayLog = { ...(prev[day] ?? {}) };
      if (status) dayLog[key] = status;
      else delete dayLog[key];
      return { ...prev, [day]: dayLog };
    });
  }

  return { log, setStatus };
}
