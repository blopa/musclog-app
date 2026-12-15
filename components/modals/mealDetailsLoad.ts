import type { TFunction } from 'i18next';

import type { MealIngredient } from '@/components/cards/MealNutritionHighlightCard';
import type { Units } from '@/constants/settings';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type NutritionLog from '@/database/models/NutritionLog';
import { resolveMeals } from '@/database/services/mealResolution';
import { defaultMealPortion } from '@/utils/mealPortion';
import { ZERO_MEAL_NUTRIENTS } from '@/utils/recipeGraph';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';
import { getMassUnitLabel } from '@/utils/unitConversion';

type MealNutrientsShown = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type MealDetails = {
  nutrients: MealNutrientsShown | null;
  ingredientLabels: MealIngredient[];
  totalGrams: number;
  defaultAmountGrams: number;
};

export type MealDetailsInput = { meal: Meal; locale: string; units: Units; t: TFunction };

export type PortionSource = { foodLog: NutritionLog } | { food: Food };

export const NO_MEAL_DETAILS: MealDetails = {
  nutrients: null,
  ingredientLabels: [],
  totalGrams: 0,
  defaultAmountGrams: 0,
};

function roundedNutrients(nutrients: MealNutrientsShown): MealNutrientsShown {
  return {
    calories: roundToDecimalPlaces(nutrients.calories),
    protein: roundToDecimalPlaces(nutrients.protein),
    carbs: roundToDecimalPlaces(nutrients.carbs),
    fat: roundToDecimalPlaces(nutrients.fat),
    fiber: roundToDecimalPlaces(nutrients.fiber),
  };
}

function untouchedAmountGrams(meal: Meal): number {
  return meal.resolvedNutritionBasis === 'per_recipe' ? 100 : 1;
}

export function failedMealDetails({ meal }: MealDetailsInput): MealDetails {
  return {
    nutrients: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
    ingredientLabels: [],
    totalGrams: 0,
    defaultAmountGrams: untouchedAmountGrams(meal),
  };
}

export async function readMealDetails({ meal, t }: MealDetailsInput): Promise<MealDetails> {
  const resolved = (await resolveMeals([meal.id])).get(meal.id);
  const nutrients = roundedNutrients(resolved?.totalNutrients ?? ZERO_MEAL_NUTRIENTS);

  if (!resolved) {
    return {
      nutrients,
      ingredientLabels: [],
      totalGrams: 0,
      defaultAmountGrams: untouchedAmountGrams(meal),
    };
  }

  const portion = defaultMealPortion(meal, resolved.rawGrams);

  return {
    nutrients,
    ingredientLabels: [
      ...resolved.foods.map(
        ({ food, referenceGrams, nutrients: foodNutrients }): MealIngredient => ({
          name: food?.name?.trim() || t('food.unknownFood'),
          grams: roundToDecimalPlaces(referenceGrams),
          kcal: roundToDecimalPlaces(foodNutrients.calories),
          protein: roundToDecimalPlaces(foodNutrients.protein),
          carbs: roundToDecimalPlaces(foodNutrients.carbs),
          fat: roundToDecimalPlaces(foodNutrients.fat),
        })
      ),
      ...resolved.subrecipes.map(
        ({ row, meal: recipe, nutrients: recipeNutrients }): MealIngredient => ({
          name: t('food.recipe.ingredientName', {
            name: recipe?.name?.trim() || t('food.recipe.deletedName'),
          }),
          grams: roundToDecimalPlaces(row.amountG),
          kcal: roundToDecimalPlaces(recipeNutrients.calories),
          protein: roundToDecimalPlaces(recipeNutrients.protein),
          carbs: roundToDecimalPlaces(recipeNutrients.carbs),
          fat: roundToDecimalPlaces(recipeNutrients.fat),
        })
      ),
    ],
    totalGrams: portion.totalGrams,
    defaultAmountGrams: portion.amount,
  };
}

export async function readPortionName(source: PortionSource): Promise<string | null> {
  const portion =
    'food' in source
      ? await source.food.getDefaultPortionAsync()
      : await (source.foodLog.portionId ? source.foodLog.portion : null);

  return portion?.name || null;
}

export function isServingMeal(meal: Meal | null | undefined): boolean {
  const basis = meal?.resolvedNutritionBasis;

  return basis === 'per_serving' || basis === 'per_gram';
}

export function servingUnitLabelFor({
  meal,
  portionSource,
  portionName,
  units,
  t,
}: {
  meal: Meal | null | undefined;
  portionSource: PortionSource | null;
  portionName: string | null;
  units: Units;
  t: TFunction;
}): string {
  if (isServingMeal(meal)) {
    return meal?.defaultPortionName || t('food.foodDetails.serving');
  }

  if (portionSource !== null) {
    return portionName || t('food.foodDetails.serving');
  }

  return getMassUnitLabel(units);
}
