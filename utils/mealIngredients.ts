import { randomUUID } from 'expo-crypto';

import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type { ResolvedFoodRow, ResolvedSubrecipeRow } from '@/database/services/mealResolution';
import type { RecipeNestingError, SaveMealIngredient } from '@/database/services/MealService';
import { collapseDensities, type FoodDensityUpdate } from '@/utils/foodDensity';
import { parseVolumeUnit, type VolumeEntry, type VolumeUnit } from '@/utils/foodVolume';
import type { MealNutrients, SubrecipeBasis } from '@/utils/recipeGraph';

type IngredientBase = {
  localId: string;
  name: string;
  amount: number;
  referenceGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar?: number;
  saturatedFat?: number;
  sodium?: number;
  alcohol?: number;
  potassium?: number;
  magnesium?: number;
  zinc?: number;
};

export type FoodIngredient = IngredientBase & {
  kind: 'food';
  mealFoodId?: string;
  foodId: string;
  isPerServing: boolean;
  portionId?: string;
  enteredUnit?: VolumeUnit;
  enteredAmount?: number;
  foodGramsPerMl?: number | null;
  gramsPerMl?: number;
};

export type SubrecipeIngredient = IngredientBase & {
  kind: 'subrecipe';
  subrecipeRowId?: string;
  subrecipeMealId: string;
  isDeleted: boolean;
  recipeReferenceGrams: number;
  recipeBasis: SubrecipeBasis;
  recipeServingsCount: number;
  servingGrams?: number;
};

export type Ingredient = FoodIngredient | SubrecipeIngredient;

export type IngredientMicros = {
  sugar: number;
  saturatedFat: number;
  sodium: number;
  alcohol: number;
  potassium: number;
  magnesium: number;
  zinc: number;
};

export const NESTING_ERROR_KEYS = {
  cycle: 'food.recipe.nestingErrors.cycle',
  depth: 'food.recipe.nestingErrors.depth',
  missing: 'food.recipe.nestingErrors.missing',
} as const satisfies Record<RecipeNestingError['reason'], string>;

export function ingredientsContentKey(ingredients: readonly Ingredient[]): string {
  return ingredients
    .map((item) =>
      JSON.stringify(item, (key, value: unknown) => (key === 'localId' ? undefined : value))
    )
    .sort()
    .join('\n');
}

export function createIngredientLocalId(prefix: string): string {
  return `${prefix}-${randomUUID()}`;
}

export function microsWithDefaults(micros: MicrosData | undefined): IngredientMicros {
  return {
    sugar: micros?.sugar ?? 0,
    saturatedFat: micros?.saturatedFat ?? 0,
    sodium: micros?.sodium ?? 0,
    alcohol: micros?.alcohol ?? 0,
    potassium: micros?.potassium ?? 0,
    magnesium: micros?.magnesium ?? 0,
    zinc: micros?.zinc ?? 0,
  };
}

type FoodFacts = Pick<Food, 'name' | 'resolvedNutritionBasis' | 'gramsPerMl'>;

export function foodIngredient(input: {
  localId: string;
  mealFoodId?: string;
  foodId: string;
  food: FoodFacts | null;
  fallbackName: string;
  amount: number;
  referenceGrams: number;
  portionId?: string;
  volume?: VolumeEntry;
  nutrients: MealNutrients;
  micros?: MicrosData;
}): FoodIngredient {
  return {
    kind: 'food',
    localId: input.localId,
    mealFoodId: input.mealFoodId,
    foodId: input.foodId,
    name: input.food?.name ?? input.fallbackName,
    amount: input.amount,
    referenceGrams: input.referenceGrams,
    isPerServing: input.food?.resolvedNutritionBasis === 'per_serving',
    portionId: input.portionId,
    enteredUnit: input.volume?.enteredUnit,
    enteredAmount: input.volume?.enteredAmount,
    gramsPerMl: input.volume?.gramsPerMl,
    foodGramsPerMl: input.food?.gramsPerMl ?? null,
    ...input.nutrients,
    ...microsWithDefaults(input.micros),
  };
}

export function ingredientFromFoodRow(view: ResolvedFoodRow, fallbackName: string): FoodIngredient {
  const { row } = view;

  return foodIngredient({
    localId: row.id,
    mealFoodId: row.id,
    foodId: row.foodId,
    food: view.food,
    fallbackName,
    amount: row.amount,
    referenceGrams: view.referenceGrams,
    portionId: row.portionId ?? undefined,
    volume: {
      enteredUnit: parseVolumeUnit(row.enteredUnit),
      enteredAmount: row.enteredAmount ?? undefined,
    },
    nutrients: view.nutrients,
    micros: view.micros,
  });
}

type RecipeFacts = Pick<
  Meal,
  'name' | 'resolvedNutritionBasis' | 'recipeServingsCount' | 'servingGrams'
>;

export function subrecipeIngredient(input: {
  localId: string;
  subrecipeRowId?: string;
  subrecipeMealId: string;
  recipe: RecipeFacts | null;
  fallbackName: string;
  isDeleted: boolean;
  amountGrams: number;
  recipeReferenceGrams: number;
  nutrients: MealNutrients;
}): SubrecipeIngredient {
  return {
    kind: 'subrecipe',
    localId: input.localId,
    subrecipeRowId: input.subrecipeRowId,
    subrecipeMealId: input.subrecipeMealId,
    name: input.recipe?.name ?? input.fallbackName,
    isDeleted: input.isDeleted,
    amount: input.amountGrams,
    referenceGrams: input.amountGrams,
    recipeReferenceGrams: input.recipeReferenceGrams,
    recipeBasis: input.recipe?.resolvedNutritionBasis ?? 'per_recipe',
    recipeServingsCount: input.recipe?.recipeServingsCount ?? 1,
    servingGrams: input.recipe?.servingGrams ?? undefined,
    ...input.nutrients,
  };
}

export function ingredientFromSubrecipeRow(
  view: ResolvedSubrecipeRow,
  fallbackName: string
): SubrecipeIngredient {
  return subrecipeIngredient({
    localId: view.row.id,
    subrecipeRowId: view.row.id,
    subrecipeMealId: view.row.subrecipeMealId,
    recipe: view.meal,
    fallbackName,
    isDeleted: view.isDeleted,
    amountGrams: view.row.amountG,
    recipeReferenceGrams: view.referenceGrams,
    nutrients: view.nutrients,
  });
}

export function toSaveIngredients(ingredients: readonly Ingredient[]): {
  items: SaveMealIngredient[];
  densities: FoodDensityUpdate[];
} {
  const items = ingredients.map((ingredient): SaveMealIngredient => {
    if (ingredient.kind === 'subrecipe') {
      return {
        kind: 'subrecipe',
        subrecipeRowId: ingredient.subrecipeRowId,
        subrecipeMealId: ingredient.subrecipeMealId,
        amountGrams: ingredient.amount,
      };
    }

    return {
      kind: 'food',
      mealFoodId: ingredient.mealFoodId,
      foodId: ingredient.foodId,
      amount: ingredient.amount,
      portionId: ingredient.portionId,
      enteredUnit: ingredient.enteredUnit,
      enteredAmount: ingredient.enteredAmount,
    };
  });

  return {
    items,
    densities: collapseDensities(
      ingredients.flatMap((ingredient) => (ingredient.kind === 'food' ? [ingredient] : []))
    ),
  };
}

export function sumIngredientMacros(
  ingredients: readonly Ingredient[],
  scale = 1
): { calories: number; protein: number; carbs: number; fat: number } {
  const totals = ingredients.reduce(
    (acc, ingredient) => ({
      calories: acc.calories + ingredient.calories,
      protein: acc.protein + ingredient.protein,
      carbs: acc.carbs + ingredient.carbs,
      fat: acc.fat + ingredient.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  if (scale === 1) {
    return totals;
  }

  return {
    calories: totals.calories * scale,
    protein: totals.protein * scale,
    carbs: totals.carbs * scale,
    fat: totals.fat * scale,
  };
}

export function sumIngredientAdditionalNutrition(
  ingredients: readonly Ingredient[],
  scale = 1
): {
  fiber: number;
  sugar: number;
  saturatedFat: number;
  sodium: number;
  alcohol: number;
  potassium: number;
  magnesium: number;
  zinc: number;
} {
  const totals = ingredients.reduce(
    (acc, ingredient) => ({
      fiber: acc.fiber + ingredient.fiber,
      sugar: acc.sugar + (ingredient.sugar ?? 0),
      saturatedFat: acc.saturatedFat + (ingredient.saturatedFat ?? 0),
      sodium: acc.sodium + (ingredient.sodium ?? 0),
      alcohol: acc.alcohol + (ingredient.alcohol ?? 0),
      potassium: acc.potassium + (ingredient.potassium ?? 0),
      magnesium: acc.magnesium + (ingredient.magnesium ?? 0),
      zinc: acc.zinc + (ingredient.zinc ?? 0),
    }),
    {
      fiber: 0,
      sugar: 0,
      saturatedFat: 0,
      sodium: 0,
      alcohol: 0,
      potassium: 0,
      magnesium: 0,
      zinc: 0,
    }
  );

  if (scale === 1) {
    return totals;
  }

  return {
    fiber: totals.fiber * scale,
    sugar: totals.sugar * scale,
    saturatedFat: totals.saturatedFat * scale,
    sodium: totals.sodium * scale,
    alcohol: totals.alcohol * scale,
    potassium: totals.potassium * scale,
    magnesium: totals.magnesium * scale,
    zinc: totals.zinc * scale,
  };
}
