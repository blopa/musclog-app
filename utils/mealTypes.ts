export const MEAL_TYPE_ORDER = ['breakfast', 'lunch', 'dinner', 'snack', 'other'] as const;

export type MealType = (typeof MEAL_TYPE_ORDER)[number];

const MEAL_LABEL_KEYS = {
  breakfast: 'food.meals.breakfast',
  lunch: 'food.meals.lunch',
  dinner: 'food.meals.dinner',
  snack: 'food.meals.snacks',
  other: 'food.meals.other',
} as const satisfies Record<MealType, string>;

export function mealLabelKey(mealType: MealType) {
  return MEAL_LABEL_KEYS[mealType];
}
