// @vitest-environment node
import { doseInput, medicineInput } from '../lib/validation';

const valid = {
  name: 'Vitamin D',
  dose: '1 tablet',
  times: ['20:00', '08:00', '08:00'],
  repeat: 'daily',
  startDate: '2026-12-01',
};

describe('medicineInput', () => {
  test('accepts a valid medicine and sorts/dedupes its times', () => {
    const r = medicineInput.safeParse(valid);
    expect(r.success).toBe(true);
    expect(r.data?.times).toEqual(['08:00', '20:00']);
  });

  test.each([
    ['empty name', { name: '  ' }],
    ['name too long', { name: 'x'.repeat(101) }],
    ['no times', { times: [] }],
    ['bad time', { times: ['8am'] }],
    ['hour 24', { times: ['24:00'] }],
    ['unknown repeat', { repeat: 'monthly' }],
    ['bad date', { startDate: '01/12/2026' }],
    ['impossible date', { startDate: '2026-13-40' }],
    ['end before start', { endDate: '2026-11-30' }],
  ])('rejects %s', (_label, change) => {
    expect(medicineInput.safeParse({ ...valid, ...change }).success).toBe(
      false,
    );
  });

  test('allows an end date on or after the start date', () => {
    expect(
      medicineInput.safeParse({ ...valid, endDate: '2026-12-01' }).success,
    ).toBe(true);
  });
});

describe('doseInput', () => {
  const dose = {
    medicineId: '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
    date: '2026-12-12',
    time: '08:00',
    status: 'taken',
  };

  test('accepts a valid dose', () => {
    expect(doseInput.safeParse(dose).success).toBe(true);
  });

  test.each([
    ['bad medicine id', { medicineId: 'abc' }],
    ['unknown status', { status: 'missed' }],
    ['bad time', { time: '25:00' }],
  ])('rejects %s', (_label, change) => {
    expect(doseInput.safeParse({ ...dose, ...change }).success).toBe(false);
  });
});
