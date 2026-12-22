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
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { FOOD_LOG_MAJOR, FOOD_LOG_SCHEMA_ID } from '@/utils/aiFoodLog/contract';
import { sumIngredients } from '@/utils/aiFoodLog/logPlan';
import { foodLogFromDraft, mismatchedMacroCalories } from '@/utils/ingredientDraft';

import { logExternalFoods, readExternalFoodLog } from '../externalFoodLog';
import {
  materializeExternalFoodReplacements,
  previewExternalFoodReplacement,
} from '../externalFoodLogReplacement';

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
  grouping: { group: boolean; mealName: string },
  extra: Record<string, unknown> = {}
) {
  const read = await readExternalFoodLog(file(foods, extra));
  if (!read.ok) {
    throw new Error(`file was refused: ${read.error}`);
  }

  await logExternalFoods({
    ingredients: read.ingredients,
    date: day,
    time: lunchtime,
    mealType: 'lunch',
    grouping,
  });
}

describe('logging an assistant-written file', () => {
  it("stores the assistant's net carbs as the canonical total carbs", async () => {
    await importAndLog([rice], { group: false, mealName: '' });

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
    await importAndLog([rice], { group: false, mealName: '' });

    const [log] = await storedLogs();
    const logged = new Date(log.date);

    expect(logged.getFullYear()).toBe(2026);
    expect(logged.getMonth()).toBe(10);
    expect(logged.getDate()).toBe(7);
    expect(logged.getHours()).toBe(12);
    expect(logged.getMinutes()).toBe(45);
  });

  it('logs several foods as one meal when the person groups them', async () => {
    await importAndLog([chicken, rice], { group: true, mealName: 'Chicken and rice' });

    const logs = await storedLogs();

    expect(logs).toHaveLength(2);
    expect(logs[0].groupId).toBeTruthy();
    expect(logs[0].groupId).toBe(logs[1].groupId);
    expect(logs.map((log) => log.loggedMealName)).toEqual(['Chicken and rice', 'Chicken and rice']);
  });

  it('logs separate entries, sharing nothing, when the person does not', async () => {
    await importAndLog([chicken, rice], { group: false, mealName: 'Chicken and rice' });

    const logs = await storedLogs();

    expect(logs).toHaveLength(2);
    expect(logs.every((log) => !log.groupId && !log.loggedMealName)).toBe(true);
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

    await importAndLog([{ name: 'Banana', grams: 120, foodId: banana.id }], {
      group: false,
      mealName: '',
    });

    const foods = await database.get<Food>('foods').query().fetch();
    const [log] = await storedLogs();

    expect(foods).toHaveLength(1);
    expect(log.foodId).toBe(banana.id);
    expect(log.amount).toBe(120);
    expect((await log.getNutrients()).calories).toBeCloseTo(106.8);
  });

  it('shows in the review exactly the totals the diary reads back after logging', async () => {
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

    const read = await readExternalFoodLog(file(foods));
    if (!read.ok) {
      throw new Error(`file was refused: ${read.error}`);
    }

    const reviewed = sumIngredients(read.ingredients);
    await logExternalFoods({
      ingredients: read.ingredients,
      date: day,
      time: lunchtime,
      mealType: 'lunch',
      grouping: { group: false, mealName: '' },
    });

    const stored = await Promise.all((await storedLogs()).map((log) => log.getNutrients()));
    const sum = (pick: (nutrients: (typeof stored)[number]) => number) =>
      stored.reduce((total, nutrients) => total + pick(nutrients), 0);

    expect(sum((n) => n.calories)).toBeCloseTo(reviewed.kcal, 1);
    expect(sum((n) => n.protein)).toBeCloseTo(reviewed.protein, 1);
    expect(sum((n) => n.carbs)).toBeCloseTo(reviewed.carbs, 1);
    expect(sum((n) => n.fat)).toBeCloseTo(reviewed.fat, 1);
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

describe('review ingredient replacement', () => {
  it('logs only the edited list with the selected stored food and without a removed ingredient', async () => {
    const stored = await database.write(() =>
      database.get<Food>('foods').create((food) => {
        food.name = 'Replacement oats';
        food.calories = 180;
        food.protein = 5;
        food.carbs = 30;
        food.fat = 3;
        food.fiber = 6;
        food.micros = {};
        food.isAiGenerated = false;
        food.isFavorite = false;
        food.createdAt = Date.now();
        food.updatedAt = Date.now();
      })
    );
    const read = await readExternalFoodLog(
      file([
        rice,
        chicken,
        { name: 'Lettuce', grams: 15, calories: 2, protein: 0.2, carbs: 0.3, fat: 0 },
      ])
    );
    if (!read.ok) {
      throw new Error('test payload failed');
    }
    const replacement = await previewExternalFoodReplacement(read.ingredients[0], {
      id: stored.id,
      name: stored.name,
      description: '',
      source: 'local',
      _raw: stored,
    });
    expect(replacement).toMatchObject({
      ok: true,
      ingredient: {
        name: 'Replacement oats',
        foodId: stored.id,
        grams: 200,
        kcal: 360,
        carbs: 60,
        fiber: 12,
      },
    });
    expect(await storedLogs()).toHaveLength(0);
    expect(await database.get<Food>('foods').query().fetch()).toHaveLength(1);
    if (!replacement.ok) {
      throw new Error('test replacement failed');
    }
    const ingredients = await materializeExternalFoodReplacements(
      [replacement.ingredient, read.ingredients[1]],
      new Map()
    );
    const reviewed = sumIngredients(ingredients);
    await logExternalFoods({
      ingredients,
      date: day,
      time: lunchtime,
      mealType: 'lunch',
      grouping: { group: true, mealName: 'Test meal' },
    });
    const logs = await storedLogs();
    expect(logs).toHaveLength(2);
    expect(logs.some((log) => log.amount === 15)).toBe(false);
    expect(logs.find((log) => log.foodId === stored.id)?.amount).toBe(200);
    const nutrientRows = await Promise.all(logs.map((log) => log.getNutrients()));
    expect(nutrientRows.reduce((n, row) => n + row.carbs, 0)).toBeCloseTo(reviewed.carbs);
  });

  it('keeps an unsaved provider pick in review, then saves it with source and correct carbs on Log', async () => {
    const read = await readExternalFoodLog(file([rice]));
    if (!read.ok) {
      throw new Error('test payload failed');
    }
    const pick: UnifiedFoodResult = {
      id: '3017620425035',
      name: 'Sweet corn',
      description: '',
      source: 'openfood',
      calories: 88,
      protein: 2,
      carbs: 20,
      fat: 1,
      fiber: 2,
      _raw: {
        code: '3017620425035',
        product_name: 'Sweet corn',
        nutriments: {
          'energy-kcal_100g': 88,
          proteins_100g: 2,
          carbohydrates_100g: 20,
          fat_100g: 1,
          fiber_100g: 2,
        },
      },
    };
    const replacement = await previewExternalFoodReplacement(read.ingredients[0], pick);
    expect(replacement).toMatchObject({
      ok: true,
      ingredient: { name: 'Sweet corn', grams: 200, kcal: 176 },
      pendingPick: pick,
    });
    expect(await storedLogs()).toHaveLength(0);
    expect(await database.get<Food>('foods').query().fetch()).toHaveLength(0);
    if (!replacement.ok || !replacement.pendingPick) {
      throw new Error('test replacement failed');
    }
    const resized = foodLogFromDraft({
      name: replacement.ingredient.name,
      grams: 135,
      nutritionPer100g: replacement.nutritionPer100g,
      origin: {},
      sourceLabel: 'Open Food Facts',
    });
    const pending = new Map([[resized, replacement.pendingPick]]);
    expect(await materializeExternalFoodReplacements([], pending)).toEqual([]);
    expect(await database.get<Food>('foods').query().fetch()).toHaveLength(0);
    const reviewed = sumIngredients([resized]);
    const ingredients = await materializeExternalFoodReplacements([resized], pending);
    expect(ingredients[0].foodId).toBeTruthy();
    await logExternalFoods({
      ingredients,
      date: day,
      time: lunchtime,
      mealType: 'lunch',
      grouping: { group: false, mealName: '' },
    });
    const [food] = await database.get<Food>('foods').query().fetch();
    const [log] = await storedLogs();
    expect(food.source).toBe('openfood');
    expect(food.barcode).toBe(pick.id);
    expect(log.foodId).toBe(food.id);
    expect(log.amount).toBe(135);
    expect((await log.getNutrients()).carbs).toBeCloseTo(reviewed.carbs);
    expect((await log.getNutrients()).calories).toBeCloseTo(reviewed.kcal);
  });
});

it('logs a corrected draft, not the original JSON or a linked catalogue food', async () => {
  const local = await database.write(() =>
    database.get<Food>('foods').create((food) => {
      food.name = 'Base oats';
      food.calories = 180;
      food.protein = 5;
      food.carbs = 30;
      food.fat = 3;
      food.fiber = 6;
      food.micros = {};
      food.isAiGenerated = false;
      food.isFavorite = false;
      food.createdAt = Date.now();
      food.updatedAt = Date.now();
    })
  );
  const read = await readExternalFoodLog(file([rice, chicken]));
  if (!read.ok) throw new Error('test payload failed');
  const pick = await previewExternalFoodReplacement(read.ingredients[0], {
    id: local.id,
    name: local.name,
    source: 'local',
    description: '',
    _raw: local,
  });
  if (!pick.ok) throw new Error('test pick failed');
  const corrected = { ...pick.nutritionPer100g, protein: 15, calories: 10 };
  const inferred = mismatchedMacroCalories(corrected);
  if (!inferred) throw new Error('expected a mismatch');
  const edited = foodLogFromDraft({
    name: 'Corrected oats',
    grams: 125,
    nutritionPer100g: { ...corrected, calories: inferred },
    microsPer100g: { sugar: 2.5, sodium: 0.1 },
    origin: null,
    sourceLabel: 'Estimate',
  });
  expect(await storedLogs()).toHaveLength(0);
  expect(await database.get<Food>('foods').query().fetch()).toHaveLength(1);
  // Only the edited row remains; the second original JSON row was removed.
  await logExternalFoods({
    ingredients: [edited],
    date: day,
    time: lunchtime,
    mealType: 'lunch',
    grouping: { group: false, mealName: '' },
  });
  const [log] = await storedLogs();
  expect(await storedLogs()).toHaveLength(1);
  expect(log.foodId).not.toBe(local.id);
  expect(log.amount).toBe(125);
  expect(await log.getDecryptedSnapshot()).toMatchObject({
    loggedFoodName: 'Corrected oats',
    loggedCalories: inferred,
    loggedProtein: 15,
    loggedCarbs: 30,
    loggedFiber: 6,
    loggedMicros: { sugar: 2.5, sodium: 0.1 },
  });
  const saved = await database.get<Food>('foods').find(log.foodId);
  expect(saved.micros).toMatchObject({ sugar: 2.5, sodium: 0.1 });
  expect(local.micros?.sugar).toBeUndefined();
  expect(local.protein).toBe(5);
});
