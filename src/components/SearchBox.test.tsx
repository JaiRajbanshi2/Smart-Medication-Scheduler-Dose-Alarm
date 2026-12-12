import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import MedicinesPage from '../pages/MedicinesPage';
import TodayPage from '../pages/TodayPage';
import { dateKey } from '../scheduler/schedule';
import { saveLog, saveMedications } from '../scheduler/storage';
import { matchesSearch } from './SearchBox';
import { settle } from '../test/settle';

test('matchesSearch ignores case and needs every word', () => {
  expect(matchesSearch('', 'Vitamin D')).toBe(true);
  expect(matchesSearch('vit', 'Vitamin D', '1 tablet')).toBe(true);
  expect(matchesSearch('TABLET', 'Vitamin D', '1 tablet')).toBe(true);
  expect(matchesSearch('vitamin tablet', 'Vitamin D', '1 tablet')).toBe(true);
  expect(matchesSearch('vitamin ml', 'Vitamin D', '1 tablet')).toBe(false);
});

test('Today page search filters the list and shows the count', async () => {
  localStorage.clear();
  // No start date means every day, so all four are due today.
  saveMedications([
    { id: 'a', name: 'Vitamin D', dose: '1 tablet', times: ['08:00'] },
    { id: 'b', name: 'Example Med A', dose: '5 ml', times: ['13:00'] },
    { id: 'c', name: 'Fish oil', dose: '2 capsules', times: ['09:30'] },
    { id: 'd', name: 'Example Med B', dose: '1 tablet', times: ['21:00'] },
  ]);
  saveLog({ [dateKey(new Date())]: { 'a@08:00': 'taken' } });
  render(
    <MemoryRouter>
      <TodayPage />
    </MemoryRouter>,
  );
  await settle();

  fireEvent.change(screen.getByLabelText('Search today’s medicines'), {
    target: { value: 'example' },
  });

  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  expect(screen.getByText('Showing 2 of 4')).toBeTruthy();
  // The taken summary still counts every medicine, not just the matches.
  expect(screen.getByTestId('taken-summary').textContent).toBe('1 of 4 taken');
});

test('Medicines page search filters by dose and shows a no-match message', async () => {
  localStorage.clear();
  saveMedications([
    { id: 'a', name: 'Vitamin D', dose: '1 tablet', times: ['08:00'] },
    { id: 'b', name: 'Cough syrup', dose: '5 ml', times: ['20:00'] },
  ]);
  render(<MedicinesPage />);
  await settle();
  const search = screen.getByLabelText('Search medicines');

  fireEvent.change(search, { target: { value: 'ml' } });
  expect(screen.getByRole('button', { name: 'Edit Cough syrup' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Edit Vitamin D' })).toBeNull();

  fireEvent.change(search, { target: { value: 'zzz' } });
  expect(screen.getByText('No medicines match “zzz”.')).toBeTruthy();
});
