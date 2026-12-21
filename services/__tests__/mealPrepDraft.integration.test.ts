jest.mock('@/services/AiService', () => ({ __esModule: true, default: {} }));
jest.mock('@/utils/coachAI', () => ({ requestStructured: jest.fn() }));
jest.mock('@/utils/aiFailover', () => ({ withFailover: (callback: unknown) => callback }));
jest.mock('@/services/mealPlanIngredientResolution', () => ({
  resolveMealPlanIngredients: jest.fn(),
}));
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
import { mealPrep } from '@/services/mealPrep';
import { type MealPrepDraft, saveMealPrepDraft } from '@/services/mealPrepDraft';

const draft: MealPrepDraft = {
  date: '2026-12-30',
  mealType: 'lunch',
  name: 'Corn bowl',
  servings: 1,
  ingredients: [
    {
      name: 'Corn',
      grams: 100,
      status: 'estimated',
      nutritionPer100g: { calories: 100, protein: 3, carbs: 20, fat: 1, fiber: 2 },
    },
  ],
};

async function savedRecords() {
  const recipes = await database.get<Meal>('meals').query().fetch();
  const foods = await database.get<Food>('foods').query().fetch();
  const logs = await database.get<NutritionLog>('nutrition_logs').query().fetch();
  const { reservations } = await mealPrep.list();
  return { recipes, foods, logs, reservations };
}

it('writes only one reviewed slot and refuses a racing or stale confirmation without side effects', async () => {
  const results = await Promise.allSettled([
    saveMealPrepDraft(draft),
    saveMealPrepDraft({ ...draft, name: 'Another recipe' }),
  ]);
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  expect(results).toContainEqual(
    expect.objectContaining({
      status: 'rejected',
      reason: expect.objectContaining({ name: 'MealPrepSlotOccupiedError' }),
    })
  );
  const { recipes, foods, logs, reservations } = await savedRecords();
  expect(recipes).toHaveLength(1);
  expect(foods).toHaveLength(1);
  expect(foods[0]).toMatchObject({ name: 'Corn', isAiGenerated: true });
  expect(reservations).toEqual([
    expect.objectContaining({ date: draft.date, mealType: 'lunch', recipeId: recipes[0].id }),
  ]);
  expect(logs).toHaveLength(0);
});

it('does not save unresolved ingredients', async () => {
  await expect(
    saveMealPrepDraft({
      ...draft,
      ingredients: [{ name: 'Corn', grams: 100, status: 'unresolved' }],
    })
  ).rejects.toMatchObject({ code: 'unresolved-ingredient' });
  expect(await savedRecords()).toEqual({ recipes: [], foods: [], logs: [], reservations: [] });
});

it('reuses reviewed local food and refuses changed nutrition before creating a new recipe', async () => {
  await saveMealPrepDraft(draft);
  const existing = (await savedRecords()).foods[0];
  const reviewed: MealPrepDraft = {
    ...draft,
    mealType: 'dinner',
    name: 'Another corn dish',
    ingredients: draft.ingredients.map((row) => ({ ...row, foodId: existing.id })),
  };

  await saveMealPrepDraft(reviewed);
  expect((await savedRecords()).foods).toHaveLength(1);
  await database.write(() =>
    existing.update((food) => {
      food.calories = 125;
    })
  );
  await expect(saveMealPrepDraft({ ...reviewed, mealType: 'breakfast' })).rejects.toThrow(
    'A reviewed ingredient has changed'
  );
  const { recipes, foods, logs, reservations } = await savedRecords();
  expect(recipes).toHaveLength(2);
  expect(foods).toHaveLength(1);
  expect(reservations).toHaveLength(2);
  expect(logs).toHaveLength(0);
});
