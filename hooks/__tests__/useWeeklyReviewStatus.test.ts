/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { database } from '@/database/database-instance';
import { WeeklyReviewService } from '@/database/services/WeeklyReviewService';
import { useWeeklyReviewStatus } from '@/hooks/useWeeklyReviewStatus';
import { handleError } from '@/utils/handleError';

let mockTablesChanged: () => void = () => undefined;
jest.mock('@/database/database-instance', () => ({
  database: {
    withChangesForTables: jest.fn(() => ({
      subscribe: (next: () => void) => {
        mockTablesChanged = next;
        return { unsubscribe: () => undefined };
      },
    })),
  },
}));
jest.mock('@/database/dbReady', () => ({ waitForDbReady: jest.fn(async () => undefined) }));
jest.mock('@/database/services/WeeklyReviewService', () => ({
  WeeklyReviewService: { loadStatus: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

let mockToday = new Date(2026, 8, 20).getTime();
jest.mock('@/hooks/useLocalToday', () => ({ useLocalToday: () => mockToday }));

beforeEach(() => {
  jest.clearAllMocks();
  mockToday = new Date(2026, 8, 20).getTime();
  mockTablesChanged = () => undefined;
});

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

it('reloads reactively when watched tables change or the local day advances', async () => {
  const status = { ready: false, reviewed: false, next: 3, start: 1, end: 2 };
  jest.mocked(WeeklyReviewService.loadStatus).mockResolvedValue(status);
  const { result, rerender, unmount } = renderHook(() => useWeeklyReviewStatus());
  await waitFor(() => expect(result.current).toEqual(status));

  expect(database.withChangesForTables).toHaveBeenCalledWith([
    'weekly_reviews',
    'nutrition_goals',
    'settings',
    'workout_logs',
    'nutrition_logs',
    'user_metrics',
  ]);

  jest.mocked(WeeklyReviewService.loadStatus).mockResolvedValue({ ...status, ready: true });
  act(() => mockTablesChanged());
  await waitFor(() => expect(result.current?.ready).toBe(true));

  mockToday = new Date(2026, 8, 21).getTime();
  jest.mocked(WeeklyReviewService.loadStatus).mockResolvedValue({ ...status, reviewed: true });
  rerender();
  await waitFor(() => expect(result.current?.reviewed).toBe(true));
  unmount();
});
