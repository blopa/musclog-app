jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => {}),
  removeLogsFromHealthPlatform: jest.fn(async () => {}),
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import Food from '@/database/models/Food';
import NutritionLog from '@/database/models/NutritionLog';
import { FOOD_LOG_MAJOR, FOOD_LOG_SCHEMA_ID } from '@/utils/aiFoodLog/contract';
import { mealNameFromFoods, toTrackMealIngredients } from '@/utils/aiFoodLog/logPlan';
import { trackedMealTotals } from '@/utils/trackedMealTotals';

import { logTrackedMeal } from '../trackedMealLogging';
import { readExternalFoodLog } from '../externalFoodLog';

const file = (foods: unknown[], extra: Record<string, unknown> = {}) =>
  JSON.stringify({ schema: FOOD_LOG_SCHEMA_ID, version: FOOD_LOG_MAJOR, foods, ...extra });

const rice = {
  name: 'White rice',
  grams: 200,
  calories: 260,
  protein: 5,
  carbs: 56,
  fat: 0.6,
  fiber: 4,
};
const chicken = { name: 'Chicken', grams: 150, calories: 248, protein: 46, carbs: 0, fat: 5.4 };

const day = new Date(2026, 10, 7);
const lunchtime = new Date(2026, 10, 7, 12, 45);

const storedLogs = () => database.get<NutritionLog>('nutrition_logs').query().fetch();

async function importAndLog(
  foods: unknown[],
  extra: Record<string, unknown> = {},
  portionScale = 1
) {
  const read = await readExternalFoodLog(file(foods, extra));
  if (!read.ok) {
    throw new Error(`file was refused: ${read.error}`);
  }

  const ingredients = toTrackMealIngredients(read.ingredients);
  const grams = ingredients.reduce((sum, item) => sum + item.grams, 0);
  await logTrackedMeal({
    ingredients,
    date: day,
    mealType: 'lunch',
    portionGrams: grams * portionScale,
    mealName: mealNameFromFoods(ingredients, read.log.mealName),
    consumedTime: lunchtime,
  });

  return ingredients;
}

describe('logging an assistant-written file', () => {
  it("stores the assistant's net carbs as the canonical total carbs", async () => {
    await importAndLog([rice]);

    const [log] = await storedLogs();
    const snapshot = await log.getDecryptedSnapshot();

    expect(log.amount).toBe(200);
    expect(log.type).toBe('lunch');
    expect(snapshot.loggedFoodName).toBe('White rice');
    expect(snapshot.loggedCarbs).toBeCloseTo(30);
    expect(snapshot.loggedFiber).toBeCloseTo(2);
    expect(snapshot.loggedCalories).toBeCloseTo(130);
  });

  it('logs the day and time chosen in the review, on the meal chosen there', async () => {
    await importAndLog([rice]);

    const [log] = await storedLogs();
    const logged = new Date(log.date);

    expect(logged.getFullYear()).toBe(2026);
    expect(logged.getMonth()).toBe(10);
    expect(logged.getDate()).toBe(7);
    expect(logged.getHours()).toBe(12);
    expect(logged.getMinutes()).toBe(45);
  });

  it('logs several foods as one meal when the person groups them', async () => {
    await importAndLog([chicken, rice], { mealName: 'Chicken and rice' });

    const logs = await storedLogs();

    expect(logs).toHaveLength(2);
    expect(logs[0].groupId).toBeTruthy();
    expect(logs[0].groupId).toBe(logs[1].groupId);
    expect(logs.map((log) => log.loggedMealName)).toEqual(['Chicken and rice', 'Chicken and rice']);
  });

  it('logs a single food as a loose entry, never a group', async () => {
    await importAndLog([rice], { mealName: 'Just rice' });

    const [log] = await storedLogs();

    expect(await storedLogs()).toHaveLength(1);
    expect(log.groupId).toBeFalsy();
  });

  it('links a matched foundation food and uses its own macros for the amount', async () => {
    const banana = await database.write(() =>
      database.get<Food>('foods').create((food) => {
        food.name = 'Banana, raw';
        food.source = 'foundation';
        food.calories = 89;
        food.protein = 1.1;
        food.carbs = 22.8;
        food.fat = 0.3;
        food.fiber = 2.6;
        food.micros = {};
        food.isAiGenerated = false;
        food.isFavorite = false;
        food.createdAt = Date.now();
        food.updatedAt = Date.now();
      })
    );

    const read = await readExternalFoodLog(
      file([{ name: 'Banana', grams: 120, foodId: banana.id }])
    );
    expect(read).toMatchObject({
      ok: true,
      unresolvedNames: [],
      ingredients: [{ foodId: banana.id, kcal: 106.8 }],
    });

    await importAndLog([{ name: 'Banana', grams: 120, foodId: banana.id }]);

    const foods = await database.get<Food>('foods').query().fetch();
    const [log] = await storedLogs();

    expect(foods).toHaveLength(1);
    expect(log.foodId).toBe(banana.id);
    expect(log.amount).toBe(120);
    expect((await log.getNutrients()).calories).toBeCloseTo(106.8);
  });

  it('shows in the review exactly the totals the diary reads back after logging, at a scaled portion', async () => {
    const banana = await database.write(() =>
      database.get<Food>('foods').create((food) => {
        food.name = 'Banana, raw';
        food.source = 'foundation';
        food.calories = 89;
        food.protein = 1.1;
        food.carbs = 22.8;
        food.fat = 0.3;
        food.fiber = 2.6;
        food.micros = {};
        food.isAiGenerated = false;
        food.isFavorite = false;
        food.createdAt = Date.now();
        food.updatedAt = Date.now();
      })
    );
    const foods = [rice, chicken, { name: 'Banana', grams: 120, foodId: banana.id }];

    const reviewed = await importAndLog(foods, {}, 1.5);
    const totals = trackedMealTotals(reviewed);

    const stored = await Promise.all((await storedLogs()).map((log) => log.getNutrients()));
    const sum = (pick: (nutrients: (typeof stored)[number]) => number) =>
      stored.reduce((total, nutrients) => total + pick(nutrients), 0);

    expect(sum((n) => n.calories)).toBeCloseTo(totals.calories * 1.5, 1);
    expect(sum((n) => n.protein)).toBeCloseTo(totals.protein * 1.5, 1);
    expect(sum((n) => n.carbs)).toBeCloseTo(totals.carbs * 1.5, 1);
    expect(sum((n) => n.fat)).toBeCloseTo(totals.fat * 1.5, 1);
  });

  it('leaves out a foundation id that is not in the database and brought no numbers', async () => {
    const read = await readExternalFoodLog(
      file([{ name: 'Mystery fruit', grams: 100, foodId: 'not-a-real-id' }, chicken])
    );

    expect(read).toMatchObject({
      ok: true,
      unresolvedNames: ['Mystery fruit'],
      ingredients: [{ name: 'Chicken' }],
    });
  });
});
