import type Food from '@/database/models/Food';
import type { MealType } from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';

const SUGGESTED_LIMIT = 5;

const TITLE_KEY_BY_MEAL_TYPE: Partial<Record<MealType, string>> = {
  breakfast: 'foodSearch.commonBreakfastFoods',
  lunch: 'foodSearch.commonLunchFoods',
  snack: 'foodSearch.commonSnackFoods',
  dinner: 'foodSearch.commonDinnerFoods',
};

type Suggested = { titleKey: string; foods: Food[] };

const FAILED_SUGGESTED: Suggested = { titleKey: 'foodSearch.commonFoods', foods: [] };

async function readSuggestedFoods(mealType: MealType): Promise<Suggested> {
  const byMeal = await NutritionService.getMostEatenFoodsByMealType(mealType, SUGGESTED_LIMIT);
  const mealFoods = byMeal.map((entry) => entry.food).filter(Boolean);

  if (mealFoods.length > 0) {
    return {
      titleKey: TITLE_KEY_BY_MEAL_TYPE[mealType] ?? 'foodSearch.commonFoods',
      foods: mealFoods,
    };
  }

  const most = await NutritionService.getMostEatenFoods(SUGGESTED_LIMIT);

  return {
    titleKey: 'foodSearch.yourFavoriteFoods',
    foods: most.map((entry) => entry.food).filter(Boolean),
  };
}

export function useSuggestedFoods(mealType: MealType, enabled: boolean) {
  const { value, isLoading } = useKeyedAsync<MealType, Suggested | null>(
    enabled ? mealType : null,
    readSuggestedFoods,
    null,
    { scope: 'useSuggestedFoods.load', onError: () => FAILED_SUGGESTED }
  );

  return { titleKey: value?.titleKey ?? null, foods: value?.foods ?? null, isLoading };
}
