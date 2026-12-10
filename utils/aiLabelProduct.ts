import { aiIngredientMacrosPer100g } from './carbsConvention';
import type { MacroEstimate } from './coachAI';

export type AiLabelProduct = {
  product_name: string;
  nutriments: {
    'energy-kcal_100g': number;
    proteins_100g: number;
    carbohydrates_100g: number;
    fat_100g: number;
    fiber_100g: number;
  };
  serving_size: number;
};

export function macroEstimateToAiLabelProduct(result: MacroEstimate): AiLabelProduct {
  const grams = result.grams ?? 100;
  const per100g = aiIngredientMacrosPer100g({ ...result, grams });

  return {
    product_name: result.name,
    nutriments: {
      'energy-kcal_100g': per100g.calories,
      proteins_100g: per100g.protein,
      carbohydrates_100g: per100g.carbs,
      fat_100g: per100g.fat,
      fiber_100g: per100g.fiber,
    },
    serving_size: grams,
  };
}
