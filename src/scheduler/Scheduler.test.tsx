import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import Scheduler from './Scheduler';
import { saveMedications } from './storage';

beforeEach(() => localStorage.clear());

function renderScheduler() {
  render(
    <MemoryRouter>
      <Scheduler />
    </MemoryRouter>,
  );
}

test('shows saved medicines on today’s schedule', () => {
  saveMedications([
    { id: 'm1', name: 'Vitamin D', dose: '1 tablet', times: ['23:59'] },
  ]);
  renderScheduler();

  expect(
    screen.getByRole('button', { name: 'Mark Vitamin D at 11:59 PM as taken' }),
  ).toBeTruthy();
});

test('links to the medicines page when nothing is added yet', () => {
  renderScheduler();

  expect(
    screen.getByRole('link', { name: 'Add a medicine' }).getAttribute('href'),
  ).toBe('/medicines');
});
