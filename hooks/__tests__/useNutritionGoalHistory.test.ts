/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { useNutritionGoalHistory } from '@/hooks/useNutritionGoalHistory';

import { createFakeDatabase, fakeGoal } from './nutritionGoalHookHarness';

const mockFake = { current: createFakeDatabase() };

jest.mock('@/database', () => ({
  database: { get: (name: string) => mockFake.current.database.get(name) },
}));

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn(),
    eq: jest.fn(),
    lte: jest.fn(),
    gte: jest.fn(),
    oneOf: jest.fn(),
    sortBy: jest.fn(),
    take: jest.fn(),
    desc: 'desc',
  },
}));

jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getGoalsHistory: jest.fn(), getCurrent: jest.fn() },
}));

jest.mock('@/database/services/NutritionTargetService', () => ({
  NutritionTargetService: { resolve: jest.fn() },
}));

jest.mock('@/utils/historicalNutritionParams', () => ({
  HISTORICAL_NUTRITION_LOOKBACK_DAYS: 30,
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const getGoalsHistory = NutritionGoalService.getGoalsHistory as jest.Mock;
const getCurrent = NutritionGoalService.getCurrent as jest.Mock;
const resolve = NutritionTargetService.resolve as jest.Mock;
const targets = { totalCalories: 2400 };

const goals = (count: number, from = 0) =>
  Array.from({ length: count }, (_, index) => fakeGoal(`goal-${from + index}`));

describe('useNutritionGoalHistory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getGoalsHistory.mockReset();
    getCurrent.mockReset();
    resolve.mockReset();
    mockFake.current = createFakeDatabase();
    resolve.mockResolvedValue(targets);
    getCurrent.mockResolvedValue(fakeGoal('current'));
  });

  it('loads the first page, the current goal and its targets', async () => {
    const first = goals(2);
    getGoalsHistory.mockResolvedValueOnce(first).mockResolvedValueOnce([]);

    const { result } = renderHook(() => useNutritionGoalHistory({ initialLimit: 2 }));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await waitFor(() => expect(result.current.resolvedMacros).toEqual(targets));

    expect(result.current.goals).toEqual(first);
    expect(result.current.current).not.toBeNull();
    expect(result.current.hasMore).toBe(false);
  });

  it('reports more pages when the next row exists, and appends them on loadMore', async () => {
    getGoalsHistory
      .mockResolvedValueOnce(goals(2))
      .mockResolvedValueOnce(goals(1, 2))
      .mockResolvedValueOnce(goals(1, 2))
      .mockResolvedValueOnce([]);

    const { result } = renderHook(() =>
      useNutritionGoalHistory({ initialLimit: 2, batchSize: 1, enableReactivity: false })
    );
    await waitFor(() => expect(result.current.hasMore).toBe(true));

    await act(() => result.current.loadMore());

    expect(result.current.goals.map((goal) => goal.id)).toEqual(['goal-0', 'goal-1', 'goal-2']);
    expect(getGoalsHistory).toHaveBeenCalledWith(1, 2);
    expect(result.current.hasMore).toBe(false);
  });

  it('shows an empty history without touching the current goal', async () => {
    getGoalsHistory.mockResolvedValue([]);

    const { result } = renderHook(() => useNutritionGoalHistory());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.goals).toEqual([]);
    expect(result.current.hasMore).toBe(false);
    expect(getCurrent).not.toHaveBeenCalled();
  });

  it('loads nothing and observes nothing while hidden', () => {
    const { result } = renderHook(() => useNutritionGoalHistory({ visible: false }));

    expect(getGoalsHistory).not.toHaveBeenCalled();
    expect(mockFake.current.subscribed).toEqual([]);
    expect(result.current.goals).toEqual([]);
  });

  it('loads once without observing when reactivity is off', async () => {
    getGoalsHistory.mockResolvedValue([]);

    const { result } = renderHook(() => useNutritionGoalHistory({ enableReactivity: false }));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockFake.current.subscribed).toEqual([]);
    expect(getGoalsHistory).toHaveBeenCalledTimes(1);
  });

  it('reloads when a goal is added', async () => {
    getGoalsHistory.mockResolvedValue([]);

    const { result } = renderHook(() => useNutritionGoalHistory());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const calls = getGoalsHistory.mock.calls.length;

    act(() => mockFake.current.subscriptionsTo('nutrition_goals')[0].subject.next([]));

    await waitFor(() => expect(getGoalsHistory.mock.calls.length).toBeGreaterThan(calls));
  });

  it('watches the metrics behind a dynamic current goal and re-resolves on change', async () => {
    getGoalsHistory.mockResolvedValue(goals(1));
    getCurrent.mockResolvedValue(fakeGoal('dynamic', true));

    const { result } = renderHook(() => useNutritionGoalHistory());
    await waitFor(() => expect(mockFake.current.subscriptionsTo('user_metrics')).toHaveLength(4));
    await waitFor(() => expect(result.current.resolvedMacros).toEqual(targets));
    const calls = resolve.mock.calls.length;

    act(() => mockFake.current.subscriptionsTo('nutrition_logs')[0].subject.next([]));

    await waitFor(() => expect(resolve.mock.calls.length).toBeGreaterThan(calls));
  });

  it('unsubscribes everything on unmount', async () => {
    getGoalsHistory.mockResolvedValue(goals(1));
    getCurrent.mockResolvedValue(fakeGoal('dynamic', true));

    const { unmount } = renderHook(() => useNutritionGoalHistory());
    await waitFor(() => expect(mockFake.current.subscriptionsTo('user_metrics')).toHaveLength(4));

    unmount();

    expect(
      mockFake.current.subscribed.every((entry) => entry.unsubscribe.mock.calls.length === 1)
    ).toBe(true);
  });
});
