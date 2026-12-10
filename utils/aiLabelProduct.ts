import type { EnergyUnit } from '@/constants/settings';

import { totalCarbsForFoodSource } from './carbsConvention';
import type { MacroEstimate } from './coachAI';
import { kcalToKj, kjToKcal } from './energyUnit';
import {
  type CheckableIngredient,
  ingredientMacroProblems,
  type MacroProblem,
} from './mealPlausibility';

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

const ENERGY_PROBLEMS: readonly MacroProblem[] = [
  'energyWithoutMacros',
  'macrosWithoutEnergy',
  'energyMismatch',
  'impossibleDensity',
];

const energyFitsMacros = (reading: CheckableIngredient): boolean =>
  !ingredientMacroProblems(reading).some((problem) => ENERGY_PROBLEMS.includes(problem));

function labelEnergyKcal(per100g: CheckableIngredient, readAs: EnergyUnit): number {
  if (energyFitsMacros(per100g)) {
    return per100g.kcal;
  }

  const otherUnit = readAs === 'kj' ? kcalToKj(per100g.kcal) : kjToKcal(per100g.kcal);

  return energyFitsMacros({ ...per100g, kcal: otherUnit }) ? otherUnit : per100g.kcal;
}

export function macroEstimateToAiLabelProduct(
  result: MacroEstimate,
  readAs: EnergyUnit = 'kcal'
): AiLabelProduct {
  const grams = result.grams ?? 100;
  const per100g = (value: number | undefined): number => ((value ?? 0) / grams) * 100;
  const printed = {
    kcal: per100g(result.kcal),
    protein: per100g(result.protein),
    carbs: per100g(result.carbs),
    fat: per100g(result.fat),
    fiber: per100g(result.fiber),
    grams: 100,
  };
  const kcal = labelEnergyKcal(printed, readAs);

  return {
    product_name: result.name,
    nutriments: {
      'energy-kcal_100g': kcal,
      proteins_100g: printed.protein,
      carbohydrates_100g: totalCarbsForFoodSource('aiLabel', {
        carbs: printed.carbs,
        fiber: printed.fiber,
        energyReconciliation: {
          statedKcalPer100g: kcal,
          protein: printed.protein,
          fat: printed.fat,
        },
      }),
      fat_100g: printed.fat,
      fiber_100g: printed.fiber,
    },
    serving_size: grams,
  };
}
