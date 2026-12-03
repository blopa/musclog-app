import { useCallback, useEffect, useState } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import Food from '@/database/models/Food';
import FoodPortion from '@/database/models/FoodPortion';
import { FoodPortionService } from '@/database/services/FoodPortionService';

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
  const [allPortions, setAllPortions] = useState<FoodPortion[]>([]);
  const [isLoadingAll, setIsLoadingAll] = useState(true);
  const [errorAll, setErrorAll] = useState<string | null>(null);

  const [foodSpecificPortions, setFoodSpecificPortions] = useState<FoodPortion[]>([]);
  const [isLoadingFood, setIsLoadingFood] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const loadInitialPortions = useCallback(async () => {
    if (!visible) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setCurrentOffset(0);
    setError(null);

    try {
      if (getAll) {
        const allPortionsData = await FoodPortionService.getAllPortions();
        setAllPortions(allPortionsData);
        setHasMore(false);
      } else {
        const pageSize = initialLimit;
        const sourceOpt = includeAllPortionSources ? undefined : { source: 'basic' as const };
        const batch = await FoodPortionService.getPortionsPaginated(pageSize + 1, 0, sourceOpt);

        if (batch.length === 0) {
          setAllPortions([]);
          setHasMore(false);
          setIsLoading(false);
          return;
        }

        const hasMoreItems = batch.length > pageSize;
        const initialPortions = hasMoreItems ? batch.slice(0, pageSize) : batch;

        setAllPortions(initialPortions);
        setCurrentOffset(initialPortions.length);
        setHasMore(hasMoreItems);
      }
    } catch (err) {
      console.error('Error loading food portions:', err);
      setAllPortions([]);
      setHasMore(false);
      setError(err instanceof Error ? err.message : 'Failed to load food portions');
    } finally {
      setIsLoading(false);
    }
  }, [visible, initialLimit, getAll, includeAllPortionSources]);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore || !visible || getAll) {
      return;
    }

    setIsLoadingMore(true);
    setError(null);

    await new Promise<void>((resolve) => setTimeout(resolve, 1));

    try {
      const sourceOpt = includeAllPortionSources ? undefined : { source: 'basic' as const };
      const batch = await FoodPortionService.getPortionsPaginated(
        batchSize + 1,
        currentOffset,
        sourceOpt
      );

      if (batch.length === 0) {
        setHasMore(false);
        setIsLoadingMore(false);
        return;
      }

      const hasMoreItems = batch.length > batchSize;
      const nextBatch = hasMoreItems ? batch.slice(0, batchSize) : batch;

      setAllPortions((prev) => [...prev, ...nextBatch]);

      const newOffset = currentOffset + nextBatch.length;
      setCurrentOffset(newOffset);
      setHasMore(hasMoreItems);
    } catch (err) {
      console.error('Error loading more food portions:', err);
      setHasMore(false);
      setError(err instanceof Error ? err.message : 'Failed to load more food portions');
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, hasMore, visible, currentOffset, batchSize, getAll, includeAllPortionSources]);

  useEffect(() => {
    const loadFoodPortions = async () => {
      if (!food) {
        setFoodSpecificPortions([]);
        setIsLoadingFood(false);
        return;
      }

      setIsLoadingFood(true);
      try {
        const portions = await food.getPortionsAsync();
        setFoodSpecificPortions(portions);
      } catch (err) {
        console.warn('Error loading food portions:', err);
        setFoodSpecificPortions([]);
      } finally {
        setIsLoadingFood(false);
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    loadFoodPortions();
  }, [food]);

  useEffect(() => {
    if (mode !== 'all') {
      return;
    }

    if (!visible || !enableReactivity) {
      return;
    }

    const loadAllPortions = async () => {
      setIsLoadingAll(true);
      setErrorAll(null);

      try {
        const allPortionsData = await FoodPortionService.getAllPortions();
        setAllPortions(allPortionsData);
      } catch (err) {
        console.error('Error loading all food portions:', err);
        setAllPortions([]);
        setErrorAll(err instanceof Error ? err.message : 'Failed to load food portions');
      } finally {
        setIsLoadingAll(false);
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    loadAllPortions();
  }, [mode, visible, enableReactivity]);

  useEffect(() => {
    if (mode !== 'paginated') {
      return;
    }

    if (!enableReactivity) {
      return;
    }

    const run = () => {
      void loadInitialPortions();
    };

    run();
  }, [mode, enableReactivity, loadInitialPortions]);

  const refreshAll = useCallback(async () => {
    setIsLoadingAll(true);
    setErrorAll(null);

    try {
      const allPortionsData = await FoodPortionService.getAllPortions();
      setAllPortions(allPortionsData);
    } catch (err) {
      console.error('Error refreshing food portions:', err);
      setAllPortions([]);
      setErrorAll(err instanceof Error ? err.message : 'Failed to refresh food portions');
    } finally {
      setIsLoadingAll(false);
    }
  }, []);

  const refreshPaginated = useCallback(async () => {
    await loadInitialPortions();
  }, [loadInitialPortions]);

  const getEffectivePortions = useCallback(() => {
    if (food && foodSpecificPortions.length > 0) {
      return foodSpecificPortions;
    }

    if (includeAllPortionSources) {
      return allPortions;
    }

    return allPortions.filter((portion) => portion.resolvedSource === 'basic');
  }, [food, foodSpecificPortions, allPortions, includeAllPortionSources]);

  if (mode === 'all') {
    const effectivePortions = getEffectivePortions();

    return {
      portions: effectivePortions,
      allGlobalPortions: allPortions,
      isLoading: isLoadingAll || isLoadingFood,
      error: errorAll,
      refresh: refreshAll,
    };
  }

  const effectivePortions = getEffectivePortions();
  return {
    portions: effectivePortions,
    isLoading: isLoading || isLoadingFood,
    isLoadingMore,
    hasMore,
    loadMore,
    refresh: refreshPaginated,
    error,
  };
}
