import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import { database } from '@/database';
import Meal from '@/database/models/Meal';
import MealFood from '@/database/models/MealFood';
import { withMealTotals } from '@/database/services/mealResolution';
import { MealService } from '@/database/services/MealService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useOpenSession } from '@/hooks/useOpenSession';
import { handleError } from '@/utils/handleError';

export interface UseMealsParams {
  mode?: 'list' | 'search' | 'favorites' | 'with-foods';
  searchTerm?: string;
  initialLimit?: number;
  batchSize?: number;
  getAll?: boolean;
  enableReactivity?: boolean;
  visible?: boolean;
  sortBy?: 'name' | 'created_at' | 'updated_at';
  sortOrder?: 'asc' | 'desc';
  mealId?: string;
  scope?: 'active' | 'archived';
}

export type UseMealsResultBasic = {
  meals: Meal[];
  isLoading: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  totalCount?: number;
};

export type UseMealsResultWithFoods = {
  meal: Meal | null;
  foods: MealFood[];
  isLoading: boolean;
  refresh: () => Promise<void>;
  totalNutrients?: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  };
};

export type UseMealsResult = UseMealsResultBasic | UseMealsResultWithFoods;

type LoadedMeals = { key: string; meals: Meal[] };

const NO_MEALS: Meal[] = [];

function fetchMealList(
  mode: NonNullable<UseMealsParams['mode']>,
  searchTerm: string | undefined,
  scope: NonNullable<UseMealsParams['scope']>
): Promise<Meal[]> {
  if (mode === 'search' && searchTerm) {
    return MealService.searchMeals(searchTerm);
  }

  if (mode === 'favorites') {
    return MealService.getFavoriteMeals();
  }

  return MealService.getAllMeals(scope);
}

function observeMeals(
  mode: NonNullable<UseMealsParams['mode']>,
  scope: NonNullable<UseMealsParams['scope']>,
  sortBy: NonNullable<UseMealsParams['sortBy']>,
  sortOrder: NonNullable<UseMealsParams['sortOrder']>,
  onChange: () => Promise<void>
) {
  let query = database
    .get<Meal>('meals')
    .query(
      Q.where('deleted_at', Q.eq(null)),
      scope === 'archived'
        ? Q.where('is_archived', Q.eq(true))
        : Q.or(Q.where('is_archived', Q.eq(false)), Q.where('is_archived', Q.eq(null))),
      Q.sortBy(sortBy, sortOrder === 'asc' ? Q.asc : Q.desc)
    );

  if (mode === 'favorites') {
    query = query.extend(Q.where('is_favorite', true));
  }

  return query.observeWithColumns(['is_archived', 'updated_at']).subscribe({
    next: () => {
      void onChange();
    },
    error: (err) => {
      console.error('Error observing meals:', err);
    },
  });
}

export function useMeals({
  mode = 'list',
  searchTerm,
  initialLimit = 20,
  batchSize = DEFAULT_BATCH_SIZE,
  getAll = false,
  enableReactivity = true,
  visible = true,
  sortBy = 'name',
  sortOrder = 'asc',
  mealId,
  scope = 'active',
}: UseMealsParams = {}): UseMealsResult {
  const session = useOpenSession(visible);
  const listKey = JSON.stringify([
    session,
    mode,
    searchTerm,
    initialLimit,
    getAll,
    scope,
    sortBy,
    sortOrder,
  ]);
  const [limit, setLimit] = useKeyedState<number>(() => initialLimit, [listKey]);
  const [loaded, setLoaded] = useState<LoadedMeals>();
  const [isLoadingMeals, setIsLoadingMeals] = useState(true);

  const [meal, setMeal] = useState<Meal | null>(null);
  const [foods, setFoods] = useState<MealFood[]>([]);
  const [totalNutrients, setTotalNutrients] = useState<
    | {
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
        fiber: number;
      }
    | undefined
  >();

  const isPaged = !getAll && mode !== 'favorites' && !(mode === 'search' && searchTerm);
  const full = loaded?.meals ?? NO_MEALS;
  const hasMore = isPaged && full.length > limit;
  const meals = useMemo(() => (isPaged ? full.slice(0, limit) : full), [isPaged, full, limit]);
  const latestRequest = useRef(0);
  const withFoodsRequestRef = useRef(0);
  const isLoadingMoreRef = useRef(false);
  const totalCount = mode === 'list' && loaded ? loaded.meals.length : undefined;
  const isLoading = mode === 'with-foods' ? isLoadingMeals : visible && loaded?.key !== listKey;

  useEffect(() => {
    isLoadingMoreRef.current = false;
  }, [limit, listKey]);

  const loadList = useCallback(async () => {
    const request = ++latestRequest.current;
    isLoadingMoreRef.current = false;
    let list: Meal[] = NO_MEALS;
    try {
      list = await fetchMealList(mode, searchTerm, scope);
    } catch (err) {
      handleError(err, 'useMeals.loadMeals');
    }

    if (request === latestRequest.current) {
      setLoaded({ key: listKey, meals: list });
    }
  }, [mode, searchTerm, scope, listKey]);

  const loadMealWithFoods = useCallback(async () => {
    const request = ++withFoodsRequestRef.current;
    if (!visible || mode !== 'with-foods' || !mealId) {
      if (mode === 'with-foods' && !mealId) {
        setIsLoadingMeals(false);
      }

      return;
    }

    setIsLoadingMeals(true);

    try {
      const result = await MealService.getMealWithFoods(mealId);
      if (request !== withFoodsRequestRef.current) {
        return;
      }

      if (result) {
        setMeal(result.meal);
        setFoods(result.foods);

        const [{ totals }] = await withMealTotals([result.meal]);
        if (request !== withFoodsRequestRef.current) {
          return;
        }

        setTotalNutrients(totals);
      } else {
        setMeal(null);
        setFoods([]);
        setTotalNutrients(undefined);
      }
    } catch (err) {
      if (request !== withFoodsRequestRef.current) {
        return;
      }

      handleError(err, 'useMeals.loadMealWithFoods');
      console.error('Error loading meal with foods:', err);
      setMeal(null);
      setFoods([]);
      setTotalNutrients(undefined);
    } finally {
      if (request === withFoodsRequestRef.current) {
        setIsLoadingMeals(false);
      }
    }
  }, [visible, mode, mealId]);

  const loadMore = useCallback(async () => {
    if (!isPaged || !hasMore || !visible || isLoading || isLoadingMoreRef.current) {
      return;
    }

    isLoadingMoreRef.current = true;
    setLimit((current) => current + batchSize);
  }, [isPaged, hasMore, visible, isLoading, batchSize, setLimit]);

  const refresh = useCallback(async () => {
    if (mode === 'with-foods') {
      await loadMealWithFoods();
    } else if (visible) {
      await loadList();
    }
  }, [mode, visible, loadList, loadMealWithFoods]);

  useEffect(() => {
    if (!visible) {
      return;
    }

    const subscription = enableReactivity
      ? observeMeals(mode, scope, sortBy, sortOrder, refresh)
      : null;

    const runInit = () => {
      void refresh();
    };

    runInit();

    return () => {
      subscription?.unsubscribe();
      latestRequest.current += 1;
      withFoodsRequestRef.current += 1;
      isLoadingMoreRef.current = false;
    };
  }, [enableReactivity, visible, mode, scope, sortBy, sortOrder, refresh]);

  const basicResult = useMemo(
    () => ({
      meals,
      isLoading,
      hasMore,
      loadMore,
      refresh,
      totalCount,
    }),
    [meals, isLoading, hasMore, loadMore, refresh, totalCount]
  );

  const withFoodsResult = useMemo(
    () => ({
      meal,
      foods,
      isLoading,
      refresh,
      totalNutrients,
    }),
    [meal, foods, isLoading, refresh, totalNutrients]
  );

  return (mode === 'with-foods' ? withFoodsResult : basicResult) as UseMealsResult;
}

export default useMeals;
