import { MEAL_NAME_MAX } from '@/utils/aiFoodLog/contract';
import { truncateCodePoints } from '@/utils/truncateCodePoints';

export function mealNameFromFoods(foods: readonly { name: string }[], mealName?: string): string {
  if (foods.length === 1) {
    return foods[0].name;
  }

  if (mealName) {
    return mealName;
  }

  const joined = foods.map((food) => food.name).join(', ');

  return Array.from(joined).length <= MEAL_NAME_MAX
    ? joined
    : `${truncateCodePoints(joined, MEAL_NAME_MAX - 1).trimEnd()}…`;
}
