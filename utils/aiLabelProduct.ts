import type { LabelEnergyUnitChoice } from '@/constants/settings';

import { statedAmount, withPlausibleMicros } from './aiMicros';
import { totalCarbsForFoodSource } from './carbsConvention';
import type { MacroEstimate } from './coachAI';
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
  nutriments: {
    'energy-kcal_100g': number;
    proteins_100g: number;
    carbohydrates_100g: number;
    fat_100g: number;
    fiber_100g: number;
    'saturated-fat_100g'?: number;
    sugars_100g?: number;
    sodium_100g?: number;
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

const SALT_G_PER_SODIUM_G = 2.5;

const sodiumMgFromSalt = (salt: number | undefined): number | undefined =>
  salt === undefined ? undefined : (salt / SALT_G_PER_SODIUM_G) * 1000;

export function labelReplyToEstimate(
  { energyText, saturatedFat, sugar, salt, sodiumMg, ...reply }: LabelReply,
  energyUnit: LabelEnergyUnitChoice,
  labelText: string
): MacroEstimate {
  const printed = {
    saturatedFat: statedAmount(saturatedFat),
    sugar: statedAmount(sugar),
    sodiumMg: statedAmount(sodiumMg) ?? sodiumMgFromSalt(statedAmount(salt)),
  };

  return {
    ...reply,
    ...Object.fromEntries(Object.entries(printed).filter(([, value]) => value !== undefined)),
    kcal: readLabelEnergyKcal(String(energyText ?? ''), energyUnit, labelText),
  };
}

export function labelEstimateToProduct(estimate: MacroEstimate): AiLabelProduct {
  const grams = estimate.grams || 100;
  const per100g = (value: number | undefined): number => ((value ?? 0) / grams) * 100;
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
  const { microsPer100g: micros } = withPlausibleMicros({
    kcal,
    protein,
    carbs,
    fat,
    grams: 100,
    microsPer100g: {
      saturatedFat: optionalPer100g(estimate.saturatedFat),
      sugar: optionalPer100g(estimate.sugar),
      sodium: sodiumMg === undefined ? undefined : sodiumMg / 1000,
    },
  });
  const code = printedBarcode(estimate.barcode);

  return {
    source: 'ai',
    ...(code ? { code } : {}),
    product_name: estimate.name,
    nutriments: {
      'energy-kcal_100g': kcal,
      proteins_100g: protein,
      carbohydrates_100g: carbs,
      fat_100g: fat,
      fiber_100g: fiber,
      ...(micros?.saturatedFat === undefined ? {} : { 'saturated-fat_100g': micros.saturatedFat }),
      ...(micros?.sugar === undefined ? {} : { sugars_100g: micros.sugar }),
      ...(micros?.sodium === undefined ? {} : { sodium_100g: micros.sodium }),
    },
    serving_size: grams,
  };
}
