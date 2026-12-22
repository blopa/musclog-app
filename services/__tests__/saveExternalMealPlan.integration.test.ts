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
});
