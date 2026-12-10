import type { LabelEnergyUnitChoice } from '@/constants/settings';

import { totalCarbsForFoodSource } from './carbsConvention';
import type { MacroEstimate } from './coachAI';
import { readLabelEnergyKcal } from './labelEnergy';

export type LabelReply = Omit<MacroEstimate, 'kcal'> & { energyText?: string };

export type AiLabelProduct = {
  source: 'ai';
  code?: string;
  product_name: string;
  ingredients_text?: string;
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

export function labelReplyToEstimate(
  { energyText, ...reply }: LabelReply,
  energyUnit: LabelEnergyUnitChoice,
  labelText: string
): MacroEstimate {
  return { ...reply, kcal: readLabelEnergyKcal(String(energyText ?? ''), energyUnit, labelText) };
}

export function labelEstimateToProduct(estimate: MacroEstimate): AiLabelProduct {
  const grams = estimate.grams || 100;
  const per100g = (value: number | undefined): number => ((value ?? 0) / grams) * 100;
  const kcal = per100g(estimate.kcal);
  const protein = per100g(estimate.protein);
  const fat = per100g(estimate.fat);
  const fiber = per100g(estimate.fiber);
  const code = printedBarcode(estimate.barcode);

  return {
    source: 'ai',
    ...(code ? { code } : {}),
    product_name: estimate.name,
    nutriments: {
      'energy-kcal_100g': kcal,
      proteins_100g: protein,
      carbohydrates_100g: totalCarbsForFoodSource('aiLabel', {
        carbs: per100g(estimate.carbs),
        fiber,
        energyReconciliation: { statedKcalPer100g: kcal, protein, fat },
      }),
      fat_100g: fat,
      fiber_100g: fiber,
    },
    serving_size: grams,
  };
}
