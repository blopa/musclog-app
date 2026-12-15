import type { Locale } from 'date-fns';
import type { TFunction } from 'i18next';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';
import { localDayStartFromUtcMs } from '@/utils/calendarDate';
import { formatRelativeDay } from '@/utils/formatDateLabels';

export const DATA_LOG_SEARCH_DEBOUNCE_MS = 250;

/** What the list needs from every row: a stable id and the name the search matches. */
export type DataLogEntryItem = { id: string; name: string };

export type DataLogEntry<Item extends DataLogEntryItem> = {
  item: Item;
  /** Any instant on the day the row belongs to; rows are grouped by the local day it falls on. */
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
  /** Trimmed and debounced; empty when the list searches in memory (`searchMode: 'client'`). */
  search: string;
};

export type UsePaginatedDataLogParams<Row, Item extends DataLogEntryItem, Filters, Context> = {
  visible: boolean;
  batchSize: number;
  /** Must be stable between renders (state, or memoized): a new object restarts the list. */
  filters: Filters;
  searchQuery: string;
  /**
   * `query`: the term goes to `fetchPage`, so it finds rows that were never loaded.
   * `client`: the term filters the loaded rows by `item.name`; for names the database cannot match
   * (encrypted, or built from a translation).
   */
  searchMode: 'query' | 'client';
  /**
   * Everything `toEntry` reads besides the row (theme colours, `t`, units). Memoize it: when it
   * changes the list reloads from the first page.
   */
  context: Context;
  /** Module-level function: one page, filters and search already in the query. */
  fetchPage: (request: DataLogPageRequest<Filters>) => Promise<Row[]>;
  /** Module-level function: null drops a row that cannot be shown. */
  toEntry: (row: Row, context: Context) => Promise<DataLogEntry<Item> | null>;
};

export type UsePaginatedDataLogResult<Item extends DataLogEntryItem> = {
  dayGroups: DataLogDayGroup<Item>[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
};

type Page<Item extends DataLogEntryItem> = {
  entries: DataLogEntry<Item>[];
  rowCount: number;
  hasMore: boolean;
};

type MoreState<Item extends DataLogEntryItem> = {
  /** The request the pages belong to; a page that lands after the request changed is dropped. */
  input: unknown;
  entries: DataLogEntry<Item>[];
  rowCount: number;
  hasMore: boolean | null;
  isLoading: boolean;
};

const EMPTY_PAGE: Page<never> = { entries: [], rowCount: 0, hasMore: false };
const EMPTY_MORE: MoreState<never> = {
  input: null,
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

/**
 * One paginated list for the data-management screens. A page is `batchSize` rows; the first page
 * reloads whenever the filters, the (debounced) search, the context or a `refresh` change, which
 * also throws away the "load more" pages, and an answer to an older request never lands.
 */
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
  const [refreshCount, setRefreshCount] = useState(0);

  const input = useMemo(
    () => ({ filters, search: querySearch, context, refreshCount }),
    [filters, querySearch, context, refreshCount]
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
    input,
    (forInput) => loadPage(forInput, 0),
    EMPTY_PAGE,
    { scope: 'usePaginatedDataLog', enabled: visible }
  );
  const [more, setMore] = useKeyedState<MoreState<Item>>(() => EMPTY_MORE, [input]);

  const hasMore = more.hasMore ?? first.value.hasMore;
  const isLoading = first.isLoading;

  const loadMore = useCallback(async () => {
    if (!visible || isLoading || more.isLoading || !hasMore) {
      return;
    }

    const offset = first.value.rowCount + more.rowCount;
    setMore((previous) => ({ ...previous, input, isLoading: true }));

    try {
      const page = await loadPage(input, offset);
      setMore((previous) =>
        previous.input === input
          ? {
              input,
              entries: [...previous.entries, ...page.entries],
              rowCount: previous.rowCount + page.rowCount,
              hasMore: page.hasMore,
              isLoading: false,
            }
          : previous
      );
    } catch (error) {
      console.error('Error loading more data log rows:', error);
      setMore((previous) =>
        previous.input === input ? { ...previous, hasMore: false, isLoading: false } : previous
      );
    }
  }, [visible, isLoading, more, hasMore, first.value.rowCount, input, loadPage, setMore]);

  const refresh = useCallback(async () => {
    setRefreshCount((count) => count + 1);
  }, []);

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
    loadMore,
    refresh,
  };
}
