/**
 * @jest-environment jsdom
 */

import { renderHook, waitFor } from '@testing-library/react';

import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { useResolvedNutritionTargets } from '@/hooks/useResolvedNutritionTargets';

import { fakeGoal } from './nutritionGoalHookHarness';

jest.mock('@/database/services/NutritionTargetService', () => ({
  NutritionTargetService: { resolve: jest.fn() },
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const resolve = NutritionTargetService.resolve as jest.Mock;
const targets = (calories: number) => ({ totalCalories: calories });

describe('useResolvedNutritionTargets', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns null and resolves nothing without a goal', () => {
    const { result } = renderHook(() => useResolvedNutritionTargets(null, 0, 0));

    expect(result.current).toBeNull();
    expect(resolve).not.toHaveBeenCalled();
  });

  it('resolves the goal on the requested day', async () => {
    resolve.mockResolvedValue(targets(2000));
    const goal = fakeGoal('g1');
    const dayMs = new Date(2026, 0, 5).getTime();

    const { result } = renderHook(() => useResolvedNutritionTargets(goal, dayMs, 0));

    await waitFor(() => expect(result.current).toEqual(targets(2000)));
    expect(resolve).toHaveBeenCalledWith(goal, new Date(dayMs));
  });

  it('resolves for the current moment when no day is given', async () => {
    resolve.mockResolvedValue(targets(1800));

    const { result } = renderHook(() => useResolvedNutritionTargets(fakeGoal('g1'), null, 0));

    await waitFor(() => expect(result.current).toEqual(targets(1800)));
    expect(resolve.mock.calls[0][1]).toBeInstanceOf(Date);
  });

  it('keeps the last targets visible while a newer version is resolving', async () => {
    resolve.mockResolvedValueOnce(targets(2000));
    const goal = fakeGoal('g1');

    const { result, rerender } = renderHook(
      ({ version }) => useResolvedNutritionTargets(goal, 0, version),
      { initialProps: { version: 0 } }
    );
    await waitFor(() => expect(result.current).toEqual(targets(2000)));

    let finish: (value: unknown) => void = () => undefined;
    resolve.mockReturnValueOnce(new Promise((resolvePromise) => (finish = resolvePromise)));
    rerender({ version: 1 });

    expect(result.current).toEqual(targets(2000));

    finish(targets(2200));
    await waitFor(() => expect(result.current).toEqual(targets(2200)));
  });

  it('drops the targets when the goal goes away', async () => {
    resolve.mockResolvedValue(targets(2000));
    const goal = fakeGoal('g1');

    const { result, rerender } = renderHook(
      ({ current }) => useResolvedNutritionTargets(current, 0, 0),
      { initialProps: { current: goal as ReturnType<typeof fakeGoal> | null } }
    );
    await waitFor(() => expect(result.current).toEqual(targets(2000)));

    rerender({ current: null });

    expect(result.current).toBeNull();
  });

  it('answers null when resolving fails', async () => {
    resolve.mockRejectedValue(new Error('boom'));

    const { result } = renderHook(() => useResolvedNutritionTargets(fakeGoal('g1'), 0, 0));

    await waitFor(() => expect(resolve).toHaveBeenCalled());
    expect(result.current).toBeNull();
  });
});
