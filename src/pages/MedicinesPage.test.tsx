import { fireEvent, render, screen } from '@testing-library/react';
import MedicinesPage from './MedicinesPage';
import { loadMedications } from '../scheduler/storage';

beforeEach(() => localStorage.clear());

function addMedicine(name: string, dose: string) {
  fireEvent.change(screen.getByLabelText('Medication name'), {
    target: { value: name },
  });
  fireEvent.change(screen.getByLabelText('Dose'), { target: { value: dose } });
  fireEvent.click(screen.getByRole('button', { name: 'Add medicine' }));
}

test('adds a medicine and saves it', () => {
  render(<MedicinesPage />);
  addMedicine('Vitamin D', '1 tablet');

  expect(screen.getByRole('button', { name: 'Edit Vitamin D' })).toBeTruthy();
  expect(loadMedications().map((m) => m.name)).toEqual(['Vitamin D']);
});

test('edits a medicine', () => {
  render(<MedicinesPage />);
  addMedicine('Vitamin D', '1 tablet');

  fireEvent.click(screen.getByRole('button', { name: 'Edit Vitamin D' }));
  expect(screen.getByRole('heading', { name: 'Edit Vitamin D' })).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Dose'), {
    target: { value: '2 tablets' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(loadMedications()[0]?.dose).toBe('2 tablets');
  expect(screen.getByRole('heading', { name: 'Add a medicine' })).toBeTruthy();
});

test('removes a medicine', () => {
  render(<MedicinesPage />);
  addMedicine('Vitamin D', '1 tablet');

  fireEvent.click(screen.getByRole('button', { name: 'Remove Vitamin D' }));

  expect(screen.getByText('No medicines added yet.')).toBeTruthy();
  expect(loadMedications()).toEqual([]);
});
