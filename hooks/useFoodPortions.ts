import { useCallback, useEffect, useRef, useState } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import Food from '@/database/models/Food';
import FoodPortion from '@/database/models/FoodPortion';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';
import { inBackground } from '@/utils/inBackground';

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
  enableReactivity?: boolean;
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

type PortionsPage = {
  portions: FoodPortion[];
  offset: number;
  hasMore: boolean;
  error: string | null;
  isLoaded: boolean;
};

const NO_PORTIONS: FoodPortion[] = [];

async function readFirstPage(
  loadsEverything: boolean,
  initialLimit: number,
  includeAllPortionSources: boolean
): Promise<Omit<PortionsPage, 'isLoaded'>> {
  try {
    if (loadsEverything) {
      const portions = await FoodPortionService.getAllPortions();

      return { portions, offset: 0, hasMore: false, error: null };
    }

    const sourceOpt = includeAllPortionSources ? undefined : { source: 'basic' as const };
    const batch = await FoodPortionService.getPortionsPaginated(initialLimit + 1, 0, sourceOpt);
    const hasMore = batch.length > initialLimit;
    const portions = hasMore ? batch.slice(0, initialLimit) : batch;

    return { portions, offset: portions.length, hasMore, error: null };
  } catch (err) {
    console.error('Error loading food portions:', err);

    return {
      portions: [],
      offset: 0,
      hasMore: false,
      error: err instanceof Error ? err.message : 'Failed to load food portions',
    };
  }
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
  enableReactivity = true,
  visible = true,
  food,
}: UseFoodPortionsParams = {}): UseFoodPortionsResult {
  const loadsEverything = mode === 'all' || getAll;
  const loadsFirstPage = enableReactivity && visible;

  const [page, setPage] = useKeyedState<PortionsPage>(
    (previous) => ({
      portions: previous?.value.portions ?? NO_PORTIONS,
      offset: 0,
      hasMore: true,
      error: null,
      isLoaded: false,
    }),
    [mode, loadsEverything, initialLimit, includeAllPortionSources, loadsFirstPage]
  );
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const latestLoadRef = useRef(0);

  const { value: foodSpecificPortions, isLoading: isLoadingFood } = useKeyedAsync(
    food,
    async (target) => (target ? target.getPortionsAsync() : NO_PORTIONS),
    NO_PORTIONS,
    { scope: 'useFoodPortions.food', enabled: food !== undefined }
  );

  const loadFirstPage = useCallback(async () => {
    const loadId = ++latestLoadRef.current;
    const first = await readFirstPage(loadsEverything, initialLimit, includeAllPortionSources);

    if (loadId === latestLoadRef.current) {
      setPage({ ...first, isLoaded: true });
    }
  }, [loadsEverything, initialLimit, includeAllPortionSources, setPage]);

  useEffect(() => {
    if (!loadsFirstPage) {
      return;
    }

    inBackground(loadFirstPage(), 'useFoodPortions.load');

    return () => {
      latestLoadRef.current += 1;
    };
  }, [loadsFirstPage, loadFirstPage]);

  const refresh = useCallback(async () => {
    setPage((previous) => ({ ...previous, isLoaded: false }));
    await loadFirstPage();
  }, [loadFirstPage, setPage]);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !page.hasMore || !visible || getAll) {
      return;
    }

    setIsLoadingMore(true);

    await new Promise<void>((resolve) => setTimeout(resolve, 1));

    try {
      const sourceOpt = includeAllPortionSources ? undefined : { source: 'basic' as const };
      const batch = await FoodPortionService.getPortionsPaginated(
        batchSize + 1,
        page.offset,
        sourceOpt
      );
      const hasMore = batch.length > batchSize;
      const nextBatch = hasMore ? batch.slice(0, batchSize) : batch;

      setPage((previous) => ({
        ...previous,
        portions: [...previous.portions, ...nextBatch],
        offset: page.offset + nextBatch.length,
        hasMore: batch.length > 0 && hasMore,
        error: null,
      }));
    } catch (err) {
      console.error('Error loading more food portions:', err);
      setPage((previous) => ({
        ...previous,
        hasMore: false,
        error: err instanceof Error ? err.message : 'Failed to load more food portions',
      }));
    } finally {
      setIsLoadingMore(false);
    }
  }, [
    isLoadingMore,
    page.hasMore,
    page.offset,
    visible,
    batchSize,
    getAll,
    includeAllPortionSources,
    setPage,
  ]);

  const globalPortions = includeAllPortionSources
    ? page.portions
    : page.portions.filter((portion) => portion.resolvedSource === 'basic');
  const effectivePortions =
    food && foodSpecificPortions.length > 0 ? foodSpecificPortions : globalPortions;

  const isLoading = (visible && !page.isLoaded) || isLoadingFood;

  if (mode === 'all') {
    return {
      portions: effectivePortions,
      allGlobalPortions: page.portions,
      isLoading,
      error: page.error,
      refresh,
    };
  }

  return {
    portions: effectivePortions,
    isLoading,
    isLoadingMore,
    hasMore: page.hasMore,
    loadMore,
    refresh,
    error: page.error,
  };
}
