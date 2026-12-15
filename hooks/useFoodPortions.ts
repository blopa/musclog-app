import { useMemo } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import Food from '@/database/models/Food';
import FoodPortion from '@/database/models/FoodPortion';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { useAppendedPages } from '@/hooks/useAppendedPages';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';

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
  hasMore: boolean;
  error: string | null;
};

type FirstPageRequest = {
  loadsEverything: boolean;
  initialLimit: number;
  includeAllPortionSources: boolean;
};

const NO_PORTIONS: FoodPortion[] = [];
const NO_FIRST_PAGE: FirstPage = { portions: NO_PORTIONS, hasMore: true, error: null };

async function readPortionPage(
  limit: number,
  offset: number,
  includeAllPortionSources: boolean
): Promise<{ portions: FoodPortion[]; hasMore: boolean }> {
  const sourceOpt = includeAllPortionSources ? undefined : { source: 'basic' as const };
  const batch = await FoodPortionService.getPortionsPaginated(limit + 1, offset, sourceOpt);
  const hasMore = batch.length > limit;

  return { portions: hasMore ? batch.slice(0, limit) : batch, hasMore };
}

async function readFirstPage({
  loadsEverything,
  initialLimit,
  includeAllPortionSources,
}: FirstPageRequest): Promise<FirstPage> {
  if (loadsEverything) {
    return { portions: await FoodPortionService.getAllPortions(), hasMore: false, error: null };
  }

  return {
    ...(await readPortionPage(initialLimit, 0, includeAllPortionSources)),
    error: null,
  };
}

function failedFirstPage(error: unknown): FirstPage {
  return {
    portions: NO_PORTIONS,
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
    previous: first,
    isLoading: isLoadingFirst,
    reload: refresh,
  } = useKeyedAsync(firstRequest, readFirstPage, NO_FIRST_PAGE, {
    scope: 'useFoodPortions.load',
    onError: failedFirstPage,
  });
  const more = useAppendedPages<FoodPortion>({
    anchor: first,
    rowsBefore: first.portions.length,
    hasMoreAfterAnchor: first.hasMore,
    enabled: visible && !isLoadingFirst && !getAll,
    scope: 'useFoodPortions.loadMore',
    failureMessage: 'Failed to load more food portions',
    fetchPage: async (offset) => {
      const { portions, hasMore } = await readPortionPage(
        batchSize,
        offset,
        includeAllPortionSources
      );

      return { items: portions, rowCount: portions.length, hasMore };
    },
  });

  const { value: foodSpecificPortions, isLoading: isLoadingFood } = useKeyedAsync(
    food ?? null,
    (target) => target.getPortionsAsync(),
    NO_PORTIONS,
    { scope: 'useFoodPortions.food' }
  );

  const globalPortions = useMemo(
    () => [...first.portions, ...more.items],
    [first.portions, more.items]
  );
  const effectivePortions = useMemo(() => {
    if (food && foodSpecificPortions.length > 0) {
      return foodSpecificPortions;
    }

    return includeAllPortionSources
      ? globalPortions
      : globalPortions.filter((portion) => portion.resolvedSource === 'basic');
  }, [food, foodSpecificPortions, includeAllPortionSources, globalPortions]);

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
    isLoadingMore: more.isLoadingMore,
    hasMore: more.hasMore,
    loadMore: more.loadMore,
    refresh,
    error,
  };
}
