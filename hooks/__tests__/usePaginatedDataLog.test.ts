import { act, renderHook, waitFor } from '@testing-library/react';

import {
  type DataLogEntry,
  type DataLogPageRequest,
  usePaginatedDataLog,
} from '@/hooks/usePaginatedDataLog';

jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/utils/handleError', () => ({
  handleError: jest.fn(),
}));
jest.mock('@/utils/formatDateLabels', () => ({
  formatRelativeDay: (timestamp: number) => `day-${timestamp}`,
}));

type Row = { id: string; name: string; at: number };
type Item = { id: string; name: string };
type Filters = { tag: string };

const DAY = 86_400_000;
const context = { suffix: '' };
const BASE_FILTERS: Filters = { tag: 'all' };

const toEntry = async (row: Row): Promise<DataLogEntry<Item> | null> =>
  row.name === 'broken' ? null : { item: { id: row.id, name: row.name }, dateTimestamp: row.at };

const makeRows = (count: number, prefix = 'row', dayOffset = 0): Row[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-${index}`,
    name: `${prefix} ${index}`,
    at: new Date(2026, 5, 10).getTime() - (dayOffset + index) * DAY,
  }));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

function setup(
  fetchPage: (request: DataLogPageRequest<Filters>) => Promise<Row[]>,
  initial: { filters?: Filters; searchQuery?: string; searchMode?: 'query' | 'client' } = {}
) {
  return renderHook(
    (props: { filters: Filters; searchQuery: string; visible: boolean }) =>
      usePaginatedDataLog({
        visible: props.visible,
        batchSize: 3,
        filters: props.filters,
        searchQuery: props.searchQuery,
        searchMode: initial.searchMode ?? 'query',
        context,
        fetchPage,
        toEntry,
      }),
    {
      initialProps: {
        filters: initial.filters ?? BASE_FILTERS,
        searchQuery: initial.searchQuery ?? '',
        visible: true,
      },
    }
  );
}

const ids = (hook: ReturnType<typeof setup>) =>
  hook.result.current.dayGroups.flatMap((group) => group.items.map((item) => item.id));

describe('usePaginatedDataLog', () => {
  it('loads a page, groups it by day and reports hasMore from a full page', async () => {
    const fetchPage = jest.fn(async () => makeRows(3));
    const hook = setup(fetchPage);

    expect(hook.result.current.isLoading).toBe(true);
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    expect(fetchPage).toHaveBeenCalledWith({
      limit: 3,
      offset: 0,
      filters: BASE_FILTERS,
      search: '',
    });
    expect(ids(hook)).toEqual(['row-0', 'row-1', 'row-2']);
    expect(hook.result.current.dayGroups).toHaveLength(3);
    expect(hook.result.current.hasMore).toBe(true);
  });

  it('has no more pages after a short page', async () => {
    const hook = setup(async () => makeRows(2));
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    expect(hook.result.current.hasMore).toBe(false);
  });

  it('loads more with the offset of the rows fetched and keeps the filters', async () => {
    const fetchPage = jest.fn(async ({ offset }: DataLogPageRequest<Filters>) =>
      offset === 0 ? makeRows(3) : makeRows(1, 'more', 3)
    );
    const filters = { tag: 'x' };
    const hook = setup(fetchPage, { filters });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    await act(async () => {
      await hook.result.current.loadMore();
    });

    expect(fetchPage).toHaveBeenLastCalledWith({ limit: 3, offset: 3, filters, search: '' });
    expect(ids(hook)).toEqual(['row-0', 'row-1', 'row-2', 'more-0']);
    expect(hook.result.current.hasMore).toBe(false);
  });

  it('counts dropped rows toward the offset', async () => {
    const fetchPage = jest.fn(async ({ offset }: DataLogPageRequest<Filters>) =>
      offset === 0 ? [...makeRows(2), { id: 'x', name: 'broken', at: 0 }] : makeRows(1, 'more')
    );
    const hook = setup(fetchPage);
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    expect(ids(hook)).toEqual(['row-0', 'row-1']);

    await act(async () => {
      await hook.result.current.loadMore();
    });

    expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 3 }));
  });

  it('starts over from the first page when the filters change', async () => {
    const fetchPage = jest.fn(async ({ filters, offset }: DataLogPageRequest<Filters>) =>
      makeRows(3, `${filters.tag}-${offset}`)
    );
    const hook = setup(fetchPage);
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    await act(async () => {
      await hook.result.current.loadMore();
    });
    expect(ids(hook)).toHaveLength(6);

    hook.rerender({ filters: { tag: 'b' }, searchQuery: '', visible: true });

    expect(hook.result.current.isLoading).toBe(true);
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    expect(ids(hook)).toEqual(['b-0-0', 'b-0-1', 'b-0-2']);
    expect(fetchPage).toHaveBeenLastCalledWith({
      limit: 3,
      offset: 0,
      filters: { tag: 'b' },
      search: '',
    });
  });

  it('ignores an answer to an older request', async () => {
    const slow = deferred<Row[]>();
    const fetchPage = jest.fn(({ filters }: DataLogPageRequest<Filters>) =>
      filters.tag === 'slow' ? slow.promise : Promise.resolve(makeRows(1, filters.tag))
    );
    const hook = setup(fetchPage, { filters: { tag: 'slow' } });

    hook.rerender({ filters: { tag: 'fast' }, searchQuery: '', visible: true });
    await waitFor(() => expect(ids(hook)).toEqual(['fast-0']));

    await act(async () => {
      slow.resolve(makeRows(3, 'slow'));
    });

    expect(ids(hook)).toEqual(['fast-0']);
  });

  it('drops a "load more" page that lands after the filters changed', async () => {
    const late = deferred<Row[]>();
    const fetchPage = jest.fn(({ filters, offset }: DataLogPageRequest<Filters>) => {
      if (offset > 0) {
        return late.promise;
      }

      return Promise.resolve(makeRows(3, filters.tag));
    });
    const hook = setup(fetchPage, { filters: { tag: 'a' } });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    let pending!: Promise<void>;
    act(() => {
      pending = hook.result.current.loadMore();
    });
    hook.rerender({ filters: { tag: 'b' }, searchQuery: '', visible: true });
    await waitFor(() => expect(ids(hook)).toEqual(['b-0', 'b-1', 'b-2']));

    await act(async () => {
      late.resolve(makeRows(2, 'late'));
      await pending;
    });

    expect(ids(hook)).toEqual(['b-0', 'b-1', 'b-2']);
    expect(hook.result.current.isLoadingMore).toBe(false);
  });

  it('sends a debounced, trimmed search to the query', async () => {
    jest.useFakeTimers();
    try {
      const fetchPage = jest.fn(async () => makeRows(1));
      const hook = setup(fetchPage);
      await act(async () => {
        await jest.advanceTimersByTimeAsync(300);
      });
      fetchPage.mockClear();

      hook.rerender({ filters: BASE_FILTERS, searchQuery: ' ba', visible: true });
      hook.rerender({ filters: BASE_FILTERS, searchQuery: ' bar ', visible: true });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(100);
      });
      expect(fetchPage).not.toHaveBeenCalled();

      await act(async () => {
        await jest.advanceTimersByTimeAsync(300);
      });

      expect(fetchPage).toHaveBeenCalledTimes(1);
      expect(fetchPage).toHaveBeenCalledWith(expect.objectContaining({ search: 'bar', offset: 0 }));
    } finally {
      jest.useRealTimers();
    }
  });

  it('filters the loaded rows by name in client mode without refetching', async () => {
    const fetchPage = jest.fn(async () => makeRows(3));
    const hook = setup(fetchPage, { searchMode: 'client' });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    fetchPage.mockClear();

    hook.rerender({ filters: BASE_FILTERS, searchQuery: 'ROW 1', visible: true });

    expect(ids(hook)).toEqual(['row-1']);
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it('refresh reloads the first page', async () => {
    const fetchPage = jest.fn(async () => makeRows(1));
    const hook = setup(fetchPage);
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    let refreshed: Promise<void> | undefined;
    act(() => {
      refreshed = hook.result.current.refresh();
    });
    await act(async () => {
      await refreshed;
    });

    expect(hook.result.current.isLoading).toBe(false);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('refresh drops the "load more" pages and starts from the first page again', async () => {
    const fetchPage = jest.fn(async ({ offset }: DataLogPageRequest<Filters>) =>
      makeRows(3, `r${offset}`)
    );
    const hook = setup(fetchPage);
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    await act(async () => {
      await hook.result.current.loadMore();
    });
    expect(ids(hook)).toHaveLength(6);

    let refreshed: Promise<void> | undefined;
    act(() => {
      refreshed = hook.result.current.refresh();
    });
    await act(async () => {
      await refreshed;
    });

    expect(ids(hook)).toHaveLength(3);
  });

  it('says whether the search can only match the rows already loaded', async () => {
    const hook = setup(
      jest.fn(async () => makeRows(1)),
      { searchMode: 'client' }
    );
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    expect(hook.result.current.searchesLoadedRowsOnly).toBe(true);
  });

  it('does not load while hidden', async () => {
    const fetchPage = jest.fn(async () => makeRows(1));
    const hook = setup(fetchPage);
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    fetchPage.mockClear();

    hook.rerender({ filters: BASE_FILTERS, searchQuery: '', visible: false });

    expect(hook.result.current.isLoading).toBe(false);
    expect(ids(hook)).toEqual([]);
    expect(fetchPage).not.toHaveBeenCalled();
  });
});
