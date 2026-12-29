import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useCallback, useRef } from 'react';

import { handleError } from '@/utils/handleError';

export type AppendedPage<Item> = {
  items: readonly Item[];
  rowCount: number;
  hasMore: boolean;
};

type Tail<Item> = {
  anchor: unknown;
  items: Item[];
  rowCount: number;
  hasMore: boolean | null;
  error: string | null;
  isLoading: boolean;
};

export type UseAppendedPagesParams<Item> = {
  anchor: unknown;
  rowsBefore: number;
  hasMoreAfterAnchor: boolean;
  enabled: boolean;
  scope: string;
  failureMessage: string;
  fetchPage: (offset: number, loadedItems: readonly Item[]) => Promise<AppendedPage<Item>>;
};

export type UseAppendedPagesResult<Item> = {
  items: readonly Item[];
  hasMore: boolean;
  isLoadingMore: boolean;
  error: string | null;
  loadMore: () => Promise<void>;
};

const NO_ITEMS: never[] = [];

function emptyTail<Item>(): Tail<Item> {
  return {
    anchor: null,
    items: NO_ITEMS,
    rowCount: 0,
    hasMore: null,
    error: null,
    isLoading: false,
  };
}

export function useAppendedPages<Item>({
  anchor,
  rowsBefore,
  hasMoreAfterAnchor,
  enabled,
  scope,
  failureMessage,
  fetchPage,
}: UseAppendedPagesParams<Item>): UseAppendedPagesResult<Item> {
  const [tail, setTail] = useKeyedState<Tail<Item>>(() => emptyTail<Item>(), [anchor]);
  const inFlightAnchor = useRef<unknown>(null);
  const hasMore = tail.hasMore ?? hasMoreAfterAnchor;

  const loadMore = useCallback(async () => {
    if (!enabled || !hasMore || inFlightAnchor.current === anchor) {
      return;
    }

    inFlightAnchor.current = anchor;
    setTail((previous) => ({ ...previous, anchor, isLoading: true }));

    try {
      const page = await fetchPage(rowsBefore + tail.rowCount, tail.items);
      setTail((previous) =>
        previous.anchor === anchor
          ? {
              anchor,
              items: [...previous.items, ...page.items],
              rowCount: previous.rowCount + page.rowCount,
              hasMore: page.hasMore,
              error: null,
              isLoading: false,
            }
          : previous
      );
    } catch (error) {
      handleError(error, scope, { showSnackbar: false });
      setTail((previous) =>
        previous.anchor === anchor
          ? {
              ...previous,
              hasMore: false,
              error: error instanceof Error ? error.message : failureMessage,
              isLoading: false,
            }
          : previous
      );
    } finally {
      if (inFlightAnchor.current === anchor) {
        inFlightAnchor.current = null;
      }
    }
  }, [
    enabled,
    hasMore,
    anchor,
    rowsBefore,
    tail.rowCount,
    tail.items,
    fetchPage,
    setTail,
    scope,
    failureMessage,
  ]);

  return {
    items: tail.items,
    hasMore,
    isLoadingMore: tail.isLoading,
    error: tail.error,
    loadMore,
  };
}
