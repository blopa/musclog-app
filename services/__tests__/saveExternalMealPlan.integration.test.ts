jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => {}),
  removeLogsFromHealthPlatform: jest.fn(async () => {}),
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import type MealFood from '@/database/models/MealFood';
import type NutritionLog from '@/database/models/NutritionLog';
import type { ResolvedMealPlan } from '@/services/mealPlanIngredientResolution';
import { mealPrep } from '@/services/mealPrep';
import { saveExternalMealPlan } from '@/services/saveExternalMealPlan';

const example: ResolvedMealPlan = {
  schema: 'musclog-meal-plan',
  version: 1,
  name: 'Two lunches',
  recipes: [
    {
      id: 'lunch',
      name: 'Corn and rice',
      servings: 2,
      ingredients: [
        {
          name: 'Corn',
          grams: 120,
          source: 'off',
          externalId: '0123456789012',
          nutritionStatus: 'provider',
          microsPer100g: { sugar: 3, sodium: 0.2 },
          nutritionPer100g: { calories: 100, protein: 3, carbs: 19, fat: 1, fiber: 2 },
        },
        {
          name: 'Cooked rice',
          grams: 100,
          source: 'usda',
          externalId: '12345',
          nutritionStatus: 'provided-fallback',
          nutritionPer100g: { calories: 130, protein: 2, carbs: 28, fat: 0.3, fiber: 1 },
        },
      ],
    },
  ],
  meals: [
    { day: 1, mealType: 'lunch', recipeId: 'lunch', servings: 1 },
    { day: 3, mealType: 'lunch', recipeId: 'lunch', servings: 1 },
  ],
};

const notes = { 'ai-estimate': 'AI estimate', 'provided-fallback': 'Provided value (unverified)' };
const firstDay = new Date(2026, 11, 30);

describe('external meal plan confirmation', () => {
  it('creates a recipe and local scheduled meals, not diary rows or stock', async () => {
    await saveExternalMealPlan(example, firstDay, notes);
    const foods = await database.get<Food>('foods').query().fetch();
    const [recipe] = await database.get<Meal>('meals').query().fetch();
    const state = await mealPrep.list();

    expect(foods).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: 'openfood',
          externalId: '0123456789012',
          isAiGenerated: false,
          calories: 100,
          micros: expect.objectContaining({ sugar: 3, sodium: 0.2 }),
        }),
        expect.objectContaining({
          source: 'usda',
          externalId: '12345',
          isAiGenerated: true,
          description: notes['provided-fallback'],
          calories: 130,
        }),
      ])
    );
    expect(recipe).toMatchObject({ name: 'Corn and rice', recipeServingsCount: 2 });
    expect(
      state.reservations
        .map(({ date, recipeId, mealType, servings }) => [date, recipeId, mealType, servings])
        .sort()
    ).toEqual([
      ['2026-12-30', recipe.id, 'lunch', 1],
      ['2027-01-01', recipe.id, 'lunch', 1],
    ]);
    expect(state.batches).toHaveLength(0);
    expect(await database.get<NutritionLog>('nutrition_logs').query().fetch()).toHaveLength(0);
  });

  it('preserves distinct draft micronutrients for otherwise identical ingredients', async () => {
    const original = example.recipes[0].ingredients[0];
    const draft: ResolvedMealPlan = {
      ...example,
      recipes: [
        {
          ...example.recipes[0],
          ingredients: [
            {
              ...original,
              source: 'ai',
              externalId: null,
              nutritionStatus: 'ai-estimate',
              microsPer100g: { sugar: 1 },
            },
            {
              ...original,
              source: 'ai',
              externalId: null,
              nutritionStatus: 'ai-estimate',
              microsPer100g: { sugar: 2 },
            },
          ],
        },
      ],
    };
    await saveExternalMealPlan(draft, firstDay, notes);
    const foods = await database.get<Food>('foods').query().fetch();
    expect(foods.map((food) => food.micros?.sugar).sort()).toEqual([1, 2]);
  });

  it('leaves nothing saved when the final database write fails', async () => {
    const write = jest
      .spyOn(database, 'batch')
      .mockRejectedValueOnce(new Error('disk unavailable'));
    try {
      await expect(saveExternalMealPlan(example, firstDay, notes)).rejects.toThrow(
        'disk unavailable'
      );
    } finally {
      write.mockRestore();
    }
    expect(await database.get<Meal>('meals').query().fetch()).toHaveLength(0);
    expect(await database.get<Food>('foods').query().fetch()).toHaveLength(0);
    expect((await mealPrep.list()).reservations).toHaveLength(0);
    expect(await database.get<NutritionLog>('nutrition_logs').query().fetch()).toHaveLength(0);
  });

  it('persists enteredUnit, enteredAmount and gramsPerMl while keeping MealFood.amount canonical in grams', async () => {
    const existing = await database.write(() =>
      database.get<Food>('foods').create((row) => {
        row.name = 'Whole milk';
        row.source = 'local';
        row.isAiGenerated = false;
        row.calories = 61;
        row.protein = 3.2;
        row.carbs = 4.8;
        row.fat = 3.3;
        row.fiber = 0;
        row.nutritionBasis = 'per_100g';
        row.isFavorite = false;
        row.createdAt = 1;
        row.updatedAt = 1;
      })
    );

    const reviewedIngredient: ResolvedMealPlan['recipes'][number]['ingredients'][number] = {
      name: 'Whole milk',
      grams: 257.5,
      enteredUnit: 'cup',
      enteredAmount: 1,
      gramsPerMl: 1.03,
      source: 'ai',
      externalId: null,
      nutritionStatus: 'ai-estimate',
      nutritionPer100g: { calories: 61, protein: 3.2, carbs: 4.8, fat: 3.3, fiber: 0 },
    };

    const plan: ResolvedMealPlan = {
      ...example,
      recipes: [
        {
          id: 'lunch',
          name: 'Oats and milk',
          servings: 1,
          ingredients: [
            reviewedIngredient,
            {
              name: 'Olive oil',
              grams: 13.8,
              enteredUnit: 'tbsp',
              enteredAmount: 1,
              gramsPerMl: 0.92,
              source: 'ai',
              externalId: null,
              nutritionStatus: 'ai-estimate',
              nutritionPer100g: { calories: 884, protein: 0, carbs: 0, fat: 100, fiber: 0 },
            },
            {
              name: 'Oats',
              grams: 60,
              source: 'ai',
              externalId: null,
              nutritionStatus: 'ai-estimate',
              nutritionPer100g: { calories: 389, protein: 17, carbs: 66, fat: 7, fiber: 11 },
            },
          ],
        },
      ],
      meals: [{ day: 1, mealType: 'breakfast', recipeId: 'lunch', servings: 1 }],
    };

    await saveExternalMealPlan(plan, firstDay, notes, {
      reviewedLocalFoods: new Map([[reviewedIngredient, existing.id]]),
    });

    const foods = await database.get<Food>('foods').query().fetch();
    const updatedExisting = foods.find((f) => f.id === existing.id);
    const oil = foods.find((f) => f.name === 'Olive oil');
    const oats = foods.find((f) => f.name === 'Oats');
    expect(updatedExisting?.gramsPerMl).toBe(1.03);
    expect(oil?.gramsPerMl).toBe(0.92);
    expect(oats?.gramsPerMl).toBeNull();

    const rows = await database.get<MealFood>('meal_foods').query().fetch();
    const byFoodId = new Map(rows.map((r) => [r.foodId, r]));
    expect(byFoodId.get(existing.id)).toMatchObject({
      amount: 257.5,
      enteredUnit: 'cup',
      enteredAmount: 1,
    });
    expect(byFoodId.get(oil!.id)).toMatchObject({
      amount: 13.8,
      enteredUnit: 'tbsp',
      enteredAmount: 1,
    });
    expect(byFoodId.get(oats!.id)).toMatchObject({
      amount: 60,
      enteredUnit: 'g',
      enteredAmount: 60,
    });
  });
});
