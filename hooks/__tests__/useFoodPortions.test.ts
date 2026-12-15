/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import type Food from '@/database/models/Food';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { useFoodPortions, type UseFoodPortionsParams } from '@/hooks/useFoodPortions';

jest.mock('@/database/services/FoodPortionService', () => ({
  FoodPortionService: { getAllPortions: jest.fn(), getPortionsPaginated: jest.fn() },
}));

const service = FoodPortionService as unknown as Record<string, jest.Mock>;

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function portion(id: string, resolvedSource = 'basic') {
  return { id, name: id, resolvedSource, gramWeight: 100 };
}

function foodWith(portions: ReturnType<typeof portion>[]) {
  return { getPortionsAsync: jest.fn(async () => portions) } as unknown as Food;
}

type Result = {
  portions: { id: string }[];
  isLoading: boolean;
  refresh: () => Promise<void>;
  loadMore?: () => Promise<void>;
  hasMore?: boolean;
};

function setup(initialProps: UseFoodPortionsParams) {
  const renders: { food?: Food; isLoading: boolean; ids: string[] }[] = [];
  const hook = renderHook(
    (props: UseFoodPortionsParams) => {
      const result = useFoodPortions(props) as Result;
      renders.push({
        food: props.food,
        isLoading: result.isLoading,
        ids: result.portions.map((item) => item.id),
      });
      return result;
    },
    { initialProps }
  );

  return { ...hook, renders };
}

describe('useFoodPortions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    service.getAllPortions.mockResolvedValue([portion('basic-1'), portion('custom-1', 'custom')]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('never shows one food’s portions as loaded for the next food', async () => {
    const first = foodWith([portion('first-food')]);
    const second = foodWith([portion('second-food')]);
    const { result, rerender, renders } = setup({ mode: 'all', food: first });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.portions.map((item) => item.id)).toEqual(['first-food']);
    const before = renders.length;

    rerender({ mode: 'all', food: second });

    const firstForSecond = renders.slice(before).find((render) => render.food === second);
    expect(firstForSecond?.isLoading).toBe(true);
    expect(firstForSecond?.ids).not.toContain('first-food');

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.portions.map((item) => item.id)).toEqual(['second-food']);
  });

  it('loads every basic portion and reports loading until they land', async () => {
    const pending = deferred<ReturnType<typeof portion>[]>();
    service.getAllPortions.mockReturnValue(pending.promise);

    const { result } = setup({ mode: 'all' });
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      pending.resolve([portion('basic-1'), portion('custom-1', 'custom')]);
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.portions.map((item) => item.id)).toEqual(['basic-1']);
  });

  it('keeps the same portions array across renders while nothing changed', async () => {
    const { result, rerender } = setup({ mode: 'paginated', initialLimit: 5 });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const settled = result.current.portions;

    rerender({ mode: 'paginated', initialLimit: 5 });

    expect(result.current.portions).toBe(settled);
  });

  it('does not report loading while hidden', () => {
    const { result } = setup({ mode: 'all', visible: false });

    expect(result.current.isLoading).toBe(false);
    expect(service.getAllPortions).not.toHaveBeenCalled();
  });

  it('resolves refresh only after the portions were read again', async () => {
    const { result } = setup({ mode: 'all', includeAllPortionSources: true });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    service.getAllPortions.mockResolvedValue([portion('new')]);

    let refreshing!: Promise<void>;
    act(() => {
      refreshing = result.current.refresh();
    });
    await act(async () => {
      await refreshing;
    });

    expect(result.current.portions.map((item) => item.id)).toEqual(['new']);
    expect(result.current.isLoading).toBe(false);
  });

  it('pages through the portions', async () => {
    service.getPortionsPaginated.mockResolvedValueOnce([portion('a'), portion('b'), portion('c')]);

    const { result } = setup({ mode: 'paginated', initialLimit: 2, batchSize: 2 });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.portions.map((item) => item.id)).toEqual(['a', 'b']);
    expect(result.current.hasMore).toBe(true);

    service.getPortionsPaginated.mockResolvedValueOnce([portion('c')]);
    await act(async () => {
      await result.current.loadMore?.();
    });

    expect(service.getPortionsPaginated).toHaveBeenLastCalledWith(3, 2, { source: 'basic' });
    expect(result.current.portions.map((item) => item.id)).toEqual(['a', 'b', 'c']);
    expect(result.current.hasMore).toBe(false);
  });

  it('reads one page when loadMore is called twice before the first answer lands', async () => {
    service.getPortionsPaginated.mockResolvedValueOnce([portion('a'), portion('b'), portion('c')]);
    const pending = deferred<ReturnType<typeof portion>[]>();

    const { result } = setup({ mode: 'paginated', initialLimit: 2, batchSize: 2 });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    service.getPortionsPaginated.mockReturnValueOnce(pending.promise);

    let calls!: Promise<void>[];
    act(() => {
      calls = [
        result.current.loadMore?.() as Promise<void>,
        result.current.loadMore?.() as Promise<void>,
      ];
    });
    await act(async () => {
      pending.resolve([portion('c')]);
      await Promise.all(calls);
    });

    expect(service.getPortionsPaginated).toHaveBeenCalledTimes(2);
    expect(result.current.portions.map((item) => item.id)).toEqual(['a', 'b', 'c']);
  });
});
