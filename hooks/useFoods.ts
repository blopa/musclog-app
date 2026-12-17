import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import { database } from '@/database';
import Food from '@/database/models/Food';
import { FoodService } from '@/database/services/FoodService';
import { handleError } from '@/utils/handleError';

export interface UseFoodsParams {
  mode?: 'list' | 'search' | 'favorites';
  searchTerm?: string;
  brand?: string;
  source?: 'user' | 'usda' | 'ai' | 'openfood' | 'foundation';
  initialLimit?: number;
  batchSize?: number;
  getAll?: boolean;
  enableReactivity?: boolean;
  visible?: boolean;
  sortBy?: 'name' | 'created_at' | 'updated_at' | 'calories';
  sortOrder?: 'asc' | 'desc';
}

export type UseFoodsResult = {
  foods: Food[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  totalCount?: number;
};

export function useFoods({
  mode = 'list',
  searchTerm,
  brand,
  source,
  initialLimit = 20,
  batchSize = DEFAULT_BATCH_SIZE,
  getAll = false,
  enableReactivity = true,
  visible = true,
  sortBy = 'name',
  sortOrder = 'asc',
}: UseFoodsParams = {}): UseFoodsResult {
  const [foods, setFoods] = useState<Food[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [totalCount, setTotalCount] = useState<number | undefined>();

  const requestIdRef = useRef(0);
  const isLoadingMoreRef = useRef(false);
  const isLoadingRef = useRef(false);
  const offsetRef = useRef(0);

  const loadInitialFoods = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    isLoadingMoreRef.current = false;
    setIsLoadingMore(false);

    if (!visible) {
      isLoadingRef.current = false;
      offsetRef.current = 0;
      setIsLoading(false);
      return;
    }

    isLoadingRef.current = true;
    setIsLoading(true);
    offsetRef.current = 0;

    try {
      let foodsList: Food[];

      if (mode === 'search' && searchTerm) {
        foodsList = await FoodService.searchFoods(searchTerm);
        if (requestId !== requestIdRef.current) {
          return;
        }

        setHasMore(false);
        offsetRef.current = foodsList.length;
      } else if (mode === 'favorites') {
        foodsList = await FoodService.getFavoriteFoods();
        if (requestId !== requestIdRef.current) {
          return;
        }

        setHasMore(false);
        offsetRef.current = foodsList.length;
      } else {
        if (getAll) {
          foodsList = await FoodService.getAllFoods();
          if (requestId !== requestIdRef.current) {
            return;
          }

          setHasMore(false);
          setTotalCount(foodsList.length);
        } else {
          const allFoods = await FoodService.getAllFoods();
          if (requestId !== requestIdRef.current) {
            return;
          }

          foodsList = allFoods.slice(0, initialLimit);
          setHasMore(allFoods.length > initialLimit);
          offsetRef.current = initialLimit;
          setTotalCount(allFoods.length);
        }
      }

      setFoods(foodsList);
    } catch (err) {
      if (requestId !== requestIdRef.current) {
        return;
      }

      handleError(err, 'useFoods.loadFoods');
      console.error('Error loading foods:', err);
      setFoods([]);
      setHasMore(false);
    } finally {
      if (requestId === requestIdRef.current) {
        isLoadingRef.current = false;
        setIsLoading(false);
      }
    }
  }, [visible, mode, searchTerm, initialLimit, getAll]);

  const loadMore = useCallback(async () => {
    if (
      isLoadingMoreRef.current ||
      isLoadingMore ||
      isLoadingRef.current ||
      !hasMore ||
      !visible ||
      getAll ||
      mode === 'search' ||
      mode === 'favorites'
    ) {
      return;
    }

    const requestId = requestIdRef.current;
    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);

    await new Promise<void>((resolve) => setTimeout(resolve, 1));
    if (requestId !== requestIdRef.current) {
      return;
    }

    try {
      const requestOffset = offsetRef.current;
      const allFoods = await FoodService.getAllFoods();
      if (requestId !== requestIdRef.current) {
        return;
      }

      const moreFoods = allFoods.slice(requestOffset, requestOffset + batchSize);

      if (moreFoods.length === 0) {
        setHasMore(false);
        return;
      }

      setFoods((prev) => [...prev, ...moreFoods]);

      const newOffset = requestOffset + moreFoods.length;
      offsetRef.current = newOffset;

      if (moreFoods.length < batchSize) {
        setHasMore(false);
      } else {
        setHasMore(newOffset < allFoods.length);
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) {
        return;
      }

      handleError(err, 'useFoods.loadMoreFoods');
      console.error('Error loading more foods:', err);
      setHasMore(false);
    } finally {
      if (requestId === requestIdRef.current) {
        isLoadingMoreRef.current = false;
        setIsLoadingMore(false);
      }
    }
  }, [isLoadingMore, hasMore, visible, batchSize, mode, getAll]);

  const refresh = useCallback(async () => {
    await loadInitialFoods();
  }, [loadInitialFoods]);

  useEffect(() => {
    if (!enableReactivity || !visible) {
      if (visible) {
        const run = () => {
          void loadInitialFoods();
        };

        run();
      }

      return () => {
        requestIdRef.current += 1;
        isLoadingMoreRef.current = false;
        isLoadingRef.current = false;
      };
    }

    let query = database
      .get<Food>('foods')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy(sortBy, sortOrder === 'asc' ? Q.asc : Q.desc),
        Q.take(1)
      );

    if (mode === 'favorites') {
      query = query.extend(Q.where('is_favorite', true));
    }

    if (brand) {
      query = query.extend(Q.where('brand', brand));
    }

    if (source) {
      query = query.extend(Q.where('source', source));
    }

    const subscription = query.observe().subscribe({
      next: () => {
        void loadInitialFoods();
      },
      error: (err) => {
        console.error('Error observing foods:', err);
      },
    });

    const runInit = () => {
      void loadInitialFoods();
    };

    runInit();

    return () => {
      subscription.unsubscribe();
      requestIdRef.current += 1;
      isLoadingMoreRef.current = false;
      isLoadingRef.current = false;
    };
  }, [enableReactivity, visible, mode, brand, source, sortBy, sortOrder, loadInitialFoods]);

  const result = useMemo(
    () => ({
      foods,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
      refresh,
      totalCount,
    }),
    [foods, isLoading, isLoadingMore, hasMore, loadMore, refresh, totalCount]
  );

  return result;
}

export default useFoods;
