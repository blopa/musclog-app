import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useMemo, useState } from 'react';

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
  const [currentOffset, setCurrentOffset] = useState(0);
  const [totalCount, setTotalCount] = useState<number | undefined>();

  const loadInitialFoods = useCallback(async () => {
    if (!visible) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setCurrentOffset(0);

    try {
      let foodsList: Food[];

      if (mode === 'search' && searchTerm) {
        foodsList = await FoodService.searchFoods(searchTerm);
        setHasMore(false);
        setCurrentOffset(foodsList.length);
      } else if (mode === 'favorites') {
        foodsList = await FoodService.getFavoriteFoods();
        setHasMore(false);
        setCurrentOffset(foodsList.length);
      } else {
        if (getAll) {
          foodsList = await FoodService.getAllFoods();
          setHasMore(false);
          setTotalCount(foodsList.length);
        } else {
          const allFoods = await FoodService.getAllFoods();
          foodsList = allFoods.slice(0, initialLimit);
          setHasMore(allFoods.length > initialLimit);
          setCurrentOffset(initialLimit);
          setTotalCount(allFoods.length);
        }
      }

      setFoods(foodsList);
    } catch (err) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(err, 'useFoods.loadFoods');
      console.error('Error loading foods:', err);
      setFoods([]);
      setHasMore(false);
    } finally {
      setIsLoading(false);
    }
  }, [visible, mode, searchTerm, initialLimit, getAll]);

  const loadMore = useCallback(async () => {
    if (
      isLoadingMore ||
      !hasMore ||
      !visible ||
      getAll ||
      mode === 'search' ||
      mode === 'favorites'
    ) {
      return;
    }

    setIsLoadingMore(true);

    await new Promise<void>((resolve) => setTimeout(resolve, 1));

    try {
      const allFoods = await FoodService.getAllFoods();
      const moreFoods = allFoods.slice(currentOffset, currentOffset + batchSize);

      if (moreFoods.length === 0) {
        setHasMore(false);
        setIsLoadingMore(false);
        return;
      }

      setFoods((prev) => [...prev, ...moreFoods]);

      const newOffset = currentOffset + moreFoods.length;
      setCurrentOffset(newOffset);

      if (moreFoods.length < batchSize) {
        setHasMore(false);
      } else {
        setHasMore(newOffset < allFoods.length);
      }
    } catch (err) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(err, 'useFoods.loadMoreFoods');
      console.error('Error loading more foods:', err);
      setHasMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, hasMore, visible, currentOffset, batchSize, mode, getAll]);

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

      return;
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
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        loadInitialFoods();
      },
      error: (err) => {
        console.error('Error observing foods:', err);
      },
    });

    const runInit = () => {
      void loadInitialFoods();
    };

    runInit();

    return () => subscription.unsubscribe();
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
