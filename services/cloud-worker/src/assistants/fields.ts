import { z } from 'zod';

import type { EatenNutrients, LoggedFood } from './diary';

export const dayField = z.iso.date();
export const timeField = z.iso.time({ precision: -1 });
export const weightField = z.number().positive().max(1_000);
export const weightUnitField = z.enum(['kg', 'lb']);
export const gramsField = z.number().positive().max(5_000);
export const servingsField = z.number().positive().max(100);

const amount = (max: number) => z.number().min(0).max(max);

export const nutrientFields = {
  calories_kcal: amount(10_000).describe('For the whole amount eaten, not per 100 g'),
  protein_g: amount(1_000),
  net_carbs_g: amount(1_000).describe('Without fiber'),
  fat_g: amount(1_000),
  fiber_g: amount(1_000),
};

type NutrientInput = Partial<Record<keyof typeof nutrientFields, number>>;

export const nutrientsIn = (input: NutrientInput): Partial<EatenNutrients> => ({
  calories: input.calories_kcal,
  protein: input.protein_g,
  netCarbs: input.net_carbs_g,
  fat: input.fat_g,
  fiber: input.fiber_g,
});

export const nutrientsOut = (eaten: EatenNutrients) => ({
  calories_kcal: eaten.calories,
  protein_g: eaten.protein,
  net_carbs_g: eaten.netCarbs,
  fat_g: eaten.fat,
  fiber_g: eaten.fiber,
});

export const foodOut = (entry: LoggedFood) => ({
  entry_id: entry.entryId,
  name: entry.name,
  part_of: entry.mealName,
  meal: entry.meal,
  time: entry.time,
  grams: entry.grams,
  servings: entry.servings,
  ...nutrientsOut(entry),
});
