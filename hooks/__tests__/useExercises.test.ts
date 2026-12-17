/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { ExerciseService } from '@/database/services/ExerciseService';
import { useExercises } from '@/hooks/useExercises';

jest.mock('@nozbe/watermelondb', () => ({ Q: {} }));

jest.mock('@/database', () => ({
  database: { get: jest.fn() },
}));

jest.mock('@/database/services/ExerciseService', () => ({
  ExerciseService: {
    getAllExercises: jest.fn(),
    getExercisesPaginatedFiltered: jest.fn(),
    getFrequentlyUsedExercises: jest.fn(),
    searchExercises: jest.fn(),
  },
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const getAllExercises = ExerciseService.getAllExercises as jest.Mock;
const getExercisesPaginatedFiltered = ExerciseService.getExercisesPaginatedFiltered as jest.Mock;
const getFrequentlyUsedExercises = ExerciseService.getFrequentlyUsedExercises as jest.Mock;

const exercises = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-${index}`,
    name: `${prefix}-${index}`,
  }));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useExercises list pagination', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetches bounded database pages and uses one lookahead row for hasMore', async () => {
    getExercisesPaginatedFiltered
      .mockResolvedValueOnce(exercises('first', 41))
      .mockResolvedValueOnce(exercises('second', 11));

    const { result } = renderHook(() =>
      useExercises({
        batchSize: 40,
        enableReactivity: false,
        initialLimit: 40,
        mode: 'list',
      })
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.exercises).toHaveLength(40);
    expect(result.current.hasMore).toBe(true);
    expect(getExercisesPaginatedFiltered).toHaveBeenNthCalledWith(1, 41, 0, {
      muscleGroup: undefined,
      searchTerm: undefined,
    });
    expect(getAllExercises).not.toHaveBeenCalled();

    await act(async () => result.current.loadMore());

    expect(result.current.exercises).toHaveLength(51);
    expect(result.current.hasMore).toBe(false);
    expect(getExercisesPaginatedFiltered).toHaveBeenNthCalledWith(2, 41, 40, {
      muscleGroup: undefined,
      searchTerm: undefined,
    });
    expect(getAllExercises).not.toHaveBeenCalled();
  });
});

describe('useExercises frequent mode', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('keeps the usage ranking instead of re-sorting it for display', async () => {
    getFrequentlyUsedExercises.mockResolvedValueOnce([
      { id: 'user-1', source: 'user', name: 'Zercher' },
      { id: 'app-1', source: 'app', orderIndex: 1, name: 'Bench' },
    ]);

    const { result } = renderHook(() =>
      useExercises({
        initialLimit: 3,
        enableReactivity: false,
        mode: 'frequent',
      })
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(getFrequentlyUsedExercises).toHaveBeenCalledWith(3);
    expect(result.current.exercises.map((e) => e.id)).toEqual(['user-1', 'app-1']);
    expect(result.current.hasMore).toBe(false);
  });
});

describe('useExercises race and duplicate-load guards', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('ignores an older initial search that resolves after a newer search', async () => {
    const firstQuery = deferred<any[]>();
    const secondQuery = deferred<any[]>();

    getExercisesPaginatedFiltered
      .mockImplementationOnce(() => firstQuery.promise)
      .mockImplementationOnce(() => secondQuery.promise);

    const { result, rerender } = renderHook(
      ({ searchTerm }: { searchTerm: string }) =>
        useExercises({
          mode: 'list',
          searchTerm,
          initialLimit: 10,
          enableReactivity: false,
        }),
      { initialProps: { searchTerm: 'bench' } }
    );

    await waitFor(() => expect(getExercisesPaginatedFiltered).toHaveBeenCalledTimes(1));

    rerender({ searchTerm: 'squat' });

    await waitFor(() => expect(getExercisesPaginatedFiltered).toHaveBeenCalledTimes(2));

    await act(async () => {
      secondQuery.resolve(exercises('squat', 2));
      await secondQuery.promise;
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.exercises.map((e) => e.id)).toEqual(['squat-0', 'squat-1']);

    await act(async () => {
      firstQuery.resolve(exercises('bench', 3));
      await firstQuery.promise;
    });

    expect(result.current.exercises.map((e) => e.id)).toEqual(['squat-0', 'squat-1']);
    expect(result.current.isLoading).toBe(false);
  });

  it('does not append stale loadMore results after the filter changes and unblocks loadMore', async () => {
    const stalePage2 = deferred<any[]>();

    getExercisesPaginatedFiltered
      .mockResolvedValueOnce(exercises('chest', 3))
      .mockImplementationOnce(() => stalePage2.promise)
      .mockResolvedValueOnce(exercises('back', 3))
      .mockResolvedValueOnce(exercises('back-p2', 1));

    const { result, rerender } = renderHook(
      ({ muscleGroup }: { muscleGroup: string }) =>
        useExercises({
          mode: 'list',
          muscleGroup,
          initialLimit: 2,
          batchSize: 2,
          enableReactivity: false,
        }),
      { initialProps: { muscleGroup: 'chest' } }
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.exercises.map((e) => e.id)).toEqual(['chest-0', 'chest-1']);

    let staleLoadMore!: Promise<void>;
    act(() => {
      staleLoadMore = result.current.loadMore();
    });

    await waitFor(() => expect(getExercisesPaginatedFiltered).toHaveBeenCalledTimes(2));

    rerender({ muscleGroup: 'back' });

    await waitFor(() => expect(getExercisesPaginatedFiltered).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.exercises.map((e) => e.id)).toEqual(['back-0', 'back-1']);

    await act(async () => {
      stalePage2.resolve(exercises('chest-p2', 2));
      await staleLoadMore;
    });

    expect(result.current.exercises.map((e) => e.id)).toEqual(['back-0', 'back-1']);
    expect(result.current.isLoadingMore).toBe(false);

    await act(async () => {
      await result.current.loadMore();
    });

    expect(result.current.exercises.map((e) => e.id)).toEqual(['back-0', 'back-1', 'back-p2-0']);
  });

  it('fetches once and avoids duplicate rows when loadMore is called twice synchronously', async () => {
    const page2 = deferred<any[]>();

    getExercisesPaginatedFiltered
      .mockResolvedValueOnce(exercises('p1', 3))
      .mockImplementationOnce(() => page2.promise);

    const { result } = renderHook(() =>
      useExercises({
        mode: 'list',
        initialLimit: 2,
        batchSize: 2,
        enableReactivity: false,
      })
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let call1!: Promise<void>;
    let call2!: Promise<void>;
    act(() => {
      call1 = result.current.loadMore();
      call2 = result.current.loadMore();
    });

    await waitFor(() => expect(getExercisesPaginatedFiltered).toHaveBeenCalledTimes(2));

    await act(async () => {
      page2.resolve(exercises('p2', 2));
      await Promise.all([call1, call2]);
    });

    expect(getExercisesPaginatedFiltered).toHaveBeenCalledTimes(2);
    expect(result.current.exercises.map((e) => e.id)).toEqual(['p1-0', 'p1-1', 'p2-0', 'p2-1']);
    expect(result.current.isLoadingMore).toBe(false);
  });
});
