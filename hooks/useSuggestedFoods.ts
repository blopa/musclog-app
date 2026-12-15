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
  try {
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
  } catch (err) {
    console.error('Error loading suggested foods:', err);

    return FAILED_SUGGESTED;
  }
}

export function useSuggestedFoods(mealType: MealType, enabled: boolean) {
  const { value, isLoading } = useKeyedAsync<MealType, Suggested | null>(
    mealType,
    readSuggestedFoods,
    null,
    { scope: 'useSuggestedFoods.load', enabled }
  );

  return { titleKey: value?.titleKey ?? null, foods: value?.foods ?? null, isLoading };
}
