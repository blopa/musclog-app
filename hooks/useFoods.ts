import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import { database } from '@/database';
import Food from '@/database/models/Food';
import { FoodService } from '@/database/services/FoodService';
import { isStaleRequest, useRequestSequence } from '@/hooks/useRequestSequence';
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

  const requests = useRequestSequence();

  const loadInitialFoods = useCallback(async () => {
    const ticket = requests.startInitial();
    setIsLoadingMore(false);

    if (!visible) {
      ticket.done();
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    try {
      let foodsList: Food[];

      if (mode === 'search' && searchTerm) {
        foodsList = ticket.ensure(await FoodService.searchFoods(searchTerm));
        setHasMore(false);
        requests.setOffset(foodsList.length);
      } else if (mode === 'favorites') {
        foodsList = ticket.ensure(await FoodService.getFavoriteFoods());
        setHasMore(false);
        requests.setOffset(foodsList.length);
      } else {
        const allFoods = ticket.ensure(await FoodService.getAllFoods());
        setTotalCount(allFoods.length);

        if (getAll) {
          foodsList = allFoods;
          setHasMore(false);
        } else {
          foodsList = allFoods.slice(0, initialLimit);
          setHasMore(allFoods.length > initialLimit);
          requests.setOffset(initialLimit);
        }
      }

      setFoods(foodsList);
    } catch (err) {
      if (isStaleRequest(err)) {
        return;
      }

      handleError(err, 'useFoods.loadFoods');
      console.error('Error loading foods:', err);
      setFoods([]);
      setHasMore(false);
    } finally {
      if (ticket.isCurrent()) {
        ticket.done();
        setIsLoading(false);
      }
    }
  }, [requests, visible, mode, searchTerm, initialLimit, getAll]);

  const loadMore = useCallback(async () => {
    if (!hasMore || !visible || getAll || mode === 'search' || mode === 'favorites') {
      return;
    }

    const ticket = requests.startMore();
    if (!ticket) {
      return;
    }

    setIsLoadingMore(true);

    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 1));
      ticket.check();

      const requestOffset = requests.offset();
      const allFoods = ticket.ensure(await FoodService.getAllFoods());
      const moreFoods = allFoods.slice(requestOffset, requestOffset + batchSize);

      if (moreFoods.length === 0) {
        setHasMore(false);
        return;
      }

      setFoods((prev) => [...prev, ...moreFoods]);

      const newOffset = requestOffset + moreFoods.length;
      requests.setOffset(newOffset);
      setHasMore(moreFoods.length >= batchSize && newOffset < allFoods.length);
    } catch (err) {
      if (isStaleRequest(err)) {
        return;
      }

      handleError(err, 'useFoods.loadMoreFoods');
      console.error('Error loading more foods:', err);
      setHasMore(false);
    } finally {
      if (ticket.isCurrent()) {
        ticket.done();
        setIsLoadingMore(false);
      }
    }
  }, [requests, hasMore, visible, batchSize, mode, getAll]);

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

      return () => requests.cancel();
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
      requests.cancel();
    };
  }, [
    requests,
    enableReactivity,
    visible,
    mode,
    brand,
    source,
    sortBy,
    sortOrder,
    loadInitialFoods,
  ]);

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
