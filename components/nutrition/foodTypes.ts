import type { ShareSendTarget } from '@/components/modals/ShareOpticalSendModal';
import type Food from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { MEAL_TYPE_ORDER, type MealType } from '@/utils/mealTypes';

export const MEAL_TYPE_TITLE_KEYS: Record<MealType, string> = {
  breakfast: 'food.meals.breakfast',
  lunch: 'food.meals.lunch',
  dinner: 'food.meals.dinner',
  snack: 'food.meals.snacks',
  other: 'food.meals.other',
};

export const MEAL_TYPES: { type: MealType; titleKey: string }[] = MEAL_TYPE_ORDER.map((type) => ({
  type,
  titleKey: MEAL_TYPE_TITLE_KEYS[type],
}));

export type NutrientTotals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  alcohol: number;
};

export type MacroTotals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type ResolvedLogEntry = {
  log: NutritionLog;
  food: Food | null;
  nutrients: NutrientTotals;
  gramWeight: number;
  displayName: string;
};

export type MealGroup = {
  groupId: string;
  mealName: string;
  entries: ResolvedLogEntry[];
  totalNutrients: MacroTotals;
};

export function mealGroupShareTarget(
  group: MealGroup
): Extract<ShareSendTarget, { kind: 'loggedMeal' }> {
  return {
    kind: 'loggedMeal',
    logs: group.entries.map((entry) => entry.log),
    name: group.mealName,
  };
}

export function mealFoodsFromEntries(
  entries: ResolvedLogEntry[]
): { food: Food; amount: number }[] {
  return entries.flatMap((entry) =>
    entry.food
      ? [
          {
            food: entry.food,
            amount:
              entry.food.resolvedNutritionBasis === 'per_serving'
                ? entry.log.amount
                : Math.round(entry.gramWeight),
          },
        ]
      : []
  );
}

const EMPTY_MACROS: MacroTotals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
const EMPTY_NUTRIENTS: NutrientTotals = { ...EMPTY_MACROS, fiber: 0, alcohol: 0 };

export function sumNutrients(entries: ResolvedLogEntry[]): NutrientTotals {
  return entries.reduce(
    (acc, e) => ({
      calories: acc.calories + e.nutrients.calories,
      protein: acc.protein + e.nutrients.protein,
      carbs: acc.carbs + e.nutrients.carbs,
      fat: acc.fat + e.nutrients.fat,
      fiber: acc.fiber + e.nutrients.fiber,
      alcohol: acc.alcohol + e.nutrients.alcohol,
    }),
    { ...EMPTY_NUTRIENTS }
  );
}

export function sumMacros(entries: ResolvedLogEntry[]): MacroTotals {
  const { calories, protein, carbs, fat } = sumNutrients(entries);
  return { calories, protein, carbs, fat };
}
