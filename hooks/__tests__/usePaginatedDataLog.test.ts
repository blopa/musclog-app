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
type Query = { tag: string };
type Context = { suffix: string };

const DAY = 86_400_000;
const PLAIN: Context = { suffix: '' };
const BASE_QUERY: Query = { tag: 'all' };

const read = async (row: Row): Promise<DataLogEntry<Row> | null> =>
  row.name === 'broken' ? null : { source: row, dateTimestamp: row.at };

const present = (row: Row, context: Context): Item => ({
  id: row.id,
  name: `${row.name}${context.suffix}`,
});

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

type Props = { query: Query; searchQuery: string; visible: boolean; context?: Context };

function setup(
  fetchPage: (request: DataLogPageRequest<Query>) => Promise<Row[]>,
  initial: { query?: Query; searchQuery?: string; searchMode?: 'query' | 'client' } = {}
) {
  return renderHook(
    (props: Props) =>
      usePaginatedDataLog({
        visible: props.visible,
        batchSize: 3,
        query: props.query,
        searchQuery: props.searchQuery,
        searchMode: initial.searchMode ?? 'query',
        context: props.context ?? PLAIN,
        fetchPage,
        read,
        present,
      }),
    {
      initialProps: {
        query: initial.query ?? BASE_QUERY,
        searchQuery: initial.searchQuery ?? '',
        visible: true,
      } as Props,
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
      query: BASE_QUERY,
      search: '',
    });
    expect(ids(hook)).toEqual(['row-0', 'row-1', 'row-2']);
    expect(hook.result.current.dayGroups).toHaveLength(3);
    expect(hook.result.current.hasMore).toBe(true);
  });

  it('reports a first page that failed to load', async () => {
    const hook = setup(async () => {
      throw new Error('db down');
    });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    expect(hook.result.current.loadFailed).toBe(true);
    expect(hook.result.current.dayGroups).toEqual([]);
  });

  it('reports a "load more" that failed and keeps the rows already shown', async () => {
    const hook = setup(async ({ offset }: DataLogPageRequest<Query>) => {
      if (offset === 0) {
        return makeRows(3);
      }

      throw new Error('db down');
    });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    expect(hook.result.current.loadFailed).toBe(false);

    await act(async () => {
      await hook.result.current.loadMore();
    });

    expect(hook.result.current.loadFailed).toBe(true);
    expect(ids(hook)).toEqual(['row-0', 'row-1', 'row-2']);
  });

  it('has no more pages after a short page', async () => {
    const hook = setup(async () => makeRows(2));
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    expect(hook.result.current.hasMore).toBe(false);
  });

  it('loads more with the offset of the rows fetched and keeps the query', async () => {
    const fetchPage = jest.fn(async ({ offset }: DataLogPageRequest<Query>) =>
      offset === 0 ? makeRows(3) : makeRows(1, 'more', 3)
    );
    const query = { tag: 'x' };
    const hook = setup(fetchPage, { query });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    await act(async () => {
      await hook.result.current.loadMore();
    });

    expect(fetchPage).toHaveBeenLastCalledWith({ limit: 3, offset: 3, query, search: '' });
    expect(ids(hook)).toEqual(['row-0', 'row-1', 'row-2', 'more-0']);
    expect(hook.result.current.hasMore).toBe(false);
  });

  it('counts dropped rows toward the offset', async () => {
    const fetchPage = jest.fn(async ({ offset }: DataLogPageRequest<Query>) =>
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

  it('starts over from the first page when the query changes', async () => {
    const fetchPage = jest.fn(async ({ query, offset }: DataLogPageRequest<Query>) =>
      makeRows(3, `${query.tag}-${offset}`)
    );
    const hook = setup(fetchPage);
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    await act(async () => {
      await hook.result.current.loadMore();
    });
    expect(ids(hook)).toHaveLength(6);

    hook.rerender({ query: { tag: 'b' }, searchQuery: '', visible: true });

    expect(hook.result.current.isLoading).toBe(true);
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    expect(ids(hook)).toEqual(['b-0-0', 'b-0-1', 'b-0-2']);
    expect(fetchPage).toHaveBeenLastCalledWith({
      limit: 3,
      offset: 0,
      query: { tag: 'b' },
      search: '',
    });
  });

  it('ignores an answer to an older request', async () => {
    const slow = deferred<Row[]>();
    const fetchPage = jest.fn(({ query }: DataLogPageRequest<Query>) =>
      query.tag === 'slow' ? slow.promise : Promise.resolve(makeRows(1, query.tag))
    );
    const hook = setup(fetchPage, { query: { tag: 'slow' } });

    hook.rerender({ query: { tag: 'fast' }, searchQuery: '', visible: true });
    await waitFor(() => expect(ids(hook)).toEqual(['fast-0']));

    await act(async () => {
      slow.resolve(makeRows(3, 'slow'));
    });

    expect(ids(hook)).toEqual(['fast-0']);
  });

  it('drops a "load more" page that lands after the query changed', async () => {
    const late = deferred<Row[]>();
    const fetchPage = jest.fn(({ query, offset }: DataLogPageRequest<Query>) => {
      if (offset > 0) {
        return late.promise;
      }

      return Promise.resolve(makeRows(3, query.tag));
    });
    const hook = setup(fetchPage, { query: { tag: 'a' } });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    let pending!: Promise<void>;
    act(() => {
      pending = hook.result.current.loadMore();
    });
    hook.rerender({ query: { tag: 'b' }, searchQuery: '', visible: true });
    await waitFor(() => expect(ids(hook)).toEqual(['b-0', 'b-1', 'b-2']));

    await act(async () => {
      late.resolve(makeRows(2, 'late'));
      await pending;
    });

    expect(ids(hook)).toEqual(['b-0', 'b-1', 'b-2']);
    expect(hook.result.current.isLoadingMore).toBe(false);
  });

  it('fetches one page when "load more" is called twice before the first answer', async () => {
    const more = deferred<Row[]>();
    const fetchPage = jest.fn(({ offset }: DataLogPageRequest<Query>) =>
      offset === 0 ? Promise.resolve(makeRows(3)) : more.promise
    );
    const hook = setup(fetchPage);
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

    let first!: Promise<void>;
    let second!: Promise<void>;
    act(() => {
      first = hook.result.current.loadMore();
      second = hook.result.current.loadMore();
    });
    await act(async () => {
      more.resolve(makeRows(1, 'more', 3));
      await Promise.all([first, second]);
    });

    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(ids(hook)).toEqual(['row-0', 'row-1', 'row-2', 'more-0']);
  });

  it('presents the loaded rows again for a new context without reading anything', async () => {
    const fetchPage = jest.fn(async () => makeRows(2));
    const hook = setup(fetchPage);
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    fetchPage.mockClear();

    hook.rerender({
      query: BASE_QUERY,
      searchQuery: '',
      visible: true,
      context: { suffix: '!' },
    });

    expect(hook.result.current.isLoading).toBe(false);
    expect(
      hook.result.current.dayGroups.flatMap((group) => group.items.map((i) => i.name))
    ).toEqual(['row 0!', 'row 1!']);
    expect(fetchPage).not.toHaveBeenCalled();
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

      hook.rerender({ query: BASE_QUERY, searchQuery: ' ba', visible: true });
      hook.rerender({ query: BASE_QUERY, searchQuery: ' bar ', visible: true });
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

    hook.rerender({ query: BASE_QUERY, searchQuery: 'ROW 1', visible: true });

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
    const fetchPage = jest.fn(async ({ offset }: DataLogPageRequest<Query>) =>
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

    hook.rerender({ query: BASE_QUERY, searchQuery: '', visible: false });

    expect(hook.result.current.isLoading).toBe(false);
    expect(ids(hook)).toEqual([]);
    expect(fetchPage).not.toHaveBeenCalled();
  });
});
