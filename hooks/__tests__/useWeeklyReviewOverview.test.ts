import { act, renderHook, waitFor } from '@testing-library/react';
import { useWeeklyReviewOverview } from '@/hooks/useWeeklyReviewOverview';
import { WeeklyReviewService } from '@/database/services/WeeklyReviewService';
import { handleError } from '@/utils/handleError';

let mockFocus: () => void | (() => void);
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void | (() => void)) => {
    mockFocus = callback;
    require('react').useEffect(callback, [callback]);
  },
}));
jest.mock('@/database/services/WeeklyReviewService', () => ({
  WeeklyReviewService: { overview: jest.fn() },
}));
jest.mock('@/database/services/NutritionCheckinService', () => ({
  NutritionCheckinService: { getPastHistory: jest.fn(async () => []) },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
const overview = jest.mocked(WeeklyReviewService.overview);
beforeEach(() => jest.clearAllMocks());
it('refreshes evidence after returning from logging without a review status change', async () => {
  overview
    .mockResolvedValueOnce({ nutrition: { foodDays: 6, canApply: false } } as any)
    .mockResolvedValueOnce({ nutrition: { foodDays: 7, canApply: true } } as any);
  const hook = renderHook(() => useWeeklyReviewOverview());
  await waitFor(() => expect(hook.result.current.data?.nutrition?.foodDays).toBe(6));
  act(() => {
    mockFocus();
  });
  await waitFor(() => expect(hook.result.current.data?.nutrition?.canApply).toBe(true));
  expect(overview).toHaveBeenCalledTimes(2);
  hook.unmount();
});
it('an earlier overview cannot overwrite the newly selected review', async () => {
  let resolveOld!: (value: any) => void;
  overview
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOld = resolve;
        })
    )
    .mockResolvedValueOnce({ nutrition: { foodDays: 7 } } as any);
  const hook = renderHook(({ id }) => useWeeklyReviewOverview(id), { initialProps: { id: 'old' } });
  hook.rerender({ id: 'new' });
  await waitFor(() => expect(hook.result.current.data?.nutrition?.foodDays).toBe(7));
  await act(async () => resolveOld({ nutrition: { foodDays: 1 } }));
  expect(hook.result.current.data?.nutrition?.foodDays).toBe(7);
  hook.unmount();
});
it('re-selecting the review already on screen keeps it instead of spinning forever', async () => {
  overview.mockResolvedValue({ nutrition: { foodDays: 3 } } as any);
  const hook = renderHook(({ id }) => useWeeklyReviewOverview(id), { initialProps: { id: 'a' } });
  await waitFor(() => expect(hook.result.current.data?.nutrition?.foodDays).toBe(3));
  hook.rerender({ id: 'a' });
  expect(hook.result.current.data?.nutrition?.foodDays).toBe(3);
  expect('clear' in hook.result.current).toBe(false);
  hook.unmount();
});
it('hides the previous review while a newly selected one loads', async () => {
  let resolveNew!: (value: any) => void;
  overview.mockResolvedValueOnce({ nutrition: { foodDays: 3 } } as any).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveNew = resolve;
      })
  );
  const hook = renderHook(({ id }) => useWeeklyReviewOverview(id), { initialProps: { id: 'a' } });
  await waitFor(() => expect(hook.result.current.data?.nutrition?.foodDays).toBe(3));
  hook.rerender({ id: 'b' });
  expect(hook.result.current.data).toBeNull();
  await act(async () => resolveNew({ nutrition: { foodDays: 5 } }));
  expect(hook.result.current.data?.nutrition?.foodDays).toBe(5);
  hook.unmount();
});
it('an error belongs to the selection that failed', async () => {
  overview.mockRejectedValueOnce(new Error('missing')).mockResolvedValueOnce({} as any);
  const hook = renderHook(({ id }) => useWeeklyReviewOverview(id), {
    initialProps: { id: 'gone' as string | undefined },
  });
  await waitFor(() => expect(hook.result.current.loadError).toBe(true));
  hook.rerender({ id: undefined });
  expect(hook.result.current.loadError).toBe(false);
  await waitFor(() => expect(hook.result.current.data).not.toBeNull());
  hook.unmount();
});
it('reports a failed load and shows the retry running until it settles', async () => {
  const failure = new Error('broken row');
  let rejectRetry!: (reason: unknown) => void;
  overview.mockRejectedValueOnce(failure).mockImplementationOnce(
    () =>
      new Promise((_resolve, reject) => {
        rejectRetry = reject;
      })
  );
  const hook = renderHook(() => useWeeklyReviewOverview());
  await waitFor(() => expect(hook.result.current.loadError).toBe(true));
  expect(handleError).toHaveBeenCalledWith(failure, 'useWeeklyReviewOverview.load', {
    showSnackbar: false,
  });
  let retried!: Promise<void>;
  act(() => {
    retried = hook.result.current.retry();
  });
  expect(hook.result.current.isRetrying).toBe(true);
  await act(async () => {
    rejectRetry(failure);
    await retried;
  });
  expect(hook.result.current.isRetrying).toBe(false);
  expect(hook.result.current.loadError).toBe(true);
  hook.unmount();
});
