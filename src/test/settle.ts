import { act, screen, waitFor } from '@testing-library/react';

/**
 * Waits until the page has loaded its data from the (fake) API and any
 * saves in progress have finished.
 */
export async function settle() {
  await waitFor(() =>
    expect(screen.queryByText(/Loading your medicines/)).toBeNull(),
  );
  // Let pending requests (dose list, saves) finish and re-render.
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}
