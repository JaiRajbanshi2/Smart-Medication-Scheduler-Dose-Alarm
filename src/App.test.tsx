import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import App from './App';

beforeEach(() => localStorage.clear());

test('nav bar opens the medicines page and marks it as current', () => {
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );

  fireEvent.click(screen.getByRole('link', { name: 'Medicines' }));

  expect(
    screen.getByRole('heading', { level: 1, name: 'Medicines' }),
  ).toBeTruthy();
  expect(
    screen
      .getByRole('link', { name: 'Medicines' })
      .getAttribute('aria-current'),
  ).toBe('page');
  expect(screen.getByText(/For education only/)).toBeTruthy();
});
