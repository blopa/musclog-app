import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import { nutritionRules } from '@/utils/rules/nutrition';

export type MacroProblem =
  | 'invalidValue'
  | 'energyWithoutMacros'
  | 'macrosWithoutEnergy'
  | 'energyMismatch'
  | 'massExceedsGrams'
  | 'impossibleDensity';

export type CheckableIngredient = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  grams: number;
};

const NEGLIGIBLE_KCAL = nutritionRules.mealPlausibility.negligibleKcal;
const ENERGY_TOLERANCE_SHARE = nutritionRules.mealPlausibility.energyToleranceShare;
const ENERGY_SLACK_KCAL = nutritionRules.mealPlausibility.energySlackKcal;
const MASS_TOLERANCE_SHARE = nutritionRules.mealPlausibility.massToleranceShare;
const MASS_SLACK_G = nutritionRules.mealPlausibility.massSlackG;
const MAX_KCAL_PER_GRAM = nutritionRules.mealPlausibility.maxKcalPerGram;
const DENSITY_SLACK_KCAL = nutritionRules.mealPlausibility.densitySlackKcal;

export function macroEnergyKcal(ingredient: CheckableIngredient): number {
  return (
    4 * ingredient.protein + 4 * ingredient.carbs + 9 * ingredient.fat + 2 * (ingredient.fiber ?? 0)
  );
}

export function ingredientMacroProblems(ingredient: CheckableIngredient): MacroProblem[] {
  const values = [
    ingredient.kcal,
    ingredient.protein,
    ingredient.carbs,
    ingredient.fat,
    ingredient.fiber ?? 0,
    ingredient.grams,
  ];
  if (values.some((value) => !Number.isFinite(value) || value < 0) || ingredient.grams <= 0) {
    return ['invalidValue'];
  }

  const fiber = ingredient.fiber ?? 0;
  const macroMass = ingredient.protein + ingredient.carbs + ingredient.fat + fiber;
  const computed = macroEnergyKcal(ingredient);
  const larger = Math.max(ingredient.kcal, computed);
  const problems: MacroProblem[] = [];

  if (ingredient.kcal >= NEGLIGIBLE_KCAL && macroMass < 0.5) {
    problems.push('energyWithoutMacros');
  } else if (computed >= NEGLIGIBLE_KCAL && ingredient.kcal <= 1) {
    problems.push('macrosWithoutEnergy');
  } else if (
    larger >= 2 * ENERGY_SLACK_KCAL &&
    Math.abs(ingredient.kcal - computed) >
      Math.max(ENERGY_TOLERANCE_SHARE * larger, ENERGY_SLACK_KCAL)
  ) {
    problems.push('energyMismatch');
  }

  if (macroMass > ingredient.grams * (1 + MASS_TOLERANCE_SHARE) + MASS_SLACK_G) {
    problems.push('massExceedsGrams');
  }

  if (ingredient.kcal > MAX_KCAL_PER_GRAM * ingredient.grams + DENSITY_SLACK_KCAL) {
    problems.push('impossibleDensity');
  }

  return problems;
}

export const hasDatabaseNumbers = (ingredient: {
  foodId?: string;
  tableFoodCode?: number;
}): boolean => Boolean(ingredient.foodId) || ingredient.tableFoodCode !== undefined;

export function estimateProblems(
  ingredient: CheckableIngredient & { foodId?: string; tableFoodCode?: number }
): MacroProblem[] {
  return hasDatabaseNumbers(ingredient) ? [] : ingredientMacroProblems(ingredient);
}

export function clampNonNegative(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

export function reconcileIngredientMacros<T extends CheckableIngredient>(ingredient: T): T {
  if (ingredientMacroProblems(ingredient).length === 0) {
    return ingredient;
  }

  if (!Number.isFinite(ingredient.grams) || ingredient.grams <= 0) {
    return ingredient;
  }

  let protein = clampNonNegative(ingredient.protein);
  let carbs = clampNonNegative(ingredient.carbs);
  let fat = clampNonNegative(ingredient.fat);
  let fiber = clampNonNegative(ingredient.fiber ?? 0);
  let kcal = clampNonNegative(ingredient.kcal);

  const macroMass = protein + carbs + fat + fiber;
  if (macroMass > ingredient.grams) {
    const scale = ingredient.grams / macroMass;
    protein *= scale;
    carbs *= scale;
    fat *= scale;
    fiber *= scale;
  }

  if (protein + carbs + fat + fiber >= 0.5) {
    kcal = Math.round(macroEnergyKcal({ ...ingredient, kcal, protein, carbs, fat, fiber }));
  }

  return {
    ...ingredient,
    kcal,
    protein: roundToDecimalPlaces(protein, 1),
    carbs: roundToDecimalPlaces(carbs, 1),
    fat: roundToDecimalPlaces(fat, 1),
    fiber: ingredient.fiber === undefined ? undefined : roundToDecimalPlaces(fiber, 1),
  };
}
