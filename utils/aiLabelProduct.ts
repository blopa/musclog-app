import type { LabelEnergyUnitChoice } from '@/constants/settings';
import type { MacroEstimate } from '@/utils/coachNutritionTypes';
import type { ProductNutritionPer100g } from '@/utils/externalFoodProduct';
import { MILLIGRAMS_PER_GRAM, SALT_G_PER_SODIUM_G } from '@/utils/gramUnits';
import { toFiniteMacro } from '@/utils/inferCaloriesFromMacros';
import { definedMicros, statedNonNegativeNumber } from '@/utils/nutrientUnits';
import { amountPer100g } from '@/utils/per100g';

import { plausibleMicrosPer100g } from './aiMicros';
import { totalCarbsForFoodSource } from './carbsConvention';
import { readLabelEnergyKcal } from './labelEnergy';

export type LabelReply = Omit<MacroEstimate, 'kcal' | 'saturatedFat' | 'sugar' | 'sodiumMg'> & {
  energyText?: string;
  saturatedFat?: number | null;
  sugar?: number | null;
  salt?: number | null;
  sodiumMg?: number | null;
};

export type AiLabelProduct = {
  source: 'ai';
  code?: string;
  product_name: string;
  ingredients_text?: string;
  nutrition: ProductNutritionPer100g;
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

const sodiumMgFromSalt = (salt: number | undefined): number | undefined =>
  salt === undefined ? undefined : (salt / SALT_G_PER_SODIUM_G) * MILLIGRAMS_PER_GRAM;

export function labelReplyToEstimate(
  { energyText, saturatedFat, sugar, salt, sodiumMg, ...reply }: LabelReply,
  energyUnit: LabelEnergyUnitChoice,
  labelText: string
): MacroEstimate {
  const printed = definedMicros({
    saturatedFat: statedNonNegativeNumber(saturatedFat),
    sugar: statedNonNegativeNumber(sugar),
    sodiumMg: statedNonNegativeNumber(sodiumMg) ?? sodiumMgFromSalt(statedNonNegativeNumber(salt)),
  });

  return {
    ...(printed ?? {}),
    ...reply,
    kcal: readLabelEnergyKcal(String(energyText ?? ''), energyUnit, labelText),
  };
}

export function labelEstimateToProduct(estimate: MacroEstimate): AiLabelProduct {
  const grams = estimate.grams || 100;
  const per100g = (value: number | undefined): number => amountPer100g(value ?? 0, grams);
  const kcal = per100g(estimate.kcal);
  const protein = per100g(estimate.protein);
  const fat = per100g(estimate.fat);
  const fiber = per100g(estimate.fiber);
  const carbs = totalCarbsForFoodSource('aiLabel', {
    carbs: per100g(estimate.carbs),
    fiber,
    energyReconciliation: { statedKcalPer100g: kcal, protein, fat },
  });
  const optionalPer100g = (value: number | undefined): number | undefined =>
    value === undefined ? undefined : per100g(value);
  const sodiumMg = optionalPer100g(estimate.sodiumMg);
  const micros = plausibleMicrosPer100g(
    {
      saturatedFat: optionalPer100g(estimate.saturatedFat),
      sugar: optionalPer100g(estimate.sugar),
      sodium: sodiumMg === undefined ? undefined : sodiumMg / MILLIGRAMS_PER_GRAM,
    },
    { fat, carbs }
  );
  const code = printedBarcode(estimate.barcode);

  return {
    source: 'ai',
    ...(code ? { code } : {}),
    product_name: estimate.name,
    nutrition: {
      calories: toFiniteMacro(kcal),
      protein: toFiniteMacro(protein),
      carbs: toFiniteMacro(carbs),
      fat: toFiniteMacro(fat),
      fiber: toFiniteMacro(fiber),
      ...(micros ? { micros } : {}),
    },
    serving_size: grams,
  };
}
