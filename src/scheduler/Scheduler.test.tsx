import { fireEvent, render, screen } from '@testing-library/react';
import Scheduler from './Scheduler';

beforeEach(() => localStorage.clear());

test('adding a medication puts its dose on today’s schedule', () => {
  render(<Scheduler />);

  fireEvent.change(screen.getByLabelText('Medication name'), {
    target: { value: 'Vitamin D' },
  });
  fireEvent.change(screen.getByLabelText('Dose'), {
    target: { value: '1 tablet' },
  });
  fireEvent.change(screen.getByLabelText('Time'), {
    target: { value: '23:59' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add medication' }));

  expect(
    screen.getByRole('button', {
      name: 'Mark Vitamin D at 11:59 PM as taken',
    }),
  ).toBeTruthy();
});
