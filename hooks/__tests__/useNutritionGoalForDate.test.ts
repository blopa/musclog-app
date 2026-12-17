/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { useNutritionGoalForDate } from '@/hooks/useNutritionGoalForDate';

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
  NutritionGoalService: { getGoalForDate: jest.fn() },
}));

jest.mock('@/database/services/NutritionTargetService', () => ({
  NutritionTargetService: { resolve: jest.fn() },
}));

jest.mock('@/utils/historicalNutritionParams', () => ({
  HISTORICAL_NUTRITION_LOOKBACK_DAYS: 30,
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const getGoalForDate = NutritionGoalService.getGoalForDate as jest.Mock;
const resolve = NutritionTargetService.resolve as jest.Mock;
const targets = { totalCalories: 2000 };

describe('useNutritionGoalForDate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getGoalForDate.mockReset();
    resolve.mockReset();
    mockFake.current = createFakeDatabase();
    resolve.mockResolvedValue(targets);
  });

  it('loads the goal for the given day and resolves its targets', async () => {
    const goal = fakeGoal('g1');
    getGoalForDate.mockResolvedValue(goal);
    const date = new Date(2026, 2, 10, 15, 30);

    const { result } = renderHook(() => useNutritionGoalForDate({ date }));

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await waitFor(() => expect(result.current.resolvedMacros).toEqual(targets));

    expect(result.current.goal).toBe(goal);
    expect(getGoalForDate).toHaveBeenCalledWith(new Date(2026, 2, 10));
  });

  it('stops loading with no goal when the lookup fails', async () => {
    getGoalForDate.mockRejectedValue(new Error('boom'));

    const { result } = renderHook(() => useNutritionGoalForDate());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.goal).toBeNull();
    expect(result.current.resolvedMacros).toBeNull();
  });

  it('refetches the goal and re-resolves targets when a goal changes', async () => {
    getGoalForDate.mockResolvedValue(fakeGoal('g1'));

    const { result } = renderHook(() => useNutritionGoalForDate());
    await waitFor(() => expect(result.current.resolvedMacros).toEqual(targets));
    const calls = resolve.mock.calls.length;

    const updated = fakeGoal('g2');
    getGoalForDate.mockResolvedValue(updated);
    act(() => mockFake.current.subscriptionsTo('nutrition_goals')[0].subject.next([]));

    await waitFor(() => expect(result.current.goal).toBe(updated));
    await waitFor(() => expect(resolve.mock.calls.length).toBeGreaterThan(calls));
  });

  it('observes nothing when reactivity is off', async () => {
    getGoalForDate.mockResolvedValue(fakeGoal('g1', true));

    const { result } = renderHook(() => useNutritionGoalForDate({ enableReactivity: false }));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockFake.current.subscribed).toEqual([]);
  });

  it('watches the metrics and logs behind a dynamic goal, but not a fixed one', async () => {
    getGoalForDate.mockResolvedValue(fakeGoal('fixed', false));

    const fixed = renderHook(() => useNutritionGoalForDate());
    await waitFor(() => expect(fixed.result.current.isLoading).toBe(false));

    expect(mockFake.current.subscriptionsTo('user_metrics')).toEqual([]);
    expect(mockFake.current.subscriptionsTo('nutrition_logs')).toEqual([]);
    fixed.unmount();

    mockFake.current = createFakeDatabase();
    getGoalForDate.mockResolvedValue(fakeGoal('dynamic', true));

    const dynamic = renderHook(() => useNutritionGoalForDate());
    await waitFor(() => expect(mockFake.current.subscriptionsTo('user_metrics')).toHaveLength(4));

    expect(mockFake.current.subscriptionsTo('nutrition_logs')).toHaveLength(1);
    expect(dynamic.result.current.goal).not.toBeNull();
  });

  it('watches target periods only while visible', async () => {
    getGoalForDate.mockResolvedValue(fakeGoal('g1'));

    const hidden = renderHook(() => useNutritionGoalForDate({ visible: false }));
    await waitFor(() => expect(hidden.result.current.isLoading).toBe(false));
    expect(mockFake.current.subscriptionsTo('nutrition_target_periods')).toEqual([]);
    hidden.unmount();

    mockFake.current = createFakeDatabase();
    renderHook(() => useNutritionGoalForDate({ visible: true }));

    expect(mockFake.current.subscriptionsTo('nutrition_target_periods')).toHaveLength(1);
  });

  it('re-resolves when the target periods change', async () => {
    getGoalForDate.mockResolvedValue(fakeGoal('g1'));

    const { result } = renderHook(() => useNutritionGoalForDate());
    await waitFor(() => expect(result.current.resolvedMacros).toEqual(targets));
    const calls = resolve.mock.calls.length;

    act(() => mockFake.current.subscriptionsTo('nutrition_target_periods')[0].subject.next([]));

    await waitFor(() => expect(resolve.mock.calls.length).toBeGreaterThan(calls));
  });

  it('unsubscribes everything on unmount', async () => {
    getGoalForDate.mockResolvedValue(fakeGoal('g1', true));

    const { result, unmount } = renderHook(() => useNutritionGoalForDate());
    await waitFor(() => expect(mockFake.current.subscriptionsTo('user_metrics')).toHaveLength(4));
    expect(result.current.goal).not.toBeNull();

    unmount();

    expect(
      mockFake.current.subscribed.every((entry) => entry.unsubscribe.mock.calls.length === 1)
    ).toBe(true);
  });
});
