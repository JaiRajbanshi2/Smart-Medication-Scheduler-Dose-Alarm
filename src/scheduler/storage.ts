import type { DoseLog, Medication } from './schedule';

const MEDICATIONS_KEY = 'sms.medications';
const LOG_KEY = 'sms.doseLog';

/** Reads saved JSON; falls back if it's missing, unreadable or the wrong shape. */
function read<T>(
  key: string,
  fallback: T,
  isValid: (value: unknown) => boolean,
): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const value: unknown = JSON.parse(raw);
    return isValid(value) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

const isPlainObject = (value: unknown) =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable (private mode, blocked); the app still works for this visit.
  }
}

export const loadMedications = () =>
  read<Medication[]>(MEDICATIONS_KEY, [], Array.isArray);
export const saveMedications = (meds: Medication[]) =>
  write(MEDICATIONS_KEY, meds);
export const loadLog = () => read<DoseLog>(LOG_KEY, {}, isPlainObject);
export const saveLog = (log: DoseLog) => write(LOG_KEY, log);
