import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import Scheduler from './Scheduler';
import TodayPage from '../pages/TodayPage';
import { dosesForDay, isScheduledOn, type Medication } from './schedule';
import { loadLog, loadMedications, saveMedications } from './storage';
import { settle } from '../test/settle';

// Saturday 5 Dec 2026, 07:00 local time (before any dose so Home shows buttons).
const TODAY = '2026-12-05';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date(2026, 11, 5, 7, 0));
});

afterEach(() => vi.useRealTimers());

const weekly: Medication = {
  id: 'wk',
  name: 'Weekly Med',
  dose: '1 tablet',
  times: ['09:00'],
  repeat: 'weekly',
  startDate: '2026-11-28', // Saturday
};

describe('schedule edge cases', () => {
  test('weekly with an end date stops after it, and includes the end date', () => {
    const med = { ...weekly, endDate: TODAY };
    expect(isScheduledOn(med, TODAY)).toBe(true);
    expect(isScheduledOn(med, '2026-12-12')).toBe(false);
  });

  test('daily with end date equal to today is still listed today', () => {
    const med: Medication = { ...weekly, repeat: 'daily', endDate: TODAY };
    expect(dosesForDay([med], TODAY)).toHaveLength(1);
    expect(dosesForDay([med], '2026-12-06')).toHaveLength(0);
  });

  test('a just-once medicine on another date is not listed today', () => {
    const med: Medication = {
      ...weekly,
      repeat: 'once',
      startDate: '2026-12-04',
    };
    expect(dosesForDay([med], TODAY)).toHaveLength(0);
  });

  test('two medicines at the same time both appear, sorted by name', () => {
    const a: Medication = { ...weekly, id: 'a', name: 'Zinc', repeat: 'daily' };
    const b: Medication = {
      ...weekly,
      id: 'b',
      name: 'Aspirin',
      repeat: 'daily',
    };
    const doses = dosesForDay([a, b], TODAY);
    expect(doses.map((d) => d.key)).toEqual(['b@09:00', 'a@09:00']);
  });
});

describe('storage with bad data', () => {
  test('corrupted JSON falls back to empty values', () => {
    localStorage.setItem('sms.doseLog', '{not json');
    localStorage.setItem('sms.medications', 'oops');
    expect(loadLog()).toEqual({});
    expect(loadMedications()).toEqual([]);
  });

  test('/today still renders when the dose log is corrupted', async () => {
    saveMedications([{ ...weekly, repeat: 'daily' }]);
    localStorage.setItem('sms.doseLog', '{not json');
    render(
      <MemoryRouter>
        <TodayPage />
      </MemoryRouter>,
    );
    await settle();
    expect(screen.getByText('0 of 1 taken')).toBeTruthy();
  });
});

describe('Home and /today share ticks', () => {
  test('a dose ticked on /today shows as Taken with Undo on Home', async () => {
    saveMedications([{ ...weekly, repeat: 'daily' }]);
    const today = render(
      <MemoryRouter>
        <TodayPage />
      </MemoryRouter>,
    );
    await settle();
    fireEvent.click(
      screen.getByRole('checkbox', { name: /Weekly Med at 9:00 AM/ }),
    );
    await settle();
    expect(loadLog()[TODAY]).toEqual({ 'wk@09:00': 'taken' });
    today.unmount();

    render(
      <MemoryRouter>
        <Scheduler />
      </MemoryRouter>,
    );
    await settle();
    expect(
      screen.getByRole('button', { name: 'Undo Weekly Med at 9:00 AM' }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'Undo Weekly Med at 9:00 AM' }),
    );
    await settle();
    expect(loadLog()[TODAY]).toEqual({});
  });

  test('two medicines at the same time are ticked independently', async () => {
    saveMedications([
      { ...weekly, id: 'a', name: 'Zinc', repeat: 'daily' },
      { ...weekly, id: 'b', name: 'Aspirin', repeat: 'daily' },
    ]);
    render(
      <MemoryRouter>
        <TodayPage />
      </MemoryRouter>,
    );
    await settle();
    const list = screen.getByRole('list', { name: 'Today’s medicines' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    fireEvent.click(screen.getByRole('checkbox', { name: /Zinc at 9:00 AM/ }));
    await settle();
    expect(
      (
        screen.getByRole('checkbox', {
          name: /Aspirin at 9:00 AM/,
        }) as HTMLInputElement
      ).checked,
    ).toBe(false);
    expect(screen.getByText('1 of 2 taken')).toBeTruthy();
  });
});

describe('storage with valid JSON of the wrong shape', () => {
  test('/today renders when the dose log is the JSON value null', async () => {
    saveMedications([{ ...weekly, repeat: 'daily' }]);
    localStorage.setItem('sms.doseLog', 'null');
    render(
      <MemoryRouter>
        <TodayPage />
      </MemoryRouter>,
    );
    await settle();
    expect(screen.getByText('0 of 1 taken')).toBeTruthy();
  });
});
