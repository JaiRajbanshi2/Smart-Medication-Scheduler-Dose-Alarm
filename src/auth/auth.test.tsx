import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { signOutFake } from '../test/fakeApi';
import { settle } from '../test/settle';

beforeEach(() => localStorage.clear());

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

test.each(['/today', '/medicines'])(
  'signed out: %s sends you to the login page',
  async (path) => {
    signOutFake();
    renderAt(path);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sign in' }),
    ).toBeTruthy();
  },
);

test('signed out: Home asks you to sign in instead of showing the schedule', async () => {
  signOutFake();
  renderAt('/');
  await waitFor(() =>
    expect(
      screen.getByText('Sign in to see today’s doses and get dose alarms.'),
    ).toBeTruthy(),
  );
  expect(screen.queryByText(/Loading your medicines/)).toBeNull();
  expect(
    screen.getAllByRole('link', { name: 'Sign in' })[0]!.getAttribute('href'),
  ).toBe('/login');
});

test('signed in: shows your email and the page, and Sign out signs you out', async () => {
  renderAt('/today');
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Today' }),
  ).toBeTruthy();
  await settle();
  expect(screen.getByText('test@example.com')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull(),
  );
  expect(
    screen.getAllByRole('link', { name: 'Sign in' }).length,
  ).toBeGreaterThan(0);
});

test('the login page shows both steps and the disclaimer', async () => {
  signOutFake();
  renderAt('/login');
  expect(await screen.findByText('1. Show you’re a person')).toBeTruthy();
  expect(screen.getByText('2. Sign in with Google')).toBeTruthy();
  expect(
    screen.getByText(/use made-up example medicines only\. Not medical advice/),
  ).toBeTruthy();
});
