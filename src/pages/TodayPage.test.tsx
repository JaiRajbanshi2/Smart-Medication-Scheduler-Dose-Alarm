import { fireEvent, render, screen, within } from '@testing-library/react';
import TodayPage from './TodayPage';
import { mockMedicines } from '../mocks/medicines';

test('shows every mock medicine with name, dose and time, earliest first', () => {
  render(<TodayPage />);

  const items = within(
    screen.getByRole('list', { name: 'Today’s medicines' }),
  ).getAllByRole('listitem');
  expect(items).toHaveLength(mockMedicines.length);
  // Mock data is out of order on purpose; the page sorts by time.
  expect(items[0]?.textContent).toContain('8:00 AM');
  expect(items[0]?.textContent).toContain('Vitamin D');
  expect(items[0]?.textContent).toContain('1 tablet');
  expect(items[1]?.textContent).toContain('Fish oil');
  expect(items.at(-1)?.textContent).toContain('9:00 PM');
});

test('marking a medicine as taken updates its checkbox and the summary', () => {
  render(<TodayPage />);
  expect(screen.getByTestId('taken-summary').textContent).toBe('1 of 4 taken');

  const checkbox = screen.getByRole('checkbox', {
    name: 'Taken: Fish oil at 9:30 AM',
  }) as HTMLInputElement;
  expect(checkbox.checked).toBe(false);

  fireEvent.click(checkbox);

  expect(checkbox.checked).toBe(true);
  expect(screen.getByTestId('taken-summary').textContent).toBe('2 of 4 taken');
});

test('shows a message when there are no medicines', () => {
  render(<TodayPage initialMedicines={[]} />);
  expect(screen.getByText('No medicines for today.')).toBeTruthy();
});
