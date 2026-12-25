/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { WeeklyReviewService } from '@/database/services/WeeklyReviewService';
import { useWeeklyReviewStatus } from '@/hooks/useWeeklyReviewStatus';
import { handleError } from '@/utils/handleError';

let mockFocus: () => void = () => undefined;
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => {
    mockFocus = callback;
    require('react').useEffect(callback, [callback]);
  },
}));
jest.mock('@/database/database-instance', () => ({
  database: {
    get: () => ({
      query: () => ({
        observeWithColumns: () => ({ subscribe: () => ({ unsubscribe: () => undefined }) }),
      }),
    }),
  },
}));
jest.mock('@/database/dbReady', () => ({ waitForDbReady: jest.fn(async () => undefined) }));
jest.mock('@/database/services/WeeklyReviewService', () => ({
  WeeklyReviewService: { loadStatus: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

it('reports a status it could not load instead of quietly showing no status', async () => {
  const failure = new Error('broken row');
  jest.mocked(WeeklyReviewService.loadStatus).mockRejectedValue(failure);

  const { result, unmount } = renderHook(() => useWeeklyReviewStatus());

  await waitFor(() =>
    expect(handleError).toHaveBeenCalledWith(failure, 'useWeeklyReviewStatus.load', {
      showSnackbar: false,
    })
  );
  expect(result.current).toBeNull();
  unmount();
});

it('keeps the same status object when focusing again finds nothing new', async () => {
  const status = { ready: false, reviewed: false, next: 3, start: 1, end: 2 };
  jest.mocked(WeeklyReviewService.loadStatus).mockImplementation(async () => ({ ...status }));
  const { result, unmount } = renderHook(() => useWeeklyReviewStatus());
  await waitFor(() => expect(result.current).toEqual(status));
  const first = result.current;

  await act(async () => mockFocus());
  expect(result.current).toBe(first);

  jest.mocked(WeeklyReviewService.loadStatus).mockResolvedValue({ ...status, ready: true });
  await act(async () => mockFocus());
  expect(result.current?.ready).toBe(true);
  unmount();
});
