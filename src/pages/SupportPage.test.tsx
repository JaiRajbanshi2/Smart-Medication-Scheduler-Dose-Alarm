import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { settle } from '../test/settle';

beforeEach(() => localStorage.clear());

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

test('shows the test-mode notice, says nothing is unlocked, and offers checkout', async () => {
  renderAt('/support');
  expect(
    await screen.findByRole('heading', {
      level: 1,
      name: 'Support the project',
    }),
  ).toBeTruthy();
  await settle();
  expect(screen.getByText(/TEST MODE: no real money is charged/)).toBeTruthy();
  expect(screen.getByText(/free for everyone, always/)).toBeTruthy();
  expect(
    screen.getByRole('button', { name: 'Become a supporter (test mode)' }),
  ).toBeTruthy();
});

test('after cancelling, says nothing was charged', async () => {
  renderAt('/support?status=cancelled');
  expect(
    await screen.findByText('Payment cancelled, nothing was charged.'),
  ).toBeTruthy();
});
