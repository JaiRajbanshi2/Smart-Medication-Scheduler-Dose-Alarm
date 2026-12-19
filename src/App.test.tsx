import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import App from './App';
import { settle } from './test/settle';

beforeEach(() => localStorage.clear());

test('nav bar opens the medicines page and marks it as current', async () => {
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );

  fireEvent.click(screen.getByRole('link', { name: 'Medicines' }));

  // The page first checks you're signed in, then shows.
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Medicines' }),
  ).toBeTruthy();
  await settle();
  expect(
    screen
      .getByRole('link', { name: 'Medicines' })
      .getAttribute('aria-current'),
  ).toBe('page');
  expect(screen.getByText(/For education only/)).toBeTruthy();
});
