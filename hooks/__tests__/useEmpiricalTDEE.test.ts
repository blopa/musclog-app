/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { useEmpiricalTDEE } from '@/hooks/useEmpiricalTDEE';
import { handleError } from '@/utils/handleError';
import { getLatestHistoricalNutritionWindow } from '@/utils/historicalNutritionParams';
import type { HistoricalNutritionWindow } from '@/utils/historicalNutritionParams';

jest.mock('@/utils/historicalNutritionParams', () => ({
  getLatestHistoricalNutritionWindow: jest.fn(),
}));
const defaultMockUser = { activityLevel: 2, liftingExperience: 'intermediate' };
let mockUser: unknown = defaultMockUser;

jest.mock('@/hooks/useUser', () => ({
  useUser: () => ({
    user: mockUser,
    isLoading: false,
  }),
}));
const defaultMockMetrics = { weight: 80, height: 180 };
let mockMetrics: unknown = defaultMockMetrics;
let mockPlanTdee: number | null = null;

jest.mock('@/hooks/useUserMetrics', () => ({
  useUserMetrics: () => ({ metrics: mockMetrics, isLoading: false }),
}));
jest.mock('@/hooks/useDefaultNutritionGoals', () => ({
  useDefaultNutritionGoals: () => ({
    defaults: {},
    planData: mockPlanTdee === null ? null : { tdee: mockPlanTdee },
    isLoading: false,
  }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ useBfForCalculations: false }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
};

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function windowFor(lookbackDays: number): HistoricalNutritionWindow {
  return {
    startMs: lookbackDays,
    endMs: lookbackDays + 1,
    fromPastWindow: false,
    params: { historicalTotalCalories: 2000 * lookbackDays },
  } as unknown as HistoricalNutritionWindow;
}

const mockedLoad = getLatestHistoricalNutritionWindow as jest.MockedFunction<
  typeof getLatestHistoricalNutritionWindow
>;

describe('useEmpiricalTDEE', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUser = defaultMockUser;
    mockMetrics = defaultMockMetrics;
    mockPlanTdee = null;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reports loading and no previous window on the first render for a changed input', async () => {
    mockedLoad.mockImplementation(async (options) => windowFor(options.lookbackDays));
    const { result, rerender } = renderHook(
      ({ lookbackDays }: { lookbackDays: number }) => useEmpiricalTDEE({ lookbackDays }),
      { initialProps: { lookbackDays: 30 } }
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.historicalWindow?.startMs).toBe(30);

    const renders: Array<{ isLoading: boolean; startMs: number | undefined }> = [];
    rerender({ lookbackDays: 14 });
    renders.push({
      isLoading: result.current.isLoading,
      startMs: result.current.historicalWindow?.startMs,
    });

    expect(renders).toEqual([{ isLoading: true, startMs: undefined }]);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.historicalWindow?.startMs).toBe(14);
  });

  it('lets only the newest load settle the result', async () => {
    const pending: Record<string, Deferred<HistoricalNutritionWindow>> = {
      '30': deferred(),
      '14': deferred(),
    };
    mockedLoad.mockImplementation((options) => pending[String(options.lookbackDays)].promise);

    const { result, rerender } = renderHook(
      ({ lookbackDays }: { lookbackDays: number }) => useEmpiricalTDEE({ lookbackDays }),
      { initialProps: { lookbackDays: 30 } }
    );
    rerender({ lookbackDays: 14 });

    await act(async () => {
      pending['30'].resolve(windowFor(30));
      await pending['30'].promise;
    });
    expect(result.current.isLoading).toBe(true);
    expect(result.current.historicalWindow).toBeNull();

    await act(async () => {
      pending['14'].resolve(windowFor(14));
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.historicalWindow?.startMs).toBe(14);
  });

  it('surfaces a failed load as an error and settles', async () => {
    mockedLoad.mockRejectedValue(new Error('db down'));

    const { result } = renderHook(() => useEmpiricalTDEE());

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBe('db down');
    expect(result.current.historicalWindow).toBeNull();
    expect(result.current.usedEmpiricalData).toBe(false);
    expect(handleError).toHaveBeenCalledWith(new Error('db down'), 'useEmpiricalTDEE.load', {
      showSnackbar: false,
    });
  });

  it('returns the plan TDEE when the body metrics leave nothing to calculate', async () => {
    mockedLoad.mockResolvedValue(null);
    mockPlanTdee = 2300;
    mockMetrics = { weight: null, height: null };

    const { result } = renderHook(() => useEmpiricalTDEE());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.tdee).toBe(2300);
    expect(result.current.usedEmpiricalData).toBe(false);
  });

  describe('without a user row', () => {
    it('reports the same TDEE as a user row with the assumed profile', async () => {
      mockedLoad.mockResolvedValue(null);

      mockUser = defaultMockUser;
      const withRow = renderHook(() => useEmpiricalTDEE());
      await waitFor(() => expect(withRow.result.current.isLoading).toBe(false));

      mockUser = null;
      const withoutRow = renderHook(() => useEmpiricalTDEE());
      await waitFor(() => expect(withoutRow.result.current.isLoading).toBe(false));

      expect(withoutRow.result.current.error).toBeNull();
      expect(withoutRow.result.current.tdee).toBe(withRow.result.current.tdee);
      expect(withoutRow.result.current.usedEmpiricalData).toBe(false);
    });
  });
});
