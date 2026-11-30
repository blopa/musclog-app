import type { MealType } from './NutritionLog';

export const KEEP_MEAL_TYPES = 'keep';

export type MealTypeTarget = MealType | typeof KEEP_MEAL_TYPES;
