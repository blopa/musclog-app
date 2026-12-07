jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type MealSubrecipe from '@/database/models/MealSubrecipe';
import {
  RECIPE_SCREENSHOT_FOODS,
  RECIPE_SCREENSHOT_MEAL_NAMES,
} from '@/database/seeders/recipeScreenshotData';
import { seedRecipeScreenshotData } from '@/database/seeders/recipeScreenshots';
import { resolveMeals } from '@/database/services/mealResolution';

async function totalsOf(meal: Meal) {
  return (await resolveMeals([meal.id])).get(meal.id)!.totalNutrients;
}

const live = Q.where('deleted_at', Q.eq(null));

describe('seedRecipeScreenshotData', () => {
  it('creates the recipes the screenshot spec opens, one nested inside the others', async () => {
    const summary = await seedRecipeScreenshotData();

    expect(summary).toEqual({ foods: 8, meals: 3 });
    const meals = await database.get<Meal>('meals').query(live).fetch();
    const byName = new Map(meals.map((meal) => [meal.name, meal]));
    const sauce = byName.get(RECIPE_SCREENSHOT_MEAL_NAMES.sauce);
    const lasagna = byName.get(RECIPE_SCREENSHOT_MEAL_NAMES.lasagna);
    const chili = byName.get(RECIPE_SCREENSHOT_MEAL_NAMES.chili);
    expect(sauce && lasagna && chili).toBeTruthy();

    const links = await database.get<MealSubrecipe>('meal_subrecipes').query(live).fetch();
    expect(links.map((row) => [row.mealId, row.subrecipeMealId]).sort()).toEqual(
      [
        [lasagna?.id, sauce?.id],
        [chili?.id, sauce?.id],
      ].sort()
    );
    expect((lasagna ? await totalsOf(lasagna) : undefined)?.calories).toBeGreaterThan(
      (sauce ? await totalsOf(sauce) : undefined)?.calories ?? 0
    );
  });

  it('gives the foods with a known density a weight per volume and leaves the others to ask', async () => {
    await seedRecipeScreenshotData();

    const foods = await database.get<Food>('foods').query(live).fetch();
    const density = (name: string) => foods.find((food) => food.name === name)?.gramsPerMl;
    expect(density(RECIPE_SCREENSHOT_FOODS.milk.name)).toBe(
      RECIPE_SCREENSHOT_FOODS.milk.gramsPerMl
    );
    expect(density(RECIPE_SCREENSHOT_FOODS.oliveOil.name)).toBe(
      RECIPE_SCREENSHOT_FOODS.oliveOil.gramsPerMl
    );
    expect(density(RECIPE_SCREENSHOT_FOODS.flour.name)).toBeFalsy();
    expect(density(RECIPE_SCREENSHOT_FOODS.onion.name)).toBeFalsy();
  });
});
