export const MEAL_TYPE_ORDER = ['breakfast', 'lunch', 'dinner', 'snack', 'other'] as const;

export type MealType = (typeof MEAL_TYPE_ORDER)[number];
