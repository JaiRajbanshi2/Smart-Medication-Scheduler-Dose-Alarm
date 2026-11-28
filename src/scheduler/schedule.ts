export type Medication = {
  id: string;
  name: string;
  dose: string;
  times: string[]; // "HH:MM", 24-hour
  // Optional so medications saved before these fields existed still load (as daily, from any date).
  repeat?: Repeat;
  startDate?: string; // "YYYY-MM-DD"; weekly doses fall on this date's weekday
  endDate?: string; // "YYYY-MM-DD", inclusive; no end date means it repeats until removed
};

export type Repeat = 'once' | 'daily' | 'weekly';

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/** "YYYY-MM-DD" -> local Date at midnight. */
export function parseDateKey(key: string): Date {
  const [y = 0, m = 1, d = 1] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Whether a medication has doses on the given day ("YYYY-MM-DD"). */
export function isScheduledOn(medication: Medication, day: string): boolean {
  const { startDate, endDate, repeat = 'daily' } = medication;
  if (!startDate) return true;
  if (repeat === 'once') return day === startDate;
  if (day < startDate) return false;
  if (endDate && day > endDate) return false;
  if (repeat === 'daily') return true;
  return parseDateKey(day).getDay() === parseDateKey(startDate).getDay();
}

/** e.g. "Once on 28 Nov 2026", "Every Saturday from 28 Nov 2026 until 31 Dec 2026" */
export function describeSchedule(medication: Medication): string {
  const { startDate, endDate, repeat = 'daily' } = medication;
  if (!startDate) return 'Every day';
  const start = parseDateKey(startDate);
  if (repeat === 'once') return `Once on ${formatDate(start)}`;
  const every =
    repeat === 'weekly' ? `Every ${WEEKDAYS[start.getDay()]}` : 'Every day';
  const until = endDate ? ` until ${formatDate(parseDateKey(endDate))}` : '';
  return `${every} from ${formatDate(start)}${until}`;
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export type DoseStatus = 'taken' | 'skipped';

/** Status of each dose for one day, keyed by `${medicationId}@${time}`. */
export type DayLog = Record<string, DoseStatus>;

/** All logged days, keyed by local date "YYYY-MM-DD". */
export type DoseLog = Record<string, DayLog>;

export type ScheduledDose = {
  key: string;
  medication: Medication;
  time: string;
};

export function doseKey(medicationId: string, time: string): string {
  return `${medicationId}@${time}`;
}

export function dateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function timeOfDay(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/** Every dose scheduled on the given day ("YYYY-MM-DD"), earliest first. */
export function dosesForDay(
  medications: Medication[],
  day: string,
): ScheduledDose[] {
  return medications
    .filter((medication) => isScheduledOn(medication, day))
    .flatMap((medication) =>
      medication.times.map((time) => ({
        key: doseKey(medication.id, time),
        medication,
        time,
      })),
    )
    .sort(
      (a, b) =>
        a.time.localeCompare(b.time) ||
        a.medication.name.localeCompare(b.medication.name),
    );
}

/** "08:30" -> "8:30 AM" */
export function formatTime(time: string): string {
  const [h = '0', m = '00'] = time.split(':');
  const hour = Number(h);
  const suffix = hour < 12 ? 'AM' : 'PM';
  return `${hour % 12 || 12}:${m} ${suffix}`;
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
