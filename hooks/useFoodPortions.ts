import { useCallback, useMemo } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import Food from '@/database/models/Food';
import FoodPortion from '@/database/models/FoodPortion';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';
import { handleError } from '@/utils/handleError';

export const FoodPortionUtils = {
  getDefaultPortion: (portions: FoodPortion[]): FoodPortion | null => {
    return (
      portions.find((p) => p.resolvedSource === 'basic' && p.gramWeight === 100) ||
      portions.find((p) => p.resolvedSource === 'basic') ||
      null
    );
  },

  getNonDefaultPortions: (portions: FoodPortion[]): FoodPortion[] => {
    return portions.filter((p) => p.resolvedSource !== 'basic');
  },

  sortPortions: (portions: FoodPortion[]): FoodPortion[] => {
    return [...portions].sort((a, b) => {
      const aApp = a.resolvedSource === 'basic';
      const bApp = b.resolvedSource === 'basic';
      if (aApp !== bApp) {
        return aApp ? -1 : 1;
      }

      return a.name.localeCompare(b.name);
    });
  },
};

export interface UseFoodPortionsParams {
  mode?: 'all' | 'paginated';
  initialLimit?: number;
  batchSize?: number;
  getAll?: boolean;
  includeAllPortionSources?: boolean;
  visible?: boolean;
  food?: Food;
}

export type UseFoodPortionsResultAll = {
  portions: FoodPortion[];
  allGlobalPortions: FoodPortion[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

export type UseFoodPortionsResultPaginated = {
  portions: FoodPortion[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  error: string | null;
};

export type UseFoodPortionsResult = UseFoodPortionsResultAll | UseFoodPortionsResultPaginated;

type FirstPage = {
  portions: FoodPortion[];
  offset: number;
  hasMore: boolean;
  error: string | null;
};

type FirstPageRequest = {
  loadsEverything: boolean;
  initialLimit: number;
  includeAllPortionSources: boolean;
};

type MorePortions = {
  base: FirstPage | null;
  portions: FoodPortion[];
  hasMore: boolean | null;
  error: string | null;
  isLoading: boolean;
};

const NO_PORTIONS: FoodPortion[] = [];
const NO_FIRST_PAGE: FirstPage = { portions: NO_PORTIONS, offset: 0, hasMore: true, error: null };
const NO_MORE: MorePortions = {
  base: null,
  portions: NO_PORTIONS,
  hasMore: null,
  error: null,
  isLoading: false,
};

async function readFirstPage({
  loadsEverything,
  initialLimit,
  includeAllPortionSources,
}: FirstPageRequest): Promise<FirstPage> {
  if (loadsEverything) {
    return {
      portions: await FoodPortionService.getAllPortions(),
      offset: 0,
      hasMore: false,
      error: null,
    };
  }

  const sourceOpt = includeAllPortionSources ? undefined : { source: 'basic' as const };
  const batch = await FoodPortionService.getPortionsPaginated(initialLimit + 1, 0, sourceOpt);
  const hasMore = batch.length > initialLimit;
  const portions = hasMore ? batch.slice(0, initialLimit) : batch;

  return { portions, offset: portions.length, hasMore, error: null };
}

function failedFirstPage(error: unknown): FirstPage {
  return {
    portions: NO_PORTIONS,
    offset: 0,
    hasMore: false,
    error: error instanceof Error ? error.message : 'Failed to load food portions',
  };
}

export function useFoodPortions(
  params?: UseFoodPortionsParams & { mode?: 'all' }
): UseFoodPortionsResultAll;

export function useFoodPortions(
  params: UseFoodPortionsParams & { mode: 'paginated' }
): UseFoodPortionsResultPaginated;

export function useFoodPortions({
  mode = 'all',
  initialLimit = 10,
  batchSize = DEFAULT_BATCH_SIZE,
  getAll = false,
  includeAllPortionSources = false,
  visible = true,
  food,
}: UseFoodPortionsParams = {}): UseFoodPortionsResult {
  const loadsEverything = mode === 'all' || getAll;

  const firstRequest = useMemo<FirstPageRequest | null>(
    () => (visible ? { loadsEverything, initialLimit, includeAllPortionSources } : null),
    [visible, loadsEverything, initialLimit, includeAllPortionSources]
  );
  const {
    value: first,
    isLoading: isLoadingFirst,
    reload: refresh,
  } = useKeyedAsync(firstRequest, readFirstPage, NO_FIRST_PAGE, {
    scope: 'useFoodPortions.load',
    keepPrevious: true,
    onError: failedFirstPage,
  });
  const [more, setMore] = useKeyedState<MorePortions>(() => NO_MORE, [first]);

  const { value: foodSpecificPortions, isLoading: isLoadingFood } = useKeyedAsync(
    food ?? null,
    (target) => target.getPortionsAsync(),
    NO_PORTIONS,
    { scope: 'useFoodPortions.food' }
  );

  const hasMore = more.hasMore ?? first.hasMore;

  const loadMore = useCallback(async () => {
    if (more.isLoading || isLoadingFirst || !hasMore || !visible || getAll) {
      return;
    }

    setMore((previous) => ({ ...previous, base: first, isLoading: true }));

    await new Promise<void>((resolve) => setTimeout(resolve, 1));

    try {
      const sourceOpt = includeAllPortionSources ? undefined : { source: 'basic' as const };
      const batch = await FoodPortionService.getPortionsPaginated(
        batchSize + 1,
        first.offset + more.portions.length,
        sourceOpt
      );
      const batchHasMore = batch.length > batchSize;
      const nextBatch = batchHasMore ? batch.slice(0, batchSize) : batch;

      setMore((previous) =>
        previous.base === first
          ? {
              ...previous,
              portions: [...previous.portions, ...nextBatch],
              hasMore: batch.length > 0 && batchHasMore,
              error: null,
              isLoading: false,
            }
          : previous
      );
    } catch (err) {
      handleError(err, 'useFoodPortions.loadMore', { showSnackbar: false });
      setMore((previous) =>
        previous.base === first
          ? {
              ...previous,
              hasMore: false,
              error: err instanceof Error ? err.message : 'Failed to load more food portions',
              isLoading: false,
            }
          : previous
      );
    }
  }, [
    more.isLoading,
    more.portions.length,
    isLoadingFirst,
    hasMore,
    visible,
    getAll,
    first,
    includeAllPortionSources,
    batchSize,
    setMore,
  ]);

  const globalPortions = [...first.portions, ...more.portions];
  const basicPortions = includeAllPortionSources
    ? globalPortions
    : globalPortions.filter((portion) => portion.resolvedSource === 'basic');
  const effectivePortions =
    food && foodSpecificPortions.length > 0 ? foodSpecificPortions : basicPortions;

  const isLoading = isLoadingFirst || isLoadingFood;
  const error = more.error ?? first.error;

  if (mode === 'all') {
    return {
      portions: effectivePortions,
      allGlobalPortions: globalPortions,
      isLoading,
      error,
      refresh,
    };
  }

  return {
    portions: effectivePortions,
    isLoading,
    isLoadingMore: more.isLoading,
    hasMore,
    loadMore,
    refresh,
    error,
  };
}
