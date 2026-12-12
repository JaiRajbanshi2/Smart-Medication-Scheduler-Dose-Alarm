import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import App from '../App';
import AboutPage from './AboutPage';

function renderAbout() {
  render(
    <MemoryRouter>
      <AboutPage />
    </MemoryRouter>,
  );
}

test('explains what the app is, that it is a learning project and that data is fake', () => {
  renderAbout();

  expect(screen.getByRole('heading', { level: 1, name: 'About' })).toBeTruthy();
  expect(
    screen.getByRole('heading', { name: 'What this app is' }),
  ).toBeTruthy();
  expect(
    screen.getByRole('heading', { name: 'A learning project' }),
  ).toBeTruthy();
  expect(
    screen.getByRole('heading', { name: 'All data is fake' }),
  ).toBeTruthy();
  expect(screen.getByText(/made-up example medicines/)).toBeTruthy();
});

test('shows the disclaimer word for word', () => {
  renderAbout();
  expect(
    screen.getByText(
      'For education only. Not medical advice. In an emergency, call your local emergency number.',
    ),
  ).toBeTruthy();
});

test('links to the Medicines and Today pages', () => {
  renderAbout();
  expect(
    screen.getByRole('link', { name: 'Medicines' }).getAttribute('href'),
  ).toBe('/medicines');
  expect(screen.getByRole('link', { name: 'Today' }).getAttribute('href')).toBe(
    '/today',
  );
});

test('the nav bar opens the About page and marks it as current', () => {
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('link', { name: 'About' }));

  expect(screen.getByRole('heading', { level: 1, name: 'About' })).toBeTruthy();
  expect(
    screen.getByRole('link', { name: 'About' }).getAttribute('aria-current'),
  ).toBe('page');
});

test('has exactly one h1 and every section is an h2 that labels its region', () => {
  renderAbout();
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  const h2s = screen
    .getAllByRole('heading', { level: 2 })
    .map((h) => h.textContent);
  expect(h2s).toEqual([
    'What this app is',
    'A learning project',
    'All data is fake',
    'Disclaimer',
  ]);
  for (const name of h2s) {
    expect(screen.getByRole('region', { name: name ?? '' })).toBeTruthy();
  }
});

test('does not read as medical advice', () => {
  const { container } = render(
    <MemoryRouter>
      <AboutPage />
    </MemoryRouter>,
  );
  const text = container.textContent ?? '';
  expect(text).toMatch(/not a medical device/);
  expect(text).not.toMatch(
    /\b(you should take|recommended dose|diagnos|safe to take|consult us)\b/i,
  );
});

test('on /about only About is current, and the footer disclaimer still shows', () => {
  render(
    <MemoryRouter initialEntries={['/about']}>
      <App />
    </MemoryRouter>,
  );
  const nav = screen.getByRole('navigation', { name: 'Main' });
  expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  expect(
    screen.getByRole('link', { name: 'Home' }).getAttribute('aria-current'),
  ).toBeNull();
  const footer = screen.getByRole('contentinfo');
  expect(footer.textContent).toContain(
    'For education only. Not medical advice. In an emergency, call your local emergency number.',
  );
});

test('clicking the Medicines link on the About page navigates there', () => {
  render(
    <MemoryRouter initialEntries={['/about']}>
      <App />
    </MemoryRouter>,
  );
  const main = screen.getByRole('main');
  const link = Array.from(main.querySelectorAll('a')).find(
    (a) => a.textContent === 'Medicines',
  )!;
  fireEvent.click(link);
  expect(screen.queryByRole('heading', { level: 1, name: 'About' })).toBeNull();
  expect(
    screen
      .getByRole('link', { name: 'Medicines' })
      .getAttribute('aria-current'),
  ).toBe('page');
});
