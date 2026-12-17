/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { useDefaultNutritionGoals } from '@/hooks/useDefaultNutritionGoals';
import { UserMetricService } from '@/database/services/UserMetricService';
import { handleError } from '@/utils/handleError';

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatest: jest.fn() },
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ disableMinimumCalories: false, useBfForCalculations: false }),
}));

let mockUser: unknown = null;
let mockUserLoading = false;

jest.mock('@/hooks/useUser', () => ({
  useUser: () => ({ user: mockUser, isLoading: mockUserLoading }),
}));

type MockUserMetrics = {
  metrics: { weight?: number; height?: number; bodyFat?: number } | null;
  isLoading: boolean;
};

const defaultUserMetrics: MockUserMetrics = {
  metrics: { weight: 80, height: 180 },
  isLoading: false,
};

let mockUserMetrics: MockUserMetrics = defaultUserMetrics;

jest.mock('@/hooks/useUserMetrics', () => ({
  useUserMetrics: () => mockUserMetrics,
}));

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const weightGates: Deferred<unknown>[] = [];

function nextWeightGate(): Deferred<unknown> {
  const gate = deferred<unknown>();
  weightGates.push(gate);
  return gate;
}

const height = { getDecrypted: async () => ({ value: 180, unit: 'cm' }) };

function weightMetric(kg: number) {
  return { getDecrypted: async () => ({ value: kg, unit: 'kg' }) };
}

function makeUser() {
  return {
    getAge: () => 30,
    fitnessGoal: 'general',
    activityLevel: 2,
    liftingExperience: 'intermediate',
    gender: 'male',
  };
}

const getLatest = UserMetricService.getLatest as jest.Mock;

describe('useDefaultNutritionGoals', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    weightGates.length = 0;
    mockUser = makeUser();
    mockUserLoading = false;
    mockUserMetrics = defaultUserMetrics;
    getLatest.mockImplementation((type: string) => {
      if (type === 'weight') {
        return nextWeightGate().promise;
      }

      if (type === 'height') {
        return Promise.resolve(height);
      }

      return Promise.resolve(null);
    });
  });

  it('is loading, with no plan, for a new eating phase until that phase settles', async () => {
    const { result, rerender } = renderHook(
      ({ phase }: { phase: 'maintain' | 'cut' }) => useDefaultNutritionGoals(phase),
      { initialProps: { phase: 'maintain' } }
    );

    await act(async () => {
      weightGates[0].resolve(weightMetric(80));
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.planData).not.toBeNull();

    rerender({ phase: 'cut' });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.planData).toBeNull();
    expect(result.current.defaults.eatingPhase).toBe('cut');
  });

  it('never lets an earlier slow compute overwrite the newer input', async () => {
    const { result, rerender } = renderHook(
      ({ phase }: { phase: 'maintain' | 'cut' }) => useDefaultNutritionGoals(phase),
      { initialProps: { phase: 'maintain' } }
    );

    rerender({ phase: 'cut' });

    await act(async () => {
      weightGates[1].resolve(weightMetric(80));
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.defaults.eatingPhase).toBe('cut');

    await act(async () => {
      weightGates[0].resolve(weightMetric(95));
      await Promise.resolve();
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.defaults.eatingPhase).toBe('cut');
    expect(result.current.planData?.currentWeightKg).toBe(80);
  });

  it('computes a plan from weight and height alone when there is no user row', async () => {
    mockUser = null;

    const { result } = renderHook(() => useDefaultNutritionGoals('maintain'));

    await act(async () => {
      weightGates[0].resolve(weightMetric(80));
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.planData).not.toBeNull();
    expect(result.current.needsBodyData).toBe(false);
    expect(result.current.defaults.totalCalories).toBeGreaterThan(0);
    expect(handleError).not.toHaveBeenCalled();
  });

  it('flags missing body data when there is no user row and no weight', async () => {
    mockUser = null;
    getLatest.mockResolvedValue(null);

    const { result } = renderHook(() => useDefaultNutritionGoals('maintain'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.planData).toBeNull();
    expect(result.current.needsBodyData).toBe(true);
    expect(result.current.defaults).toMatchObject({
      totalCalories: 0,
      protein: 0,
      carbs: 0,
      fats: 0,
      fiber: 0,
    });
  });

  it('does not compute a plan while the user row is still loading', () => {
    mockUser = null;
    mockUserLoading = true;

    const { result } = renderHook(() => useDefaultNutritionGoals('maintain'));

    expect(result.current.isLoading).toBe(true);
    expect(result.current.needsBodyData).toBe(false);
    expect(getLatest).not.toHaveBeenCalled();
  });

  it('does not report missing body data while the plan is still being computed', () => {
    const { result } = renderHook(() => useDefaultNutritionGoals('maintain'));

    expect(result.current.isLoading).toBe(true);
    expect(result.current.needsBodyData).toBe(false);
  });

  it('computes the plan once weight and height are written after the profile was created', async () => {
    mockUserMetrics = { metrics: null, isLoading: false };
    getLatest.mockResolvedValue(null);

    const { result, rerender } = renderHook(() => useDefaultNutritionGoals('maintain'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.planData).toBeNull();
    expect(result.current.needsBodyData).toBe(true);

    getLatest.mockImplementation((type: string) => {
      if (type === 'weight') {
        return Promise.resolve(weightMetric(80));
      }

      if (type === 'height') {
        return Promise.resolve(height);
      }

      return Promise.resolve(null);
    });
    mockUserMetrics = { metrics: { weight: 80, height: 180 }, isLoading: false };
    rerender();

    await waitFor(() => expect(result.current.planData).not.toBeNull());
    expect(result.current.needsBodyData).toBe(false);
    expect(result.current.planData?.currentWeightKg).toBe(80);
  });

  it('does not read body data or report it missing while the metrics are still loading', () => {
    mockUserMetrics = { metrics: null, isLoading: true };

    const { result } = renderHook(() => useDefaultNutritionGoals('maintain'));

    expect(result.current.isLoading).toBe(true);
    expect(result.current.needsBodyData).toBe(false);
    expect(getLatest).not.toHaveBeenCalled();
  });
});
