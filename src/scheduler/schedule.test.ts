import { isScheduledOn, type Medication } from './schedule';

const base: Medication = {
  id: '1',
  name: 'Test',
  dose: '1 tablet',
  times: ['08:00'],
  startDate: '2026-11-28', // a Saturday
};

test('daily medications show every day from the start date', () => {
  const med = { ...base, repeat: 'daily' } as const;
  expect(isScheduledOn(med, '2026-11-27')).toBe(false);
  expect(isScheduledOn(med, '2026-11-28')).toBe(true);
  expect(isScheduledOn(med, '2026-11-29')).toBe(true);
});

test('just-once medications show only on their date', () => {
  const med = { ...base, repeat: 'once', endDate: '2026-12-31' } as const;
  expect(isScheduledOn(med, '2026-11-28')).toBe(true);
  expect(isScheduledOn(med, '2026-11-29')).toBe(false);
  expect(isScheduledOn(med, '2026-12-05')).toBe(false);
});

test('repeating medications stop after the end date', () => {
  const med = { ...base, repeat: 'weekly', endDate: '2026-12-05' } as const;
  expect(isScheduledOn(med, '2026-12-05')).toBe(true);
  expect(isScheduledOn(med, '2026-12-12')).toBe(false);
});

test('weekly medications show only on the start date’s weekday', () => {
  const med = { ...base, repeat: 'weekly' } as const;
  expect(isScheduledOn(med, '2026-11-28')).toBe(true);
  expect(isScheduledOn(med, '2026-11-29')).toBe(false);
  expect(isScheduledOn(med, '2026-12-05')).toBe(true);
  expect(isScheduledOn(med, '2026-11-21')).toBe(false);
});
