import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { DEFAULT_BATCH_SIZE } from '@/constants/database';
import { database } from '@/database';
import Meal from '@/database/models/Meal';
import MealFood from '@/database/models/MealFood';
import { resolveMeals } from '@/database/services/mealResolution';
import { MealService } from '@/database/services/MealService';
import { handleError } from '@/utils/handleError';
import { ZERO_MEAL_NUTRIENTS } from '@/utils/recipeGraph';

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
}

export type UseMealsResultBasic = {
  meals: Meal[];
  isLoading: boolean;
  isLoadingMore: boolean;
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
}: UseMealsParams = {}): UseMealsResult {
  const [meals, setMeals] = useState<Meal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);
  const [totalCount, setTotalCount] = useState<number | undefined>();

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

  const loadInitialMeals = useCallback(async () => {
    if (!visible || mode === 'with-foods') {
      if (mode !== 'with-foods') {
        setIsLoading(false);
      }

      return;
    }

    setIsLoading(true);
    setCurrentOffset(0);

    try {
      let mealsList: Meal[];

      if (mode === 'search' && searchTerm) {
        mealsList = await MealService.searchMeals(searchTerm);
        setHasMore(false);
        setCurrentOffset(mealsList.length);
      } else if (mode === 'favorites') {
        mealsList = await MealService.getFavoriteMeals();
        setHasMore(false);
        setCurrentOffset(mealsList.length);
      } else {
        if (getAll) {
          mealsList = await MealService.getAllMeals();
          setHasMore(false);
        } else {
          const allMeals = await MealService.getAllMeals();
          mealsList = allMeals.slice(0, initialLimit);
          setHasMore(allMeals.length > initialLimit);
          setCurrentOffset(initialLimit);
        }
      }

      setMeals(mealsList);

      if (mode === 'list') {
        const allMeals = await MealService.getAllMeals();
        setTotalCount(allMeals.length);
      }
    } catch (err) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(err, 'useMeals.loadMeals');
      console.error('Error loading meals:', err);
      setMeals([]);
      setHasMore(false);
    } finally {
      setIsLoading(false);
    }
  }, [visible, mode, searchTerm, initialLimit, getAll]);

  const loadMealWithFoods = useCallback(async () => {
    if (!visible || mode !== 'with-foods' || !mealId) {
      if (mode === 'with-foods' && !mealId) {
        setIsLoading(false);
      }

      return;
    }

    setIsLoading(true);

    try {
      const result = await MealService.getMealWithFoods(mealId);

      if (result) {
        setMeal(result.meal);
        setFoods(result.foods);

        const nutrients =
          (await resolveMeals([result.meal.id])).get(result.meal.id)?.totalNutrients ??
          ZERO_MEAL_NUTRIENTS;
        setTotalNutrients(nutrients);
      } else {
        setMeal(null);
        setFoods([]);
        setTotalNutrients(undefined);
      }
    } catch (err) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(err, 'useMeals.loadMealWithFoods');
      console.error('Error loading meal with foods:', err);
      setMeal(null);
      setFoods([]);
      setTotalNutrients(undefined);
    } finally {
      setIsLoading(false);
    }
  }, [visible, mode, mealId]);

  const loadMore = useCallback(async () => {
    if (
      isLoadingMore ||
      !hasMore ||
      !visible ||
      getAll ||
      mode === 'search' ||
      mode === 'favorites' ||
      mode === 'with-foods'
    ) {
      return;
    }

    setIsLoadingMore(true);

    await new Promise<void>((resolve) => setTimeout(resolve, 1));

    try {
      const allMeals = await MealService.getAllMeals();
      const moreMeals = allMeals.slice(currentOffset, currentOffset + batchSize);

      if (moreMeals.length === 0) {
        setHasMore(false);
        setIsLoadingMore(false);
        return;
      }

      setMeals((prev) => [...prev, ...moreMeals]);

      const newOffset = currentOffset + moreMeals.length;
      setCurrentOffset(newOffset);

      if (moreMeals.length < batchSize) {
        setHasMore(false);
      } else {
        setHasMore(newOffset < allMeals.length);
      }
    } catch (err) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(err, 'useMeals.loadMoreMeals');
      console.error('Error loading more meals:', err);
      setHasMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, hasMore, visible, currentOffset, batchSize, mode, getAll]);

  const refresh = useCallback(async () => {
    if (mode === 'with-foods') {
      await loadMealWithFoods();
    } else {
      await loadInitialMeals();
    }
  }, [mode, loadInitialMeals, loadMealWithFoods]);

  useEffect(() => {
    if (!enableReactivity || !visible) {
      if (visible) {
        const run = () => {
          if (mode === 'with-foods') {
            void loadMealWithFoods();
          } else {
            void loadInitialMeals();
          }
        };

        run();
      }

      return;
    }

    let query = database
      .get<Meal>('meals')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy(sortBy, sortOrder === 'asc' ? Q.asc : Q.desc),
        Q.take(1)
      );

    if (mode === 'favorites') {
      query = query.extend(Q.where('is_favorite', true));
    }

    const subscription = query.observe().subscribe({
      next: () => {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        refresh();
      },
      error: (err) => {
        console.error('Error observing meals:', err);
      },
    });

    const runInit = () => {
      void refresh();
    };

    runInit();

    return () => subscription.unsubscribe();
  }, [
    enableReactivity,
    visible,
    mode,
    sortBy,
    sortOrder,
    refresh,
    loadMealWithFoods,
    loadInitialMeals,
  ]);

  const basicResult = useMemo(
    () => ({
      meals,
      isLoading,
      isLoadingMore,
      hasMore,
      loadMore,
      refresh,
      totalCount,
    }),
    [meals, isLoading, isLoadingMore, hasMore, loadMore, refresh, totalCount]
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
