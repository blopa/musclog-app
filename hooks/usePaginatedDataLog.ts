import type { Locale } from 'date-fns';
import type { TFunction } from 'i18next';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';
import { localDayStartFromUtcMs } from '@/utils/calendarDate';
import { formatRelativeDay } from '@/utils/formatDateLabels';
import { handleError } from '@/utils/handleError';

export const DATA_LOG_SEARCH_DEBOUNCE_MS = 250;

export type DataLogEntryItem = { id: string; name: string };

export type DataLogEntry<Item extends DataLogEntryItem> = {
  item: Item;
  dateTimestamp: number;
};

export type DataLogDayGroup<Item extends DataLogEntryItem> = {
  date: string;
  dateTimestamp: number;
  items: Item[];
};

export type DataLogPageRequest<Filters> = {
  limit: number;
  offset: number;
  filters: Filters;
  search: string;
};

export type UsePaginatedDataLogParams<Row, Item extends DataLogEntryItem, Filters, Context> = {
  visible: boolean;
  batchSize: number;
  filters: Filters;
  searchQuery: string;
  searchMode: 'query' | 'client';
  context: Context;
  fetchPage: (request: DataLogPageRequest<Filters>) => Promise<Row[]>;
  toEntry: (row: Row, context: Context) => Promise<DataLogEntry<Item> | null>;
};

export type UsePaginatedDataLogResult<Item extends DataLogEntryItem> = {
  dayGroups: DataLogDayGroup<Item>[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  searchesLoadedRowsOnly: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
};

type Page<Item extends DataLogEntryItem> = {
  entries: DataLogEntry<Item>[];
  rowCount: number;
  hasMore: boolean;
};

type MorePages<Item extends DataLogEntryItem> = {
  base: Page<Item> | null;
  entries: DataLogEntry<Item>[];
  rowCount: number;
  hasMore: boolean | null;
  isLoading: boolean;
};

const EMPTY_PAGE: Page<never> = { entries: [], rowCount: 0, hasMore: false };
const NO_MORE_PAGES: MorePages<never> = {
  base: null,
  entries: [],
  rowCount: 0,
  hasMore: null,
  isLoading: false,
};

function groupEntries<Item extends DataLogEntryItem>(
  entries: readonly DataLogEntry<Item>[],
  t: TFunction,
  locale: Locale
): DataLogDayGroup<Item>[] {
  const groups = new Map<number, Item[]>();
  const seen = new Set<string>();

  for (const { item, dateTimestamp } of entries) {
    if (seen.has(item.id)) {
      continue;
    }

    seen.add(item.id);
    const day = localDayStartFromUtcMs(dateTimestamp);
    const group = groups.get(day);
    if (group) {
      group.push(item);
    } else {
      groups.set(day, [item]);
    }
  }

  return [...groups.entries()]
    .sort(([a], [b]) => b - a)
    .map(([dateTimestamp, items]) => ({
      date: formatRelativeDay(dateTimestamp, t, locale),
      dateTimestamp,
      items,
    }));
}

export function usePaginatedDataLog<Row, Item extends DataLogEntryItem, Filters, Context>({
  visible,
  batchSize,
  filters,
  searchQuery,
  searchMode,
  context,
  fetchPage,
  toEntry,
}: UsePaginatedDataLogParams<Row, Item, Filters, Context>): UsePaginatedDataLogResult<Item> {
  const { t } = useTranslation();
  const dateFnsLocale = useDateFnsLocale();
  const trimmedSearch = searchQuery.trim();
  const querySearch = useDebouncedValue(
    searchMode === 'query' ? trimmedSearch : '',
    DATA_LOG_SEARCH_DEBOUNCE_MS
  );

  const input = useMemo(
    () => ({ filters, search: querySearch, context }),
    [filters, querySearch, context]
  );

  const loadPage = useCallback(
    async (forInput: typeof input, offset: number): Promise<Page<Item>> => {
      const rows = await fetchPage({
        limit: batchSize,
        offset,
        filters: forInput.filters,
        search: forInput.search,
      });
      const entries = await Promise.all(rows.map((row) => toEntry(row, forInput.context)));

      return {
        entries: entries.filter((entry): entry is DataLogEntry<Item> => entry !== null),
        rowCount: rows.length,
        hasMore: rows.length === batchSize,
      };
    },
    [batchSize, fetchPage, toEntry]
  );

  const first = useKeyedAsync<typeof input, Page<Item>>(
    visible ? input : null,
    (forInput) => loadPage(forInput, 0),
    EMPTY_PAGE,
    { scope: 'usePaginatedDataLog' }
  );
  const [more, setMore] = useKeyedState<MorePages<Item>>(() => NO_MORE_PAGES, [first.value]);

  const hasMore = more.hasMore ?? first.value.hasMore;
  const isLoading = first.isLoading;

  const loadMore = useCallback(async () => {
    if (!visible || isLoading || more.isLoading || !hasMore) {
      return;
    }

    const base = first.value;
    setMore((previous) => ({ ...previous, base, isLoading: true }));

    try {
      const page = await loadPage(input, base.rowCount + more.rowCount);
      setMore((previous) =>
        previous.base === base
          ? {
              base,
              entries: [...previous.entries, ...page.entries],
              rowCount: previous.rowCount + page.rowCount,
              hasMore: page.hasMore,
              isLoading: false,
            }
          : previous
      );
    } catch (error) {
      handleError(error, 'usePaginatedDataLog.loadMore', { showSnackbar: false });
      setMore((previous) =>
        previous.base === base ? { ...previous, hasMore: false, isLoading: false } : previous
      );
    }
  }, [visible, isLoading, more, hasMore, first.value, input, loadPage, setMore]);

  const dayGroups = useMemo(() => {
    const needle = searchMode === 'client' ? trimmedSearch.toLowerCase() : '';
    const entries = [...first.value.entries, ...more.entries];

    return groupEntries(
      needle ? entries.filter((entry) => entry.item.name.toLowerCase().includes(needle)) : entries,
      t,
      dateFnsLocale
    );
  }, [first.value.entries, more.entries, searchMode, trimmedSearch, t, dateFnsLocale]);

  return {
    dayGroups,
    isLoading,
    isLoadingMore: more.isLoading,
    hasMore,
    searchesLoadedRowsOnly: searchMode === 'client',
    loadMore,
    refresh: first.reload,
  };
}
