import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import {
  RECIPE_SCREENSHOT_FOODS,
  RECIPE_SCREENSHOT_MEAL_NAMES,
  type RecipeScreenshotFood,
} from '@/database/seeders/recipeScreenshotData';
import { FoodService } from '@/database/services/FoodService';
import { MealService } from '@/database/services/MealService';

export type RecipeScreenshotSeedSummary = { foods: number; meals: number };

async function createFood(spec: RecipeScreenshotFood): Promise<Food> {
  const food = await FoodService.createCustomFood(spec.name, {
    calories: spec.calories,
    protein: spec.protein,
    carbs: spec.carbs,
    fat: spec.fat,
    fiber: spec.fiber,
  });
  if (spec.gramsPerMl !== undefined) {
    await database.write(() =>
      food.update((record) => {
        record.gramsPerMl = spec.gramsPerMl;
      })
    );
  }

  return food;
}

export async function seedRecipeScreenshotData(): Promise<RecipeScreenshotSeedSummary> {
  const foods = {
    tomatoes: await createFood(RECIPE_SCREENSHOT_FOODS.tomatoes),
    oliveOil: await createFood(RECIPE_SCREENSHOT_FOODS.oliveOil),
    onion: await createFood(RECIPE_SCREENSHOT_FOODS.onion),
    pasta: await createFood(RECIPE_SCREENSHOT_FOODS.pasta),
    mozzarella: await createFood(RECIPE_SCREENSHOT_FOODS.mozzarella),
    beans: await createFood(RECIPE_SCREENSHOT_FOODS.beans),
    milk: await createFood(RECIPE_SCREENSHOT_FOODS.milk),
    flour: await createFood(RECIPE_SCREENSHOT_FOODS.flour),
  };

  const sauce = await MealService.saveMeal(
    null,
    {
      name: RECIPE_SCREENSHOT_MEAL_NAMES.sauce,
      description: 'A big batch for the week',
      nutritionBasis: 'per_recipe',
      recipeServingsCount: 4,
      preparedWeightGrams: 520,
    },
    [
      {
        kind: 'food',
        foodId: foods.tomatoes.id,
        amount: 416,
        enteredUnit: 'ml',
        enteredAmount: 400,
      },
      {
        kind: 'food',
        foodId: foods.oliveOil.id,
        amount: 13.65,
        enteredUnit: 'tbsp',
        enteredAmount: 1,
      },
      { kind: 'food', foodId: foods.onion.id, amount: 150 },
    ]
  );

  const lasagna = await MealService.saveMeal(
    null,
    {
      name: RECIPE_SCREENSHOT_MEAL_NAMES.lasagna,
      description: 'Sunday lasagna',
      nutritionBasis: 'per_recipe',
      recipeServingsCount: 8,
      preparedWeightGrams: 1000,
    },
    [
      { kind: 'food', foodId: foods.pasta.id, amount: 250 },
      { kind: 'food', foodId: foods.mozzarella.id, amount: 200 },
      { kind: 'subrecipe', subrecipeMealId: sauce.id, amountGrams: 450 },
    ]
  );

  const chili = await MealService.saveMeal(
    null,
    {
      name: RECIPE_SCREENSHOT_MEAL_NAMES.chili,
      description: 'Uses the same sauce',
      nutritionBasis: 'per_recipe',
      recipeServingsCount: 4,
    },
    [
      { kind: 'food', foodId: foods.beans.id, amount: 400 },
      { kind: 'subrecipe', subrecipeMealId: sauce.id, amountGrams: 300 },
    ]
  );

  return { foods: Object.keys(foods).length, meals: [sauce, lasagna, chili].length };
}
