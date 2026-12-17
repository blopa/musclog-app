/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { useWorkoutTemplates } from '@/hooks/useWorkoutTemplates';

type FakeTemplate = { id: string; name: string };
let subscribeNext: (val: FakeTemplate[]) => void;
let unsubscribeFn: jest.Mock;

const createMockObservable = (initialEmit: FakeTemplate[]) => ({
  subscribe: (handlers: { next: (v: FakeTemplate[]) => void; error?: (e: unknown) => void }) => {
    subscribeNext = handlers.next;
    handlers.next(initialEmit);
    unsubscribeFn = jest.fn();
    return { unsubscribe: unsubscribeFn };
  },
});

const mockQuery = {
  // Paginated mode narrows the change-watching query with `.extend(Q.take(1))` before
  // observing it; a real WatermelonDB Query returns another Query from `extend`.
  extend: jest.fn(() => mockQuery),
  observe: jest.fn(),
};

const mockCollection = {
  query: jest.fn(() => mockQuery),
};

jest.mock('../../database/database-instance', () => ({
  database: {
    get: jest.fn(() => mockCollection),
  },
}));

jest.mock('../../database/services/WorkoutTemplateService', () => ({
  WorkoutTemplateService: {
    getAllTemplatesWithMetadata: jest.fn(),
    getTemplatesWithMetadataPaginated: jest.fn(),
  },
}));

describe('useWorkoutTemplates', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery.observe.mockReturnValue(createMockObservable([]));
    (WorkoutTemplateService.getAllTemplatesWithMetadata as jest.Mock).mockResolvedValue([]);
    (WorkoutTemplateService.getTemplatesWithMetadataPaginated as jest.Mock).mockResolvedValue([]);
  });

  it('returns empty templates and isLoading false after first emit when no templates', async () => {
    const { result } = renderHook(() => useWorkoutTemplates());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.templates).toEqual([]);
    expect(result.current.error).toBe(null);
  });

  it('returns templates with metadata when available', async () => {
    const mockTemplates = [
      {
        id: '1',
        name: 'Push Day',
        exerciseCount: 5,
        lastCompleted: 'Today',
        lastCompletedTimestamp: Date.now(),
        duration: '45m',
      },
      {
        id: '2',
        name: 'Pull Day',
        exerciseCount: 6,
        lastCompleted: 'Yesterday',
        lastCompletedTimestamp: Date.now() - 86400000,
        duration: '50m',
      },
    ];

    (WorkoutTemplateService.getAllTemplatesWithMetadata as jest.Mock).mockResolvedValue(
      mockTemplates
    );

    mockQuery.observe.mockReturnValue(createMockObservable([{ id: '1', name: 'Push Day' }]));

    const { result } = renderHook(() => useWorkoutTemplates());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.templates).toEqual(mockTemplates);
    expect(result.current.error).toBe(null);
    expect(WorkoutTemplateService.getAllTemplatesWithMetadata).toHaveBeenCalled();
  });

  it('handles error by setting error state and empty templates', async () => {
    const errorMessage = 'Failed to fetch templates';
    (WorkoutTemplateService.getAllTemplatesWithMetadata as jest.Mock).mockRejectedValue(
      new Error(errorMessage)
    );

    const { result } = renderHook(() => useWorkoutTemplates());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.templates).toEqual([]);
    expect(result.current.error).toBe(errorMessage);
  });

  it('handles subscription error by setting error state', async () => {
    let errorHandler: (e: unknown) => void;
    const mockObs = {
      subscribe: (handlers: {
        next: (v: FakeTemplate[]) => void;
        error?: (e: unknown) => void;
      }) => {
        subscribeNext = handlers.next;
        errorHandler = handlers.error!;
        setTimeout(() => errorHandler(new Error('db error')), 0);
        unsubscribeFn = jest.fn();
        return { unsubscribe: unsubscribeFn };
      },
    };
    mockQuery.observe.mockReturnValue(mockObs);

    const { result } = renderHook(() => useWorkoutTemplates());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.templates).toEqual([]);
    expect(result.current.error).toBe('db error');
  });

  it('unsubscribes on unmount', async () => {
    const { unmount } = renderHook(() => useWorkoutTemplates());

    await waitFor(() => {
      expect(unsubscribeFn).toBeDefined();
    });

    unmount();
    expect(unsubscribeFn).toHaveBeenCalled();
  });

  it('updates templates when observable emits new data', async () => {
    const initialTemplates = [{ id: '1', name: 'Push Day' }];
    const updatedTemplates = [
      {
        id: '1',
        name: 'Push Day',
        exerciseCount: 5,
        lastCompleted: 'Today',
      },
      {
        id: '2',
        name: 'Pull Day',
        exerciseCount: 6,
        lastCompleted: 'Yesterday',
      },
    ];

    (WorkoutTemplateService.getAllTemplatesWithMetadata as jest.Mock)
      .mockResolvedValueOnce([{ id: '1', name: 'Push Day', exerciseCount: 5 }])
      .mockResolvedValueOnce(updatedTemplates);

    mockQuery.observe.mockReturnValue(createMockObservable(initialTemplates));

    const { result } = renderHook(() => useWorkoutTemplates());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    act(() => {
      subscribeNext([
        { id: '1', name: 'Push Day' },
        { id: '2', name: 'Pull Day' },
      ]);
    });

    await waitFor(() => {
      expect(result.current.templates).toEqual(updatedTemplates);
    });

    expect(WorkoutTemplateService.getAllTemplatesWithMetadata).toHaveBeenCalledTimes(2);
  });

  describe('paginated mode', () => {
    it('returns paginated templates with loadMore functionality', async () => {
      const initialTemplates = [
        {
          id: '1',
          name: 'Push Day',
          exerciseCount: 5,
          lastCompleted: 'Today',
          lastCompletedTimestamp: Date.now(),
          duration: '45m',
        },
        {
          id: '2',
          name: 'Pull Day',
          exerciseCount: 6,
          lastCompleted: 'Yesterday',
          lastCompletedTimestamp: Date.now() - 86400000,
          duration: '50m',
        },
      ];

      const moreTemplates = [
        {
          id: '3',
          name: 'Leg Day',
          exerciseCount: 7,
          lastCompleted: '2 days ago',
          lastCompletedTimestamp: Date.now() - 172800000,
          duration: '60m',
        },
      ];

      const allTemplates = [...initialTemplates, ...moreTemplates];
      (WorkoutTemplateService.getTemplatesWithMetadataPaginated as jest.Mock).mockImplementation(
        async (limit?: number, offset?: number) => {
          const from = offset ?? 0;
          return limit === undefined
            ? allTemplates.slice(from)
            : allTemplates.slice(from, from + limit);
        }
      );

      mockQuery.observe.mockReturnValue(createMockObservable([{ id: '1', name: 'Push Day' }]));

      const { result } = renderHook(() =>
        useWorkoutTemplates({ mode: 'paginated', initialLimit: 2, batchSize: 1 })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.templates).toEqual(initialTemplates);
      expect(result.current.hasMore).toBe(true);
      expect(result.current.isLoadingMore).toBe(false);
      expect(result.current.error).toBe(null);

      await act(async () => {
        await result.current.loadMore();
      });

      await waitFor(() => {
        expect(result.current.isLoadingMore).toBe(false);
      });

      expect(result.current.templates).toHaveLength(3);
      expect(result.current.templates[2]).toEqual(moreTemplates[0]);
    });

    it('handles getAll flag to fetch all templates without pagination', async () => {
      const allTemplates = [
        {
          id: '1',
          name: 'Push Day',
          exerciseCount: 5,
        },
        {
          id: '2',
          name: 'Pull Day',
          exerciseCount: 6,
        },
        {
          id: '3',
          name: 'Leg Day',
          exerciseCount: 7,
        },
      ];

      (WorkoutTemplateService.getTemplatesWithMetadataPaginated as jest.Mock).mockResolvedValue(
        allTemplates
      );

      mockQuery.observe.mockReturnValue(createMockObservable([{ id: '1', name: 'Push Day' }]));

      const { result } = renderHook(() => useWorkoutTemplates({ mode: 'paginated', getAll: true }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.templates).toEqual(allTemplates);
      expect(result.current.hasMore).toBe(false);
      expect(WorkoutTemplateService.getTemplatesWithMetadataPaginated).toHaveBeenCalledWith(
        undefined,
        undefined,
        'active'
      );
    });

    it('handles error in paginated mode', async () => {
      const errorMessage = 'Failed to fetch templates';
      (WorkoutTemplateService.getTemplatesWithMetadataPaginated as jest.Mock).mockRejectedValue(
        new Error(errorMessage)
      );

      mockQuery.observe.mockReturnValue(createMockObservable([{ id: '1', name: 'Push Day' }]));

      const { result } = renderHook(() => useWorkoutTemplates({ mode: 'paginated' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.templates).toEqual([]);
      expect(result.current.error).toBe(errorMessage);
    });

    it('does not load more when getAll is true', async () => {
      const allTemplates = [
        {
          id: '1',
          name: 'Push Day',
          exerciseCount: 5,
        },
      ];

      (WorkoutTemplateService.getTemplatesWithMetadataPaginated as jest.Mock).mockResolvedValue(
        allTemplates
      );

      mockQuery.observe.mockReturnValue(createMockObservable([{ id: '1', name: 'Push Day' }]));

      const { result } = renderHook(() => useWorkoutTemplates({ mode: 'paginated', getAll: true }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const initialCallCount = (
        WorkoutTemplateService.getTemplatesWithMetadataPaginated as jest.Mock
      ).mock.calls.length;

      await act(async () => {
        await result.current.loadMore();
      });

      expect(WorkoutTemplateService.getTemplatesWithMetadataPaginated).toHaveBeenCalledTimes(
        initialCallCount
      );
    });

    function deferred<T>() {
      let resolve!: (value: T) => void;
      let reject!: (reason?: unknown) => void;
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    }

    it('ignores an older initial load that resolves after a scope change', async () => {
      const activeFirst = deferred<any[]>();
      const archivedFirst = deferred<any[]>();

      (WorkoutTemplateService.getTemplatesWithMetadataPaginated as jest.Mock)
        .mockImplementationOnce(() => activeFirst.promise)
        .mockImplementationOnce(() => archivedFirst.promise)
        .mockResolvedValue([]);

      const { result, rerender } = renderHook(
        ({ scope }: { scope: 'active' | 'archived' }) =>
          useWorkoutTemplates({
            mode: 'paginated',
            initialLimit: 2,
            scope,
            enableReactivity: false,
          }),
        { initialProps: { scope: 'active' as 'active' | 'archived' } }
      );

      await waitFor(() =>
        expect(WorkoutTemplateService.getTemplatesWithMetadataPaginated).toHaveBeenCalledTimes(1)
      );

      rerender({ scope: 'archived' });

      await waitFor(() =>
        expect(WorkoutTemplateService.getTemplatesWithMetadataPaginated).toHaveBeenCalledTimes(2)
      );

      await act(async () => {
        archivedFirst.resolve([{ id: 'arch-1', name: 'Archived', exerciseCount: 3 }]);
        await archivedFirst.promise;
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.templates.map((t) => t.id)).toEqual(['arch-1']);

      await act(async () => {
        activeFirst.resolve([{ id: 'act-1', name: 'Active', exerciseCount: 4 }]);
        await activeFirst.promise;
      });

      expect(result.current.templates.map((t) => t.id)).toEqual(['arch-1']);
      expect(result.current.isLoading).toBe(false);
    });

    it('does not append stale loadMore rows after a scope change and unblocks loadMore', async () => {
      const stalePage2 = deferred<any[]>();

      (WorkoutTemplateService.getTemplatesWithMetadataPaginated as jest.Mock)
        .mockResolvedValueOnce([
          { id: 'act-1', name: 'A1', exerciseCount: 1 },
          { id: 'act-2', name: 'A2', exerciseCount: 1 },
        ])
        .mockResolvedValueOnce([{ id: 'act-3', name: 'A3', exerciseCount: 1 }]) // lookahead
        .mockImplementationOnce(() => stalePage2.promise)
        .mockResolvedValueOnce([
          { id: 'arch-1', name: 'R1', exerciseCount: 1 },
          { id: 'arch-2', name: 'R2', exerciseCount: 1 },
        ])
        .mockResolvedValueOnce([{ id: 'arch-3', name: 'R3', exerciseCount: 1 }]) // lookahead
        .mockResolvedValueOnce([{ id: 'arch-3', name: 'R3', exerciseCount: 1 }]); // next loadMore

      const { result, rerender } = renderHook(
        ({ scope }: { scope: 'active' | 'archived' }) =>
          useWorkoutTemplates({
            mode: 'paginated',
            initialLimit: 2,
            batchSize: 2,
            scope,
            enableReactivity: false,
          }),
        { initialProps: { scope: 'active' as 'active' | 'archived' } }
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.hasMore).toBe(true);

      let staleLoadMore!: Promise<void>;
      act(() => {
        staleLoadMore = result.current.loadMore();
      });

      await waitFor(() =>
        expect(WorkoutTemplateService.getTemplatesWithMetadataPaginated).toHaveBeenCalledWith(
          2,
          2,
          'active'
        )
      );

      rerender({ scope: 'archived' });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.templates.map((t) => t.id)).toEqual(['arch-1', 'arch-2']);

      await act(async () => {
        stalePage2.resolve([{ id: 'act-3', name: 'A3', exerciseCount: 1 }]);
        await staleLoadMore;
      });

      expect(result.current.templates.map((t) => t.id)).toEqual(['arch-1', 'arch-2']);
      expect(result.current.isLoadingMore).toBe(false);

      await act(async () => {
        await result.current.loadMore();
      });

      expect(result.current.templates.map((t) => t.id)).toEqual(['arch-1', 'arch-2', 'arch-3']);
    });

    it('fetches once and avoids duplicate rows when loadMore is called twice synchronously', async () => {
      const page2 = deferred<any[]>();

      (WorkoutTemplateService.getTemplatesWithMetadataPaginated as jest.Mock)
        .mockResolvedValueOnce([
          { id: 't1', name: 'T1', exerciseCount: 1 },
          { id: 't2', name: 'T2', exerciseCount: 1 },
        ])
        .mockResolvedValueOnce([{ id: 't3', name: 'T3', exerciseCount: 1 }]) // lookahead
        .mockImplementationOnce(() => page2.promise);

      const { result } = renderHook(() =>
        useWorkoutTemplates({
          mode: 'paginated',
          initialLimit: 2,
          batchSize: 2,
          enableReactivity: false,
        })
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.hasMore).toBe(true);

      const callsBefore = (WorkoutTemplateService.getTemplatesWithMetadataPaginated as jest.Mock)
        .mock.calls.length;

      let call1!: Promise<void>;
      let call2!: Promise<void>;
      act(() => {
        call1 = result.current.loadMore();
        call2 = result.current.loadMore();
      });

      await waitFor(() =>
        expect(WorkoutTemplateService.getTemplatesWithMetadataPaginated).toHaveBeenCalledTimes(
          callsBefore + 1
        )
      );

      await act(async () => {
        page2.resolve([{ id: 't3', name: 'T3', exerciseCount: 1 }]);
        await Promise.all([call1, call2]);
      });

      expect(WorkoutTemplateService.getTemplatesWithMetadataPaginated).toHaveBeenCalledTimes(
        callsBefore + 1
      );
      expect(result.current.templates.map((t) => t.id)).toEqual(['t1', 't2', 't3']);
      expect(result.current.isLoadingMore).toBe(false);
    });
  });
});
