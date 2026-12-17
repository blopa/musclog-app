/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import type Food from '@/database/models/Food';
import { NutritionService } from '@/database/services/NutritionService';
import { useFavoriteFoods } from '@/hooks/useFavoriteFoods';

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: {
    getFavoriteFoods: jest.fn(),
    getFavoriteFoodsCount: jest.fn(),
  },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const getFavoriteFoods = NutritionService.getFavoriteFoods as jest.Mock;
const getFavoriteFoodsCount = NutritionService.getFavoriteFoodsCount as jest.Mock;

const makeFoods = (...ids: string[]) =>
  ids.map((id) => ({ id, name: `Food ${id}` }) as unknown as Food);

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useFavoriteFoods', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('prevents overlapping loadMore calls from fetching twice or duplicating IDs', async () => {
    getFavoriteFoodsCount.mockResolvedValue(4);
    getFavoriteFoods.mockResolvedValueOnce(makeFoods('f1', 'f2'));

    const page2 = deferred<Food[]>();
    getFavoriteFoods.mockImplementationOnce(() => page2.promise);

    const { result } = renderHook(() => useFavoriteFoods({ initialLimit: 2, batchSize: 2 }));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.foods.map((f) => f.id)).toEqual(['f1', 'f2']);
    expect(result.current.hasMore).toBe(true);

    let call1!: Promise<void>;
    let call2!: Promise<void>;
    act(() => {
      call1 = result.current.loadMore();
      call2 = result.current.loadMore();
    });

    expect(getFavoriteFoods).toHaveBeenCalledTimes(2);
    expect(getFavoriteFoods).toHaveBeenLastCalledWith(2, 2);

    await act(async () => {
      page2.resolve(makeFoods('f3', 'f4'));
      await Promise.all([call1, call2]);
    });

    expect(result.current.foods.map((f) => f.id)).toEqual(['f1', 'f2', 'f3', 'f4']);
    expect(result.current.isLoadingMore).toBe(false);
    expect(result.current.hasMore).toBe(false);
  });

  it('deduplicates foods if a subsequent page returns an already-loaded ID', async () => {
    getFavoriteFoodsCount.mockResolvedValue(4);
    getFavoriteFoods
      .mockResolvedValueOnce(makeFoods('f1', 'f2'))
      .mockResolvedValueOnce(makeFoods('f2', 'f3'));

    const { result } = renderHook(() => useFavoriteFoods({ initialLimit: 2, batchSize: 2 }));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.loadMore();
    });

    expect(result.current.foods.map((f) => f.id)).toEqual(['f1', 'f2', 'f3']);
  });

  it('ignores stale loadMore results after refresh starts a newer load', async () => {
    getFavoriteFoodsCount.mockResolvedValue(4);
    getFavoriteFoods.mockResolvedValueOnce(makeFoods('f1', 'f2'));

    const stalePage2 = deferred<Food[]>();
    const refreshedPage1 = deferred<Food[]>();

    const { result } = renderHook(() => useFavoriteFoods({ initialLimit: 2, batchSize: 2 }));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    getFavoriteFoods.mockImplementationOnce(() => stalePage2.promise);
    let loadMorePromise!: Promise<void>;
    act(() => {
      loadMorePromise = result.current.loadMore();
    });

    getFavoriteFoods.mockImplementationOnce(() => refreshedPage1.promise);
    let refreshPromise!: Promise<void>;
    act(() => {
      refreshPromise = result.current.refresh();
    });

    await act(async () => {
      stalePage2.resolve(makeFoods('f3', 'f4'));
      await loadMorePromise;
    });

    await act(async () => {
      refreshedPage1.resolve(makeFoods('f10', 'f11'));
      await refreshPromise;
    });

    expect(result.current.foods.map((f) => f.id)).toEqual(['f10', 'f11']);
    expect(result.current.isLoadingMore).toBe(false);
    expect(result.current.isLoading).toBe(false);
  });
});
