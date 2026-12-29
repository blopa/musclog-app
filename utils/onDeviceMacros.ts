import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';
import { median } from 'simple-statistics';

import { clampNonNegative, macroEnergyKcal } from './mealPlausibility';

export type OnDeviceMacroIngredient = {
  name: string;
  grams: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type OnDeviceEstimatedIngredient = OnDeviceMacroIngredient & {
  kcal: number;
  fiber: number;
};

export function isFiberTracked(nutritionDisplay: string): boolean {
  return nutritionDisplay.charAt(3) !== '0';
}

export type OnDeviceLabel = {
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};

export function medianLabel(labels: OnDeviceLabel[]): OnDeviceLabel | undefined {
  if (labels.length <= 1) {
    return labels[0];
  }

  const middle = (values: number[]): number => median(values.map(clampNonNegative));

  return {
    name: labels[0].name,
    kcal: middle(labels.map((label) => label.kcal)),
    protein: middle(labels.map((label) => label.protein)),
    carbs: middle(labels.map((label) => label.carbs)),
    fat: middle(labels.map((label) => label.fat)),
  };
}

export function fromLabelPer100g(label: OnDeviceLabel, grams: number): OnDeviceEstimatedIngredient {
  const weight = clampNonNegative(grams);
  const factor = weight / 100;
  let kcal = clampNonNegative(label.kcal) * factor;
  let protein = clampNonNegative(label.protein) * factor;
  let carbs = clampNonNegative(label.carbs) * factor;
  let fat = clampNonNegative(label.fat) * factor;
  const fromMacros = 4 * protein + 4 * carbs + 9 * fat;

  if (kcal > 0 && fromMacros > 0) {
    const ratio = kcal / fromMacros;
    protein *= ratio;
    carbs *= ratio;
    fat *= ratio;
  } else if (kcal === 0 && fromMacros > 0) {
    kcal = fromMacros;
  }

  return {
    name: label.name,
    grams: weight,
    protein: roundToDecimalPlaces(protein, 1),
    carbs: roundToDecimalPlaces(carbs, 1),
    fat: roundToDecimalPlaces(fat, 1),
    fiber: 0,
    kcal: Math.round(kcal),
  };
}

export function withLabelFiber(
  ingredient: OnDeviceEstimatedIngredient,
  fiberPer100g: unknown
): OnDeviceEstimatedIngredient {
  const fiber = roundToDecimalPlaces(
    Math.min((clampNonNegative(fiberPer100g) * ingredient.grams) / 100, ingredient.carbs),
    1
  );
  const carbs = roundToDecimalPlaces(Math.max(0, ingredient.carbs - fiber), 1);

  return {
    ...ingredient,
    fiber,
    carbs,
    kcal: Math.round(macroEnergyKcal({ ...ingredient, carbs, fiber })),
  };
}
