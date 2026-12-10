import { totalCarbsForFoodSource } from './carbsConvention';
import type { MacroEstimate } from './coachAI';
import { kjToKcal } from './energyUnit';
import {
  type CheckableIngredient,
  energyMatchesMacros,
  ingredientMacroProblems,
} from './mealPlausibility';

export type LabelReading = Omit<MacroEstimate, 'kcal'> & { kcal?: number; kj?: number };

export type AiLabelProduct = {
  code?: string;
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

function printedBarcode(value: string | null | undefined): string | undefined {
  const digits = value?.replace(/[\s-]/g, '') ?? '';
  if (!/^(\d{8}|\d{12,14})$/.test(digits) || !/[1-9]/.test(digits)) {
    return undefined;
  }

  const checksum = [...digits]
    .reverse()
    .reduce((sum, digit, index) => sum + Number(digit) * (index % 2 === 0 ? 1 : 3), 0);

  return checksum % 10 === 0 ? digits : undefined;
}

function per100g(estimate: MacroEstimate): CheckableIngredient {
  const grams = estimate.grams ?? 100;
  const scale = (value: number | undefined): number => ((value ?? 0) / grams) * 100;

  return {
    kcal: scale(estimate.kcal),
    protein: scale(estimate.protein),
    carbs: scale(estimate.carbs),
    fat: scale(estimate.fat),
    fiber: scale(estimate.fiber),
    grams: 100,
  };
}

export function labelReadingToEstimate({ kj, kcal = 0, ...rest }: LabelReading): MacroEstimate {
  const [asRead, inOtherUnit] =
    typeof kj === 'number' ? [kjToKcal(kj), kj] : [kcal, kjToKcal(kcal)];
  const estimate = { ...rest, kcal: asRead };
  const converted = { ...rest, kcal: inOtherUnit };
  const readInWrongUnit =
    ingredientMacroProblems(per100g(estimate)).includes('energyMismatch') &&
    energyMatchesMacros(per100g(converted));

  return readInWrongUnit ? converted : estimate;
}

export function macroEstimateToAiLabelProduct(result: MacroEstimate): AiLabelProduct {
  const { kcal, protein, carbs, fat, fiber = 0 } = per100g(result);
  const code = printedBarcode(result.barcode);

  return {
    ...(code ? { code } : {}),
    product_name: result.name,
    nutriments: {
      'energy-kcal_100g': kcal,
      proteins_100g: protein,
      carbohydrates_100g: totalCarbsForFoodSource('aiLabel', {
        carbs,
        fiber,
        energyReconciliation: { statedKcalPer100g: kcal, protein, fat },
      }),
      fat_100g: fat,
      fiber_100g: fiber,
    },
    serving_size: result.grams ?? 100,
  };
}
