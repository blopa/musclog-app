import { act, renderHook, waitFor } from '@testing-library/react';

import { useFoodAliases } from '@/hooks/useFoodAliases';

const mockListFor = jest.fn();
jest.mock('@/database/services/FoodAliasService', () => ({
  FoodAliasService: { listFor: (...args: unknown[]) => mockListFor(...args) },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const list = { entries: [{ id: 'a1', key: 'rice', name: 'Rice' }], ignoredReason: null };

describe('useFoodAliases', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockListFor.mockResolvedValue(list);
  });

  it('loads the names for the target while enabled', async () => {
    const { result } = renderHook(() => useFoodAliases({ foodId: 'f1' }, true));

    expect(result.current.list).toBeNull();
    await waitFor(() => expect(result.current.list).toEqual(list));
    expect(mockListFor).toHaveBeenCalledWith({ foodId: 'f1' });
    expect(result.current.hasError).toBe(false);
  });

  it('stays null and loads nothing when disabled or without a target', async () => {
    const disabled = renderHook(() => useFoodAliases({ foodId: 'f1' }, false));
    const noTarget = renderHook(() => useFoodAliases(null, true));

    await act(async () => {
      await Promise.resolve();
    });

    expect(disabled.result.current.list).toBeNull();
    expect(noTarget.result.current.list).toBeNull();
    expect(mockListFor).not.toHaveBeenCalled();
  });

  it('reloads when refresh is called', async () => {
    const { result } = renderHook(() => useFoodAliases({ mealId: 'm1' }, true));
    await waitFor(() => expect(result.current.list).toEqual(list));

    act(() => result.current.refresh());

    await waitFor(() => expect(mockListFor).toHaveBeenCalledTimes(2));
  });

  it('reloads when the target changes', async () => {
    const { result, rerender } = renderHook(
      ({ target }: { target: { foodId: string } | { mealId: string } }) =>
        useFoodAliases(target, true),
      { initialProps: { target: { foodId: 'f1' } as { foodId: string } | { mealId: string } } }
    );
    await waitFor(() => expect(result.current.list).toEqual(list));

    rerender({ target: { mealId: 'm2' } });

    await waitFor(() => expect(mockListFor).toHaveBeenLastCalledWith({ mealId: 'm2' }));
  });

  it('reports hasError when loading rejects', async () => {
    mockListFor.mockRejectedValueOnce(new Error('db down'));

    const { result } = renderHook(() => useFoodAliases({ foodId: 'f1' }, true));

    await waitFor(() => expect(result.current.hasError).toBe(true));
    expect(result.current.list).toBeNull();
  });
});
