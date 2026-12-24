jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => {}),
  removeLogsFromHealthPlatform: jest.fn(async () => {}),
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
import '@/database/services/__tests__/cycleTestSetup';

import type { Model } from '@nozbe/watermelondb';
import Query from '@nozbe/watermelondb/Query';
import { addDays } from 'date-fns';

import { database } from '@/database/database-instance';
import Food from '@/database/models/Food';
import type { MealType } from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { nutritionRules } from '@/utils/rules/nutrition';

const LOOKBACK = nutritionRules.frequentFoods.lookbackDays;
const latestDay = new Date(2026, 10, 20, 12, 0);

async function createFood(name: string): Promise<Food> {
  return database.write(() =>
    database.get<Food>('foods').create((food) => {
      food.name = name;
      food.source = 'app';
      food.calories = 100;
      food.protein = 5;
      food.carbs = 10;
      food.fat = 2;
      food.fiber = 1;
      food.micros = {};
      food.isAiGenerated = false;
      food.isFavorite = false;
      food.createdAt = Date.now();
      food.updatedAt = Date.now();
    })
  );
}

async function eat(
  food: Food,
  times: number,
  {
    mealType = 'lunch',
    daysBeforeLatest = 0,
  }: { mealType?: MealType; daysBeforeLatest?: number } = {}
) {
  const date = addDays(latestDay, -daysBeforeLatest);
  await NutritionService.logFoods(
    Array.from({ length: times }, () => ({ foodId: food.id, date, mealType, amount: 100 }))
  );
}

const names = (results: { food: Food }[]) => results.map(({ food }) => food.name);

beforeEach(async () => {
  await database.write(() => database.unsafeResetDatabase());
});

describe('NutritionService.getMostEatenFoods', () => {
  it('ranks foods by how many times they were logged', async () => {
    const [oats, egg, rice] = [
      await createFood('Oats'),
      await createFood('Egg'),
      await createFood('Rice'),
    ];
    await eat(oats, 2);
    await eat(egg, 5);
    await eat(rice, 3);

    const results = await NutritionService.getMostEatenFoods(10);

    expect(results.map(({ food, count }) => [food.name, count])).toEqual([
      ['Egg', 5],
      ['Rice', 3],
      ['Oats', 2],
    ]);
  });

  it('returns at most the requested number of foods', async () => {
    for (const [index, name] of ['A', 'B', 'C', 'D'].entries()) {
      await eat(await createFood(name), index + 1);
    }

    expect(names(await NutritionService.getMostEatenFoods(2))).toEqual(['D', 'C']);
    expect(await NutritionService.getMostEatenFoods(0)).toEqual([]);
  });

  it('is empty when nothing was ever logged', async () => {
    expect(await NutritionService.getMostEatenFoods(5)).toEqual([]);
  });

  it('ignores logs older than the window that ends on the newest log', async () => {
    const recent = await createFood('Recent');
    const old = await createFood('Old');
    await eat(recent, 1);
    await eat(old, 4, { daysBeforeLatest: LOOKBACK + 5 });

    expect(names(await NutritionService.getMostEatenFoods(5))).toEqual(['Recent']);
  });

  it('keeps a lapsed person suggestions by anchoring the window on their newest log', async () => {
    const staple = await createFood('Staple');
    await eat(staple, 3, { daysBeforeLatest: 2 });
    await eat(staple, 3, { daysBeforeLatest: LOOKBACK - 1 });

    const [result] = await NutritionService.getMostEatenFoods(5);

    expect(result.food.name).toBe('Staple');
    expect(result.count).toBe(6);
  });

  it('does not count deleted logs', async () => {
    const egg = await createFood('Egg');
    const oats = await createFood('Oats');
    const [gone] = await NutritionService.logFoods([
      { foodId: egg.id, date: latestDay, mealType: 'lunch', amount: 100 },
    ]);
    await eat(oats, 1);
    await eat(egg, 1);
    await NutritionService.deleteNutritionLog(gone.id);

    const results = await NutritionService.getMostEatenFoods(5);

    expect(results.map(({ food, count }) => [food.name, count]).sort()).toEqual([
      ['Egg', 1],
      ['Oats', 1],
    ]);
  });

  it('fills the list from live foods when the most logged ones were deleted', async () => {
    const deleted = await Promise.all([createFood('Gone 1'), createFood('Gone 2')]);
    const live = await Promise.all([createFood('Live 1'), createFood('Live 2')]);
    await eat(deleted[0], 9);
    await eat(deleted[1], 8);
    await eat(live[0], 2);
    await eat(live[1], 1);
    await Promise.all(deleted.map((food) => food.markAsDeleted()));

    const results = await NutritionService.getMostEatenFoods(2);

    expect(names(results)).toEqual(['Live 1', 'Live 2']);
  });
});

describe('NutritionService.getMostEatenFoodsByMealType', () => {
  it('counts only the requested meal type', async () => {
    const oats = await createFood('Oats');
    const egg = await createFood('Egg');
    await eat(oats, 2, { mealType: 'breakfast' });
    await eat(egg, 6, { mealType: 'dinner' });
    await eat(egg, 1, { mealType: 'breakfast' });

    const results = await NutritionService.getMostEatenFoodsByMealType('breakfast', 5);

    expect(results.map(({ food, count }) => [food.name, count])).toEqual([
      ['Oats', 2],
      ['Egg', 1],
    ]);
  });

  it('anchors the window on the newest log of that meal type', async () => {
    const porridge = await createFood('Porridge');
    const steak = await createFood('Steak');
    await eat(steak, 1, { mealType: 'dinner' });
    await eat(porridge, 3, { mealType: 'breakfast', daysBeforeLatest: LOOKBACK + 30 });

    expect(names(await NutritionService.getMostEatenFoodsByMealType('breakfast', 5))).toEqual([
      'Porridge',
    ]);
  });

  it('is empty for a meal type that was never logged', async () => {
    await eat(await createFood('Egg'), 2, { mealType: 'lunch' });

    expect(await NutritionService.getMostEatenFoodsByMealType('snack', 5)).toEqual([]);
  });
});

describe('NutritionService.getRecentFoodsPage', () => {
  it('pages through foods newest first without repeating any', async () => {
    for (const name of ['Oats', 'Egg', 'Rice']) {
      await eat(await createFood(name), 1);
    }

    const first = await NutritionService.getRecentFoodsPage(2);
    const second = await NutritionService.getRecentFoodsPage(2, first.foodIds);

    expect(first.hasMore).toBe(true);
    expect(second.hasMore).toBe(false);
    expect([...names(first.items), ...names(second.items)].sort()).toEqual(['Egg', 'Oats', 'Rice']);
  });

  it('finds older foods behind many repeats of one food', async () => {
    await eat(await createFood('Oats'), 1);
    await eat(await createFood('Egg'), 40);

    const results = await NutritionService.getRecentFoodsPage(2);

    expect(names(results.items).sort()).toEqual(['Egg', 'Oats']);
    expect(results.hasMore).toBe(false);
  });

  it('does not read the whole history of a food it already has', async () => {
    await eat(await createFood('Oats'), 1);
    await eat(await createFood('Egg'), 100);
    const fetch = jest.spyOn(Query.prototype, 'fetch');

    await NutritionService.getRecentFoodsPage(2);

    const read = await Promise.all(
      fetch.mock.contexts.map((query, index) =>
        (query as Query<Model>).collection.table === 'nutrition_logs'
          ? fetch.mock.results[index].value
          : []
      )
    );
    fetch.mockRestore();

    expect(read.flat().length).toBeLessThanOrEqual(16);
  });

  it('does not offer a deleted food again on the next page', async () => {
    const [oats, egg] = [await createFood('Oats'), await createFood('Egg')];
    await eat(oats, 1);
    await eat(egg, 1);
    await egg.markAsDeleted();

    const first = await NutritionService.getRecentFoodsPage(2);

    expect(names(first.items)).toEqual(['Oats']);
    expect(first.foodIds.sort()).toEqual([egg.id, oats.id].sort());
  });
});
