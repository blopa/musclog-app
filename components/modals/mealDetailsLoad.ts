import type { TFunction } from 'i18next';
import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import type { MealIngredient } from '@/components/cards/IngredientListModal';
import type { Units } from '@/constants/settings';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type NutritionLog from '@/database/models/NutritionLog';
import { resolveMeals } from '@/database/services/mealResolution';
import { defaultMealPortion } from '@/utils/mealPortion';
import { ZERO_MEAL_NUTRIENTS } from '@/utils/recipeGraph';
import { getMassUnitLabel } from '@/utils/unitConversion';

type MealNutrientsShown = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type LoadedIngredient = Omit<MealIngredient, 'name'> & {
  name: string;
  isRecipe: boolean;
};

export type MealDetails = {
  nutrients: MealNutrientsShown | null;
  ingredients: LoadedIngredient[];
  totalGrams: number;
  defaultAmountGrams: number;
};

export type PortionSource = { foodLog: NutritionLog } | { food: Food };

export const NO_MEAL_DETAILS: MealDetails = {
  nutrients: null,
  ingredients: [],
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

export function failedMealDetails(meal: Meal): MealDetails {
  return {
    nutrients: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
    ingredients: [],
    totalGrams: 0,
    defaultAmountGrams: untouchedAmountGrams(meal),
  };
}

export async function readMealDetails(meal: Meal): Promise<MealDetails> {
  const resolved = (await resolveMeals([meal.id])).get(meal.id);
  const nutrients = roundedNutrients(resolved?.totalNutrients ?? ZERO_MEAL_NUTRIENTS);

  if (!resolved) {
    return {
      nutrients,
      ingredients: [],
      totalGrams: 0,
      defaultAmountGrams: untouchedAmountGrams(meal),
    };
  }

  const portion = defaultMealPortion(meal, resolved.rawGrams);

  return {
    nutrients,
    ingredients: [
      ...resolved.foods.map(
        ({ food, referenceGrams, nutrients: foodNutrients }): LoadedIngredient => ({
          name: food?.name?.trim() ?? '',
          isRecipe: false,
          grams: roundToDecimalPlaces(referenceGrams),
          kcal: roundToDecimalPlaces(foodNutrients.calories),
          protein: roundToDecimalPlaces(foodNutrients.protein),
          carbs: roundToDecimalPlaces(foodNutrients.carbs),
          fat: roundToDecimalPlaces(foodNutrients.fat),
        })
      ),
      ...resolved.subrecipes.map(
        ({ row, meal: recipe, nutrients: recipeNutrients }): LoadedIngredient => ({
          name: recipe?.name?.trim() ?? '',
          isRecipe: true,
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

export function ingredientLabels(
  ingredients: readonly LoadedIngredient[],
  t: TFunction
): MealIngredient[] {
  return ingredients.map(({ name, isRecipe, ...figures }) => ({
    ...figures,
    name: isRecipe
      ? t('food.recipe.ingredientName', { name: name || t('food.recipe.deletedName') })
      : name || t('food.unknownFood'),
  }));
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
