jest.mock('@/services/nutrientFollowUp', () => ({ estimateNutrientsLater: jest.fn() }));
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
import { mealNameFromFoods } from '@/utils/mealNameFromFoods';
import { withMealGrams } from '@/utils/mealReviewDishes';
import { trackedMealTotals } from '@/utils/trackedMealTotals';

import { logTrackedMeal, logTrackedMeals } from '../trackedMealLogging';
import { readExternalFoodLog } from '../externalFoodLog';

const file = (foods: unknown[], extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    schema: FOOD_LOG_SCHEMA_ID,
    version: FOOD_LOG_MAJOR,
    meals: [{ foods, ...extra }],
  });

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
  const read = await readExternalFoodLog(file(foods, extra), 'lunch');
  if (!read.ok) {
    throw new Error(`file was refused: ${read.error}`);
  }

  const plain = read.meals[0].ingredients;
  const grams = plain.reduce((sum, item) => sum + item.grams, 0);
  const ingredients = withMealGrams(plain, grams * portionScale);
  await logTrackedMeal({
    ingredients,
    changedRows: undefined,
    date: day,
    mealType: 'lunch',
    mealName: mealNameFromFoods(ingredients, read.meals[0].mealName),
    consumedTime: lunchtime,
  });

  return plain;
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
      file([{ name: 'Banana', grams: 120, foodId: banana.id }]),
      'lunch'
    );
    expect(read).toMatchObject({
      ok: true,
      unresolvedNames: [],
      meals: [{ ingredients: [{ foodId: banana.id, kcal: 106.8 }] }],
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
      file([{ name: 'Mystery fruit', grams: 100, foodId: 'not-a-real-id' }, chicken]),
      'lunch'
    );

    expect(read).toMatchObject({
      ok: true,
      unresolvedNames: ['Mystery fruit'],
      meals: [{ ingredients: [{ name: 'Chicken' }] }],
    });
  });
});

describe('logging a day of an assistant-written file', () => {
  const dayFile = JSON.stringify({
    schema: FOOD_LOG_SCHEMA_ID,
    version: FOOD_LOG_MAJOR,
    meals: [
      { mealType: 'breakfast', time: '08:15', foods: [rice, chicken] },
      { mealType: 'dinner', mealName: 'Supper', foods: [chicken, rice] },
      { mealType: 'snack', foods: [rice] },
    ],
  });
  const times = [
    [8, 15],
    [19, 30],
    [16, 0],
  ];

  async function readDay() {
    const read = await readExternalFoodLog(dayFile, 'lunch');
    if (!read.ok) {
      throw new Error(`file was refused: ${read.error}`);
    }

    return read.meals.map(({ ingredients, mealType, mealName }, index) => ({
      ingredients,
      changedRows: undefined,
      mealType,
      mealName: mealNameFromFoods(ingredients, mealName),
      consumedTime: new Date(2026, 10, 7, times[index][0], times[index][1]),
    }));
  }

  it('gives each meal its own meal type, time and group, with the totals the review showed', async () => {
    const meals = await readDay();

    await logTrackedMeals(day, meals);

    const logs = await storedLogs();
    expect(logs).toHaveLength(5);

    const groups = [];
    for (const [index, meal] of meals.entries()) {
      const own = logs.filter((log) => log.type === meal.mealType);
      expect(own).toHaveLength(meal.ingredients.length);
      for (const log of own) {
        const logged = new Date(log.date);
        expect([logged.getDate(), logged.getHours(), logged.getMinutes()]).toEqual([
          7,
          ...times[index],
        ]);
      }

      const stored = await Promise.all(own.map((log) => log.getNutrients()));
      const totals = trackedMealTotals(meal.ingredients);
      const sum = (key: 'calories' | 'protein' | 'carbs' | 'fat') =>
        stored.reduce((total, nutrients) => total + nutrients[key], 0);

      expect(sum('calories')).toBeCloseTo(totals.calories, 1);
      expect(sum('protein')).toBeCloseTo(totals.protein, 1);
      expect(sum('carbs')).toBeCloseTo(totals.carbs, 1);
      expect(sum('fat')).toBeCloseTo(totals.fat, 1);
      groups.push(own[0].groupId);
      expect(new Set(own.map((log) => log.groupId)).size).toBe(1);
    }

    expect(groups[0]).toBeTruthy();
    expect(groups[1]).toBeTruthy();
    expect(groups[0]).not.toBe(groups[1]);
    expect(groups[2]).toBeFalsy();
  });

  it('writes nothing when one meal cannot be logged', async () => {
    const [first, second] = await readDay();
    const broken = {
      ...second,
      ingredients: second.ingredients.map((item) => ({ ...item, mealId: 'missing-meal' })),
    };

    await expect(logTrackedMeals(day, [first, broken])).rejects.toThrow('cannot be logged');

    expect(await storedLogs()).toHaveLength(0);
    expect(await database.get<Food>('foods').query().fetch()).toHaveLength(0);
  });
});

describe('logging nutrients from an assistant-written file', () => {
  const micronutrients = { sodiumMg: 300, vitaminB12Mcg: 0.4, saturatedFatG: 1, sugarG: 4 };
  const foodRow = async (name: string) =>
    (await database.get<Food>('foods').query().fetch()).find((food) => food.name === name);

  it('stores the per-100 g micros on the new food and on the log snapshot', async () => {
    await importAndLog([{ ...chicken, ...micronutrients }]);

    const food = await foodRow(chicken.name);
    const [log] = await storedLogs();
    const snapshot = await log.getDecryptedSnapshot();

    expect(food?.micros.sodium).toBeCloseTo(0.2, 10);
    expect(food?.micros.vitaminB12).toBeCloseTo(4e-7 / 1.5, 14);
    expect(food?.micros.saturatedFat).toBeCloseTo(1 / 1.5, 10);
    expect(snapshot.loggedMicros?.sodium).toBeCloseTo(0.2, 10);
    expect(snapshot.loggedMicros?.vitaminB12).toBeCloseTo(4e-7 / 1.5, 14);
  });

  it('scales the stored micros with the portion, so the diary reads the eaten amount', async () => {
    await importAndLog([{ ...chicken, ...micronutrients }], {}, 1.5);

    const [log] = await storedLogs();
    const { micros } = await log.getNutrientsAndMicros();

    expect(log.amount).toBeCloseTo(225, 6);
    expect(micros.sodium).toBeCloseTo(0.45, 10);
    expect(micros.vitaminB12).toBeCloseTo(6e-7, 14);
  });

  it('ignores the file nutrients for a food matched to a foundation food by its id', async () => {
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

    await importAndLog([{ name: 'Banana', grams: 120, foodId: banana.id, sodiumMg: 300 }]);

    const [log] = await storedLogs();
    const snapshot = await log.getDecryptedSnapshot();
    const { micros } = await log.getNutrientsAndMicros();

    expect(log.foodId).toBe(banana.id);
    expect(snapshot.loggedMicros?.sodium).toBeUndefined();
    expect(micros.sodium).toBeUndefined();
    expect(banana.micros).toEqual({});
    expect(await database.get<Food>('foods').query().fetch()).toHaveLength(1);
  });

  it('stores the same micros when the day is logged through logTrackedMeals', async () => {
    const read = await readExternalFoodLog(file([{ ...chicken, ...micronutrients }]), 'lunch');
    if (!read.ok) {
      throw new Error(`file was refused: ${read.error}`);
    }

    await logTrackedMeals(
      day,
      read.meals.map(({ ingredients, mealType, mealName }) => ({
        ingredients,
        changedRows: undefined,
        mealType,
        mealName: mealNameFromFoods(ingredients, mealName),
        consumedTime: lunchtime,
      }))
    );

    const food = await foodRow(chicken.name);
    const [log] = await storedLogs();
    const snapshot = await log.getDecryptedSnapshot();

    expect(food?.micros.sodium).toBeCloseTo(0.2, 10);
    expect(snapshot.loggedMicros?.sodium).toBeCloseTo(0.2, 10);
    expect((await log.getNutrientsAndMicros()).micros.sodium).toBeCloseTo(0.3, 10);
  });
});
