import { type FoodAliasPick, FoodAliasService } from '@/database/services/FoodAliasService';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { handleError } from '@/utils/handleError';
import { groupDishes } from '@/utils/mealReviewDishes';

function reviewPicks(
  foods: readonly TrackMealIngredient[],
  changedRows: readonly number[] | undefined
): FoodAliasPick[] {
  const changed = new Set(changedRows);

  return groupDishes(foods).flatMap(({ positions }) =>
    positions.flatMap((position): FoodAliasPick[] => {
      const { name, item, foodId, mealId } = foods[position];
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

export async function rememberReviewPicks(
  foods: readonly TrackMealIngredient[],
  changedRows: readonly number[] | undefined
): Promise<void> {
  const picks = reviewPicks(foods, changedRows);
  if (picks.length === 0) {
    return;
  }

  try {
    await FoodAliasService.remember(picks);
  } catch (error) {
    handleError(error, 'useMealReviewFoods.rememberChanged', { showSnackbar: false });
  }
}
