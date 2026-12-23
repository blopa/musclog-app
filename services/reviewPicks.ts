import { type FoodAliasPick, FoodAliasService } from '@/database/services/FoodAliasService';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { handleError } from '@/utils/handleError';
import { groupDishes } from '@/utils/mealReviewDishes';

export type MealReviewPickInput = {
  foods: readonly TrackMealIngredient[];
  changedRows: readonly number[] | undefined;
};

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

async function persistReviewPicks(picks: readonly FoodAliasPick[]): Promise<void> {
  if (picks.length === 0) {
    return;
  }

  try {
    await FoodAliasService.remember(picks);
  } catch (error) {
    handleError(error, 'useMealReviewFoods.rememberChanged', { showSnackbar: false });
  }
}

export async function rememberReviewPicks(
  foods: readonly TrackMealIngredient[],
  changedRows: readonly number[] | undefined
): Promise<void> {
  await persistReviewPicks(reviewPicks(foods, changedRows));
}

export async function rememberReviewPicksBatch(
  meals: readonly MealReviewPickInput[]
): Promise<void> {
  const picks = meals.flatMap(({ foods, changedRows }) => reviewPicks(foods, changedRows));
  await persistReviewPicks(picks);
}
