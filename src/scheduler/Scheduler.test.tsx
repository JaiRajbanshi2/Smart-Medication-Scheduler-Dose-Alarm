import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import Scheduler from './Scheduler';
import { saveMedications } from './storage';
import { settle } from '../test/settle';

beforeEach(() => localStorage.clear());

async function renderScheduler() {
  render(
    <MemoryRouter>
      <Scheduler />
    </MemoryRouter>,
  );
  await settle();
}

test('shows saved medicines on today’s schedule', async () => {
  saveMedications([
    { id: 'm1', name: 'Vitamin D', dose: '1 tablet', times: ['23:59'] },
  ]);
  await renderScheduler();

  expect(
    screen.getByRole('button', { name: 'Mark Vitamin D at 11:59 PM as taken' }),
  ).toBeTruthy();
});

test('links to the medicines page when nothing is added yet', async () => {
  await renderScheduler();

  expect(
    screen.getByRole('link', { name: 'Add a medicine' }).getAttribute('href'),
  ).toBe('/medicines');
});

test('shows a loading message, then an error if the server can’t be reached', async () => {
  vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));
  render(
    <MemoryRouter>
      <Scheduler />
    </MemoryRouter>,
  );
  expect(screen.getByText('Loading your medicines…')).toBeTruthy();
  await settle();
  expect(
    screen.getByText('Couldn’t load your medicines. Please refresh the page.'),
  ).toBeTruthy();
});
