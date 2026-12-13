import { renderHook, waitFor } from '@testing-library/react';

import { WeeklyReviewService } from '@/database/services/WeeklyReviewService';
import { useWeeklyReviewStatus } from '@/hooks/useWeeklyReviewStatus';
import { handleError } from '@/utils/handleError';

jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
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
