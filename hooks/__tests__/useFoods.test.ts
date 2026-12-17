/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import type Food from '@/database/models/Food';
import { FoodService } from '@/database/services/FoodService';
import { useFoods } from '@/hooks/useFoods';

jest.mock('@nozbe/watermelondb', () => ({ Q: {} }));

jest.mock('@/database', () => ({
  database: { get: jest.fn() },
}));

jest.mock('@/database/services/FoodService', () => ({
  FoodService: {
    getAllFoods: jest.fn(),
    searchFoods: jest.fn(),
    getFavoriteFoods: jest.fn(),
  },
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const getAllFoods = FoodService.getAllFoods as jest.Mock;
const searchFoods = FoodService.searchFoods as jest.Mock;

const makeFoods = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-${index}`,
    name: `${prefix}-${index}`,
  })) as unknown as Food[];

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useFoods race and duplicate-load guards', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('ignores an older initial search that resolves after a newer search', async () => {
    const firstSearch = deferred<Food[]>();
    const secondSearch = deferred<Food[]>();

    searchFoods
      .mockImplementationOnce(() => firstSearch.promise)
      .mockImplementationOnce(() => secondSearch.promise);

    const { result, rerender } = renderHook(
      ({ searchTerm }: { searchTerm: string }) =>
        useFoods({
          mode: 'search',
          searchTerm,
          enableReactivity: false,
        }),
      { initialProps: { searchTerm: 'ap' } }
    );

    await waitFor(() => expect(searchFoods).toHaveBeenCalledTimes(1));

    rerender({ searchTerm: 'apple' });

    await waitFor(() => expect(searchFoods).toHaveBeenCalledTimes(2));

    await act(async () => {
      secondSearch.resolve(makeFoods('apple', 2));
      await secondSearch.promise;
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.foods.map((f) => f.id)).toEqual(['apple-0', 'apple-1']);

    await act(async () => {
      firstSearch.resolve(makeFoods('apricot', 3));
      await firstSearch.promise;
    });

    expect(result.current.foods.map((f) => f.id)).toEqual(['apple-0', 'apple-1']);
    expect(result.current.isLoading).toBe(false);
  });

  it('does not append stale loadMore results after mode/filter changes and unblocks loadMore', async () => {
    const stalePage2 = deferred<Food[]>();
    const listItems = makeFoods('list', 4);
    const searchItems = makeFoods('oat', 1);

    getAllFoods
      .mockResolvedValueOnce(listItems)
      .mockImplementationOnce(() => stalePage2.promise)
      .mockResolvedValueOnce(makeFoods('list2', 4))
      .mockResolvedValueOnce(makeFoods('list2', 4));

    searchFoods.mockResolvedValueOnce(searchItems);

    const { result, rerender } = renderHook(
      ({ mode, searchTerm }: { mode: 'list' | 'search'; searchTerm?: string }) =>
        useFoods({
          mode,
          searchTerm,
          initialLimit: 2,
          batchSize: 2,
          enableReactivity: false,
        }),
      {
        initialProps: {
          mode: 'list' as 'list' | 'search',
          searchTerm: undefined as string | undefined,
        },
      }
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.foods.map((f) => f.id)).toEqual(['list-0', 'list-1']);

    let staleLoadMore!: Promise<void>;
    act(() => {
      staleLoadMore = result.current.loadMore();
    });

    await waitFor(() => expect(getAllFoods).toHaveBeenCalledTimes(2));

    rerender({ mode: 'search', searchTerm: 'oat' });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.foods.map((f) => f.id)).toEqual(['oat-0']);

    await act(async () => {
      stalePage2.resolve(listItems);
      await staleLoadMore;
    });

    expect(result.current.foods.map((f) => f.id)).toEqual(['oat-0']);
    expect(result.current.isLoadingMore).toBe(false);

    rerender({ mode: 'list', searchTerm: undefined });
    await waitFor(() =>
      expect(result.current.foods.map((f) => f.id)).toEqual(['list2-0', 'list2-1'])
    );

    await act(async () => {
      await result.current.loadMore();
    });

    expect(result.current.foods.map((f) => f.id)).toEqual([
      'list2-0',
      'list2-1',
      'list2-2',
      'list2-3',
    ]);
  });

  it('fetches once and avoids duplicate rows when loadMore is called twice synchronously', async () => {
    const allFoods = makeFoods('food', 4);
    const page2 = deferred<Food[]>();

    getAllFoods.mockResolvedValueOnce(allFoods).mockImplementationOnce(() => page2.promise);

    const { result } = renderHook(() =>
      useFoods({
        mode: 'list',
        initialLimit: 2,
        batchSize: 2,
        enableReactivity: false,
      })
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.hasMore).toBe(true);

    let call1!: Promise<void>;
    let call2!: Promise<void>;
    act(() => {
      call1 = result.current.loadMore();
      call2 = result.current.loadMore();
    });

    await waitFor(() => expect(getAllFoods).toHaveBeenCalledTimes(2));

    await act(async () => {
      page2.resolve(allFoods);
      await Promise.all([call1, call2]);
    });

    expect(getAllFoods).toHaveBeenCalledTimes(2);
    expect(result.current.foods.map((f) => f.id)).toEqual(['food-0', 'food-1', 'food-2', 'food-3']);
    expect(result.current.isLoadingMore).toBe(false);
    expect(result.current.hasMore).toBe(false);
  });
});
