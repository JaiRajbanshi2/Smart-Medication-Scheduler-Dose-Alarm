import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import TodayPage from './TodayPage';
import { settle } from '../test/settle';
import type { DoseLog, Medication } from '../scheduler/schedule';
import { loadLog, saveLog, saveMedications } from '../scheduler/storage';

// Saturday 5 Dec 2026, 10:00 local time.
const TODAY = '2026-12-05';
const YESTERDAY = '2026-12-04';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date(2026, 11, 5, 10, 0));
});

afterEach(() => vi.useRealTimers());

async function setup(medications: Medication[], log: DoseLog = {}) {
  saveMedications(medications);
  saveLog(log);
  const result = render(
    <MemoryRouter>
      <TodayPage />
    </MemoryRouter>,
  );
  await settle();
  return result;
}

const vitaminD: Medication = {
  id: 'vit',
  name: 'Vitamin D',
  dose: '1 tablet',
  times: ['08:00', '20:00'],
  repeat: 'daily',
  startDate: '2026-12-01',
};

function listItems() {
  return within(
    screen.getByRole('list', { name: 'Today’s medicines' }),
  ).getAllByRole('listitem');
}

function checkbox(name: string) {
  return screen.getByRole('checkbox', { name }) as HTMLInputElement;
}

describe('which doses are listed', () => {
  test('follows each medicine’s schedule and sorts by time', async () => {
    await setup([
      vitaminD,
      // Weekly, started on a Saturday: due today.
      {
        id: 'wk',
        name: 'Weekly Med',
        dose: '1 tablet',
        times: ['09:00'],
        repeat: 'weekly',
        startDate: '2026-11-28',
      },
      // Weekly, started on a Friday: not due today.
      {
        id: 'fri',
        name: 'Friday Med',
        dose: '1 tablet',
        times: ['09:00'],
        repeat: 'weekly',
        startDate: '2026-11-27',
      },
      {
        id: 'once',
        name: 'One-off Med',
        dose: '5 ml',
        times: ['12:00'],
        repeat: 'once',
        startDate: TODAY,
      },
      {
        id: 'old',
        name: 'Ended Med',
        dose: '5 ml',
        times: ['07:00'],
        repeat: 'daily',
        startDate: '2026-11-01',
        endDate: YESTERDAY,
      },
      {
        id: 'new',
        name: 'Future Med',
        dose: '5 ml',
        times: ['07:00'],
        repeat: 'daily',
        startDate: '2026-12-06',
      },
    ]);

    const text = listItems().map((li) => li.textContent);
    expect(text).toHaveLength(4);
    expect(text[0]).toContain('8:00 AM');
    expect(text[0]).toContain('Vitamin D');
    expect(text[0]).toContain('1 tablet');
    expect(text[1]).toContain('Weekly Med');
    expect(text[2]).toContain('One-off Med');
    expect(text[3]).toContain('8:00 PM');
    expect(screen.queryByText(/Friday Med|Ended Med|Future Med/)).toBeNull();
  });

  test('shows no mock data', async () => {
    await setup([vitaminD]);
    expect(screen.queryByText(/Example Med|Fish oil/)).toBeNull();
  });
});

describe('ticking doses', () => {
  test('a tick is saved and still there after a refresh', async () => {
    const { unmount } = await setup([vitaminD]);
    fireEvent.click(checkbox('Taken: Vitamin D at 8:00 AM'));
    await settle();

    expect(loadLog()[TODAY]).toEqual({ 'vit@08:00': 'taken' });
    expect(screen.getByTestId('taken-summary').textContent).toBe(
      '1 of 2 taken',
    );

    // "Refresh": unmount and render again from saved data.
    unmount();
    render(
      <MemoryRouter>
        <TodayPage />
      </MemoryRouter>,
    );
    await settle();
    expect(checkbox('Taken: Vitamin D at 8:00 AM').checked).toBe(true);
    expect(checkbox('Taken: Vitamin D at 8:00 PM').checked).toBe(false);
  });

  test('unticking clears the saved tick', async () => {
    await setup([vitaminD], { [TODAY]: { 'vit@08:00': 'taken' } });
    fireEvent.click(checkbox('Taken: Vitamin D at 8:00 AM'));
    await settle();

    expect(checkbox('Taken: Vitamin D at 8:00 AM').checked).toBe(false);
    expect(loadLog()[TODAY]).toEqual({});
    expect(screen.getByTestId('taken-summary').textContent).toBe(
      '0 of 2 taken',
    );
  });
});

describe('a fresh checklist every day', () => {
  test('yesterday’s ticks are not shown today', async () => {
    await setup([vitaminD], { [YESTERDAY]: { 'vit@08:00': 'taken' } });
    expect(checkbox('Taken: Vitamin D at 8:00 AM').checked).toBe(false);
  });

  test('moves to the new day after midnight without a refresh', async () => {
    vi.setSystemTime(new Date(2026, 11, 5, 23, 59, 50));
    await setup([vitaminD], { [TODAY]: { 'vit@08:00': 'taken' } });
    expect(checkbox('Taken: Vitamin D at 8:00 AM').checked).toBe(true);

    act(() => vi.advanceTimersByTime(30_000));
    await settle();

    expect(checkbox('Taken: Vitamin D at 8:00 AM').checked).toBe(false);
    // Date format depends on the computer's language ("6 Dec" or "Dec 6").
    expect(screen.getByText(/6 Dec 2026|Dec 6, 2026/)).toBeTruthy();
  });
});

describe('shared with the Home page', () => {
  test('a dose marked Taken on Home is ticked here', async () => {
    await setup([vitaminD], { [TODAY]: { 'vit@20:00': 'taken' } });
    expect(checkbox('Taken: Vitamin D at 8:00 PM').checked).toBe(true);
  });

  test('a Skipped dose shows a label, is not counted, and can be ticked', async () => {
    await setup([vitaminD], { [TODAY]: { 'vit@08:00': 'skipped' } });
    expect(screen.getByText(/Skipped/)).toBeTruthy();
    expect(checkbox('Taken: Vitamin D at 8:00 AM').checked).toBe(false);
    expect(screen.getByTestId('taken-summary').textContent).toBe(
      '0 of 2 taken',
    );

    fireEvent.click(checkbox('Taken: Vitamin D at 8:00 AM'));
    await settle();
    expect(loadLog()[TODAY]).toEqual({ 'vit@08:00': 'taken' });
  });
});

describe('messages', () => {
  test('no medicines links to the Medicines page', async () => {
    await setup([]);
    expect(
      screen
        .getByRole('link', { name: 'Add one on the Medicines page' })
        .getAttribute('href'),
    ).toBe('/medicines');
  });

  test('medicines but nothing today', async () => {
    await setup([{ ...vitaminD, startDate: '2026-12-10' }]);
    expect(screen.getByText('Nothing scheduled for today.')).toBeTruthy();
  });

  test('a search with no matches says so', async () => {
    await setup([vitaminD]);
    fireEvent.change(screen.getByLabelText('Search today’s medicines'), {
      target: { value: 'zzz' },
    });
    await settle();
    expect(screen.getByText('No medicines match “zzz”.')).toBeTruthy();
  });

  test('a tick for a removed or changed time does not appear on another dose', async () => {
    await setup([vitaminD], {
      [TODAY]: { 'vit@07:00': 'taken', 'gone@08:00': 'taken' },
    });
    expect(checkbox('Taken: Vitamin D at 8:00 AM').checked).toBe(false);
    expect(screen.getByTestId('taken-summary').textContent).toBe(
      '0 of 2 taken',
    );
  });
});

describe('safety when the server is slow or failing', () => {
  test('if today’s ticks can’t load, no doses are shown as not taken', async () => {
    const real = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation((input, init) =>
      String(input).startsWith('/api/doses')
        ? Promise.reject(new TypeError('Failed to fetch'))
        : real(input, init),
    );
    await setup([vitaminD], { [TODAY]: { 'vit@08:00': 'taken' } });

    expect(
      screen.getByText('Couldn’t load today’s ticks. Please refresh the page.'),
    ).toBeTruthy();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryByTestId('taken-summary')).toBeNull();
  });

  test('a second tap while saving is ignored, and a failed save is undone', async () => {
    await setup([vitaminD]);
    const real = vi.mocked(fetch).getMockImplementation()!;
    let failSave: () => void = () => {};
    vi.mocked(fetch).mockImplementation((input, init) =>
      init?.method === 'PUT'
        ? new Promise((_, reject) => {
            failSave = () => reject(new TypeError('Failed to fetch'));
          })
        : real(input, init),
    );

    fireEvent.click(checkbox('Taken: Vitamin D at 8:00 AM'));
    // Shown straight away, but locked until the server answers.
    expect(checkbox('Taken: Vitamin D at 8:00 AM').checked).toBe(true);
    expect(checkbox('Taken: Vitamin D at 8:00 AM').disabled).toBe(true);
    fireEvent.click(checkbox('Taken: Vitamin D at 8:00 AM'));
    expect(
      vi.mocked(fetch).mock.calls.filter(([, i]) => i?.method === 'PUT').length,
    ).toBe(1);

    await act(async () => failSave());
    await settle();

    expect(checkbox('Taken: Vitamin D at 8:00 AM').checked).toBe(false);
    expect(checkbox('Taken: Vitamin D at 8:00 AM').disabled).toBe(false);
    expect(
      screen.getByText('Couldn’t save that change. Please try again.'),
    ).toBeTruthy();
    expect(loadLog()[TODAY] ?? {}).toEqual({});
  });
});
