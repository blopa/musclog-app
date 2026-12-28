import type { Model } from '@nozbe/watermelondb';

export const TABLES_WITH_FOOD_ID = [
  'nutrition_logs',
  'meal_foods',
  'saved_for_later_items',
  'food_aliases',
];

export type FoodReference = Model & { foodId?: string; updatedAt: number };
