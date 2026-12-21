import type { MealType } from '@/database/models/NutritionLog';
import type { MealPrepBudget, MealPrepBudgetInput } from '@/services/mealPrepTypes';
import { type MealNutrients, ZERO_MEAL_NUTRIENTS } from '@/utils/recipeGraph';

export const MEAL_PREP_BUDGET_MEAL_TYPES: readonly MealType[] = [
  'breakfast',
  'lunch',
  'dinner',
  'snack',
  'other',
];

// Call with validated shares summing to at most 100. Use the same rounding in the live draft and on save.
export function distributeMealPrepBudget(
  input: MealPrepBudgetInput,
  targets: MealNutrients | null
): MealPrepBudget {
  const allocations: MealPrepBudget['allocations'] = {};
  if (!targets) {
    return { ...input, targets, allocations, unallocated: null };
  }

  const types = MEAL_PREP_BUDGET_MEAL_TYPES.filter((type) => input.shares[type] !== undefined);
  const remainder = Math.max(
    0,
    100 - types.reduce((sum, type) => sum + (input.shares[type] ?? 0), 0)
  );
  const split = [...types.map((type) => input.shares[type] ?? 0), remainder];
  const unallocated = { ...ZERO_MEAL_NUTRIENTS };
  const normalized = { ...ZERO_MEAL_NUTRIENTS };
  for (const type of types) {
    allocations[type] = { ...ZERO_MEAL_NUTRIENTS };
  }

  for (const key of Object.keys(ZERO_MEAL_NUTRIENTS) as (keyof MealNutrients)[]) {
    const unit = key === 'calories' ? 1 : 10;
    const target = Math.round(Math.max(0, targets[key]) * unit);
    normalized[key] = target / unit;
    const raw = split.map((share) => (share / 100) * target);
    const quantized = raw.map(Math.floor);
    const ranked = raw
      .map((value, i) => ({ index: i, fraction: value - quantized[i] }))
      .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
    const extra = target - quantized.reduce((sum, value) => sum + value, 0);
    for (const { index } of ranked.slice(0, extra)) {
      quantized[index] += 1;
    }

    types.forEach((type, i) => {
      const row = allocations[type];
      if (row) {
        row[key] = quantized[i] / unit;
      }
    });
    unallocated[key] = quantized[types.length] / unit;
  }

  return { ...input, targets: normalized, allocations, unallocated };
}
