import { type FoodAliasPick, FoodAliasService } from '@/database/services/FoodAliasService';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { handleError } from '@/utils/handleError';
import { groupDishes } from '@/utils/mealReviewDishes';

export type ReviewedFoods = {
  ingredients: readonly TrackMealIngredient[];
  changedRows: readonly number[] | undefined;
};

function reviewPicks({ ingredients, changedRows }: ReviewedFoods): FoodAliasPick[] {
  const changed = new Set(changedRows);

  return groupDishes(ingredients).flatMap(({ positions }) =>
    positions.flatMap((position): FoodAliasPick[] => {
      const { name, item, foodId, mealId } = ingredients[position];
      const said = positions.length === 1 && item ? item.name : name;
      if (!changed.has(position)) {
        return [];
      }

      if (mealId) {
        return [{ name: said, mealId }];
      }

      return foodId ? [{ name: said, foodId }] : [];
    })
  );
}

export async function rememberReviewPicks(meals: readonly ReviewedFoods[]): Promise<void> {
  const picks = meals.flatMap(reviewPicks);
  if (picks.length === 0) {
    return;
  }

  try {
    await FoodAliasService.remember(picks);
  } catch (error) {
    handleError(error, 'reviewPicks.remember', { showSnackbar: false });
  }
}
