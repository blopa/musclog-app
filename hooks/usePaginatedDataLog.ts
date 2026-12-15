import type { Locale } from 'date-fns';
import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { type AppendedPage, useAppendedPages } from '@/hooks/useAppendedPages';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { localDayStartFromUtcMs } from '@/utils/calendarDate';
import { formatRelativeDay } from '@/utils/formatDateLabels';

export const DATA_LOG_SEARCH_DEBOUNCE_MS = 250;

export type DataLogEntryItem = { id: string; name: string };

export type DataLogEntry<Source> = {
  source: Source;
  dateTimestamp: number;
};

export type DataLogDayGroup<Item extends DataLogEntryItem> = {
  date: string;
  dateTimestamp: number;
  items: Item[];
};

export type DataLogPageRequest<Query> = {
  limit: number;
  offset: number;
  query: Query;
  search: string;
};

export type UsePaginatedDataLogParams<
  Row,
  Source,
  Item extends DataLogEntryItem,
  Query,
  Context,
> = {
  visible: boolean;
  batchSize: number;
  query: Query;
  searchQuery: string;
  searchMode: 'query' | 'client';
  context: Context;
  fetchPage: (request: DataLogPageRequest<Query>) => Promise<Row[]>;
  read: (row: Row) => DataLogEntry<Source> | null | Promise<DataLogEntry<Source> | null>;
  present: (source: Source, context: Context) => Item;
};

export type UsePaginatedDataLogResult<Item extends DataLogEntryItem> = {
  dayGroups: DataLogDayGroup<Item>[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadFailed: boolean;
  searchesLoadedRowsOnly: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
};

const EMPTY_PAGE: AppendedPage<never> = { items: [], rowCount: 0, hasMore: false };

function groupEntries<Source, Item extends DataLogEntryItem, Context>(
  entries: readonly DataLogEntry<Source>[],
  present: (source: Source, context: Context) => Item,
  context: Context,
  needle: string,
  t: TFunction,
  locale: Locale
): DataLogDayGroup<Item>[] {
  const groups = new Map<number, Item[]>();
  const seen = new Set<string>();

  for (const { source, dateTimestamp } of entries) {
    const item = present(source, context);
    if (seen.has(item.id) || (needle && !item.name.toLowerCase().includes(needle))) {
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

export function usePaginatedDataLog<Row, Source, Item extends DataLogEntryItem, Query, Context>({
  visible,
  batchSize,
  query,
  searchQuery,
  searchMode,
  context,
  fetchPage,
  read,
  present,
}: UsePaginatedDataLogParams<Row, Source, Item, Query, Context>): UsePaginatedDataLogResult<Item> {
  const { t } = useTranslation();
  const dateFnsLocale = useDateFnsLocale();
  const trimmedSearch = searchQuery.trim();
  const querySearch = useDebouncedValue(
    searchMode === 'query' ? trimmedSearch : '',
    DATA_LOG_SEARCH_DEBOUNCE_MS
  );
  const input = useMemo(() => ({ query, search: querySearch }), [query, querySearch]);

  const loadPage = async (
    forInput: typeof input,
    offset: number
  ): Promise<AppendedPage<DataLogEntry<Source>>> => {
    const rows = await fetchPage({
      limit: batchSize,
      offset,
      query: forInput.query,
      search: forInput.search,
    });
    const entries = await Promise.all(rows.map((row) => Promise.resolve(read(row))));

    return {
      items: entries.filter((entry): entry is DataLogEntry<Source> => entry !== null),
      rowCount: rows.length,
      hasMore: rows.length === batchSize,
    };
  };

  const first = useKeyedAsync<typeof input, AppendedPage<DataLogEntry<Source>>>(
    visible ? input : null,
    (forInput) => loadPage(forInput, 0),
    EMPTY_PAGE,
    { scope: 'usePaginatedDataLog' }
  );
  const more = useAppendedPages<DataLogEntry<Source>>({
    anchor: first.value,
    rowsBefore: first.value.rowCount,
    hasMoreAfterAnchor: first.value.hasMore,
    enabled: visible && !first.isLoading,
    scope: 'usePaginatedDataLog.loadMore',
    failureMessage: 'Failed to load more entries',
    fetchPage: (offset) => loadPage(input, offset),
  });

  const needle = searchMode === 'client' ? trimmedSearch.toLowerCase() : '';
  const dayGroups = useMemo(
    () =>
      groupEntries(
        [...first.value.items, ...more.items],
        present,
        context,
        needle,
        t,
        dateFnsLocale
      ),
    [first.value.items, more.items, present, context, needle, t, dateFnsLocale]
  );

  return {
    dayGroups,
    isLoading: first.isLoading,
    isLoadingMore: more.isLoadingMore,
    hasMore: more.hasMore,
    loadFailed: first.failed || more.error !== null,
    searchesLoadedRowsOnly: searchMode === 'client',
    loadMore: more.loadMore,
    refresh: first.reload,
  };
}
