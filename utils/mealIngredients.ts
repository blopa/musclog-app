import Food, { type MicrosData } from '@/database/models/Food';
import Meal from '@/database/models/Meal';
import type {
  FoodDensityUpdate,
  RecipeNestingError,
  SaveMealIngredient,
} from '@/database/services/MealService';
import type { VolumeEntry, VolumeUnit } from '@/utils/foodVolume';
import { scaleMealNutrients, type SubrecipeBasis } from '@/utils/recipeGraph';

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

export function createIngredientLocalId(prefix: string): string {
  const unique =
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

  return `${prefix}-${unique}`;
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

export async function buildIngredientFromFood(
  food: Food,
  amount: number,
  fallbackName: string,
  volume?: VolumeEntry
): Promise<FoodIngredient> {
  const isPerServing = food.resolvedNutritionBasis === 'per_serving';
  const nutrients = isPerServing
    ? food.getNutrientsForServingCount(amount)
    : food.getNutrientsForAmount(amount);
  const referenceGrams = isPerServing ? amount * (await food.getBaseGramWeight()) : amount;

  return {
    kind: 'food',
    localId: createIngredientLocalId(food.id),
    foodId: food.id,
    name: food.name ?? fallbackName,
    amount,
    referenceGrams,
    isPerServing,
    enteredUnit: volume?.enteredUnit,
    enteredAmount: volume?.enteredAmount,
    gramsPerMl: volume?.gramsPerMl,
    foodGramsPerMl: food.gramsPerMl ?? null,
    calories: nutrients.calories,
    protein: nutrients.protein,
    carbs: nutrients.carbs,
    fat: nutrients.fat,
    fiber: nutrients.fiber,
    ...microsWithDefaults(nutrients.micros),
  };
}

export async function buildIngredientFromRecipe(
  meal: Meal,
  amountGrams: number
): Promise<SubrecipeIngredient> {
  const [totals, referenceGrams] = await Promise.all([
    meal.getTotalNutrients(),
    meal.getReferenceGrams(),
  ]);
  const scale = referenceGrams > 0 ? amountGrams / referenceGrams : 0;

  return {
    kind: 'subrecipe',
    localId: createIngredientLocalId(meal.id),
    subrecipeMealId: meal.id,
    name: meal.name ?? '',
    isDeleted: false,
    amount: amountGrams,
    referenceGrams: amountGrams,
    recipeReferenceGrams: referenceGrams,
    recipeBasis: meal.resolvedNutritionBasis,
    recipeServingsCount: meal.recipeServingsCount ?? 1,
    servingGrams: meal.servingGrams ?? undefined,
    ...scaleMealNutrients(totals, scale),
  };
}

export function toSaveIngredients(ingredients: readonly Ingredient[]): {
  items: SaveMealIngredient[];
  densities: FoodDensityUpdate[];
} {
  const densities = new Map<string, number>();
  const items = ingredients.map((ingredient): SaveMealIngredient => {
    if (ingredient.kind === 'subrecipe') {
      return {
        kind: 'subrecipe',
        subrecipeRowId: ingredient.subrecipeRowId,
        subrecipeMealId: ingredient.subrecipeMealId,
        amountGrams: ingredient.amount,
      };
    }

    if (ingredient.gramsPerMl !== undefined) {
      densities.set(ingredient.foodId, ingredient.gramsPerMl);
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
    densities: [...densities].map(([foodId, gramsPerMl]) => ({ foodId, gramsPerMl })),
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
