import type { DoseLog, Medication } from './schedule';

const MEDICATIONS_KEY = 'sms.medications';
const LOG_KEY = 'sms.doseLog';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable (private mode, blocked); the app still works for this visit.
  }
}

export const loadMedications = () => read<Medication[]>(MEDICATIONS_KEY, []);
export const saveMedications = (meds: Medication[]) =>
  write(MEDICATIONS_KEY, meds);
export const loadLog = () => read<DoseLog>(LOG_KEY, {});
export const saveLog = (log: DoseLog) => write(LOG_KEY, log);
