import { fireEvent, render, screen } from '@testing-library/react';
import MedicinesPage from './MedicinesPage';
import { loadMedications } from '../scheduler/storage';
import { settle } from '../test/settle';

beforeEach(() => localStorage.clear());

async function addMedicine(name: string, dose: string) {
  fireEvent.change(screen.getByLabelText('Medication name'), {
    target: { value: name },
  });
  fireEvent.change(screen.getByLabelText('Dose'), { target: { value: dose } });
  fireEvent.click(screen.getByRole('button', { name: 'Add medicine' }));
  await settle();
}

async function renderPage() {
  render(<MedicinesPage />);
  await settle();
}

test('adds a medicine and saves it', async () => {
  await renderPage();
  await addMedicine('Vitamin D', '1 tablet');

  expect(screen.getByRole('button', { name: 'Edit Vitamin D' })).toBeTruthy();
  expect(loadMedications().map((m) => m.name)).toEqual(['Vitamin D']);
});

test('edits a medicine', async () => {
  await renderPage();
  await addMedicine('Vitamin D', '1 tablet');

  fireEvent.click(screen.getByRole('button', { name: 'Edit Vitamin D' }));
  expect(screen.getByRole('heading', { name: 'Edit Vitamin D' })).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Dose'), {
    target: { value: '2 tablets' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await settle();

  expect(loadMedications()[0]?.dose).toBe('2 tablets');
  expect(screen.getByRole('heading', { name: 'Add a medicine' })).toBeTruthy();
});

test('removes a medicine', async () => {
  await renderPage();
  await addMedicine('Vitamin D', '1 tablet');

  fireEvent.click(screen.getByRole('button', { name: 'Remove Vitamin D' }));
  await settle();

  expect(screen.getByText('No medicines added yet.')).toBeTruthy();
  expect(loadMedications()).toEqual([]);
});

test('a failed save keeps what was typed and shows the server’s message', async () => {
  await renderPage();
  vi.mocked(fetch).mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        error: 'Invalid input',
        fields: [{ field: 'name', message: 'Name is required' }],
      }),
      { status: 400, headers: { 'content-type': 'application/json' } },
    ),
  );
  await addMedicine('Vitamin D', '1 tablet');

  expect(screen.getByRole('alert').textContent).toBe('Name is required');
  expect(
    (screen.getByLabelText('Medication name') as HTMLInputElement).value,
  ).toBe('Vitamin D');
  expect(loadMedications()).toEqual([]);
});
