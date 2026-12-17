import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import Food from '@/database/models/Food';
import { NutritionService } from '@/database/services/NutritionService';
import { handleError } from '@/utils/handleError';

export interface UseFavoriteFoodsParams {
  initialLimit?: number;
  batchSize?: number;
  enableReactivity?: boolean;
  visible?: boolean;
}

export type UseFavoriteFoodsResult = {
  foods: Food[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  totalCount: number;
  error: Error | null;
};

export function useFavoriteFoods({
  initialLimit = 10,
  batchSize = 10,
  enableReactivity = true,
  visible = true,
}: UseFavoriteFoodsParams = {}): UseFavoriteFoodsResult {
  const [foods, setFoods] = useState<Food[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState<Error | null>(null);

  const isLoadingMoreRef = useRef(false);
  const loadIdRef = useRef(0);
  const offsetRef = useRef(0);

  useEffect(() => {
    const loadTotalCount = async () => {
      try {
        const count = await NutritionService.getFavoriteFoodsCount();
        setTotalCount(count);
        setError(null);
      } catch (err) {
        handleError(err, 'useFavoriteFoods.loadCount');
        console.error('Error loading favorite foods count:', err);
        setError(err as Error);
        setTotalCount(0);
      }
    };

    void loadTotalCount();
  }, []);

  const loadInitialFoods = useCallback(async () => {
    const loadId = ++loadIdRef.current;
    isLoadingMoreRef.current = false;
    setIsLoadingMore(false);

    if (!visible) {
      offsetRef.current = 0;
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    offsetRef.current = 0;
    setError(null);

    try {
      const count = await NutritionService.getFavoriteFoodsCount();
      if (loadId !== loadIdRef.current) {
        return;
      }

      setTotalCount(count);

      const foodsList = await NutritionService.getFavoriteFoods(initialLimit, 0);
      if (loadId !== loadIdRef.current) {
        return;
      }

      setFoods(foodsList);
      setHasMore(foodsList.length === initialLimit && foodsList.length < count);
      offsetRef.current = foodsList.length;
    } catch (err) {
      if (loadId !== loadIdRef.current) {
        return;
      }

      handleError(err, 'useFavoriteFoods.loadFavorites');
      console.error('Error loading favorite foods:', err);
      setFoods([]);
      setHasMore(false);
      setTotalCount(0);
      setError(err as Error);
    } finally {
      if (loadId === loadIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [visible, initialLimit]);

  const loadMore = useCallback(async () => {
    if (isLoadingMoreRef.current || isLoadingMore || !hasMore || !visible) {
      return;
    }

    const loadId = loadIdRef.current;
    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);
    setError(null);

    try {
      const requestOffset = offsetRef.current;
      const moreFoods = await NutritionService.getFavoriteFoods(batchSize, requestOffset);

      if (loadId !== loadIdRef.current) {
        return;
      }

      if (moreFoods.length === 0) {
        setHasMore(false);
        return;
      }

      setFoods((prev) => {
        const seen = new Set(prev.map((f) => f.id));
        return [...prev, ...moreFoods.filter((f) => !seen.has(f.id))];
      });

      const newOffset = requestOffset + moreFoods.length;
      offsetRef.current = newOffset;

      if (moreFoods.length < batchSize) {
        setHasMore(false);
      } else {
        setHasMore(newOffset < totalCount);
      }
    } catch (err) {
      if (loadId !== loadIdRef.current) {
        return;
      }

      handleError(err, 'useFavoriteFoods.loadMoreFavorites');
      console.error('Error loading more favorite foods:', err);
      setHasMore(false);
      setError(err as Error);
    } finally {
      if (loadId === loadIdRef.current) {
        isLoadingMoreRef.current = false;
        setIsLoadingMore(false);
      }
    }
  }, [isLoadingMore, hasMore, visible, batchSize, totalCount]);

  const refresh = useCallback(async () => {
    await loadInitialFoods();
  }, [loadInitialFoods]);

  useEffect(() => {
    const run = () => {
      void loadInitialFoods();
    };

    run();
  }, [loadInitialFoods]);

  const result = useMemo(
    () => ({
      foods,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
      refresh,
      totalCount,
      error,
    }),
    [foods, isLoading, isLoadingMore, hasMore, loadMore, refresh, totalCount, error]
  );

  return result;
}

export default useFavoriteFoods;
