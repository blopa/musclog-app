jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => {}),
  removeLogsFromHealthPlatform: jest.fn(async () => {}),
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { dumpDatabase } from '@/database/exportDb.web';
import { restoreDatabase } from '@/database/importDb';
import type Food from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { prepareRestoreFromSoftDelete, prepareSoftDelete } from '@/database/prepareSoftDelete';
import { MealService } from '@/database/services/MealService';

import {
  allocateMealPrepBudgets,
  MealPrepSlotOccupiedError,
  mealPrep,
  prepareMealPrepImport,
} from '../mealPrep';
import { prepareRecord, validateMealPrepDiaryRestore } from '../mealPrepLedger';

const askToContinue = jest.fn(async () => false);

const cookDate = '2026-12-20';
const mealDate = new Date(2026, 11, 20, 12, 40);
const liveLogs = () =>
  database
    .get<NutritionLog>('nutrition_logs')
    .query(Q.where('deleted_at', Q.eq(null)))
    .fetch();

async function recipe(count = 4) {
  const food = await database.write(() =>
    database.get<Food>('foods').create((entry) => {
      entry.name = 'Rice';
      entry.calories = 125;
      entry.protein = 5;
      entry.carbs = 25;
      entry.fat = 1;
      entry.fiber = 2;
      entry.micros = { iron: 2 };
    })
  );
  const meal = await MealService.saveMeal(
    null,
    {
      name: 'Rice bowl',
      description: '',
      nutritionBasis: 'per_recipe',
      recipeServingsCount: count,
    },
    [{ kind: 'food', foodId: food.id, amount: 800 }]
  );
  return { food, meal };
}

async function makeBatch(servings = 4) {
  const { food, meal } = await recipe();
  const batch = await mealPrep.createBatch({
    recipeId: meal.id,
    multiplier: 1,
    servings,
    cookedGrams: 1600,
    cookedOn: cookDate,
  });
  return { food, meal, batch };
}

const logInput = (batchId: string, operationId: string) => ({
  batchId,
  quantity: 300,
  unit: 'grams' as const,
  date: mealDate,
  mealType: 'lunch' as const,
  operationId,
});

describe('meal prep batch and diary integration', () => {
  it('uses the cooked yield and immutable nutrient and ingredient snapshot', async () => {
    const { food, meal, batch } = await makeBatch();
    await MealService.saveMeal(
      meal.id,
      {
        name: 'Changed recipe',
        description: '',
        nutritionBasis: 'per_recipe',
        recipeServingsCount: 1,
      },
      [{ kind: 'food', foodId: food.id, amount: 100 }]
    );
    await database.write(() =>
      food.update((row) => {
        row.calories = 400;
        row.name = 'Changed food';
      })
    );
    const portion = await mealPrep.logPortion(logInput(batch.id, 'portion-300'));
    const [log] = await liveLogs();
    expect(portion).toMatchObject({ servings: 0.75, grams: 300, kind: 'logged' });
    expect(log.amount).toBeCloseTo(300);
    expect(log.loggedMealName).toBe('Rice bowl');
    expect((await log.getDecryptedSnapshot()).loggedFoodName).toBe('Rice');
    expect((await log.getNutrients()).calories).toBeCloseTo(187.5);
    expect((await mealPrep.list()).batches[0].remaining).toBe(3.25);
  });

  it('serializes retries and validates stock across concurrent requests', async () => {
    const { batch } = await makeBatch();
    const [first, repeated] = await Promise.all([
      mealPrep.logPortion(logInput(batch.id, 'same-op-id')),
      mealPrep.logPortion(logInput(batch.id, 'same-op-id')),
    ]);
    expect(first).toEqual(repeated);
    expect(await liveLogs()).toHaveLength(1);
    const results = await Promise.allSettled([
      mealPrep.logPortion({ ...logInput(batch.id, 'portion-a'), quantity: 1100 }),
      mealPrep.logPortion({ ...logInput(batch.id, 'portion-b'), quantity: 1100 }),
    ]);
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected']);
    expect((await mealPrep.list()).batches[0].remaining).toBe(0.5);
  });

  it('atomically rolls back a failed portion write and permits retry', async () => {
    const { batch } = await makeBatch();
    const primary = jest
      .spyOn(database, 'batch')
      .mockRejectedValueOnce(new Error('simulated batch failure'));
    await expect(mealPrep.logPortion(logInput(batch.id, 'retry-op'))).rejects.toThrow(
      'simulated batch failure'
    );
    primary.mockRestore();
    expect(await liveLogs()).toHaveLength(0);
    expect((await mealPrep.list()).batches[0].remaining).toBe(4);
    await expect(mealPrep.logPortion(logInput(batch.id, 'retry-op'))).resolves.toMatchObject({
      servings: 0.75,
    });
  });

  it('scales and detaches group portions without rewriting the recipe or duplicating intake', async () => {
    const { batch } = await makeBatch();
    const event = await mealPrep.logPortion(logInput(batch.id, 'edit-portion'));
    await mealPrep.scaleLoggedPortion(event.id, 2, 0.75);
    await expect(mealPrep.scaleLoggedPortion(event.id, 2, 0.75)).rejects.toThrow('changed');
    expect((await liveLogs())[0].amount).toBeCloseTo(600);
    expect((await mealPrep.list()).batches[0].remaining).toBe(2.5);
    await mealPrep.detachLoggedPortion(event.id);
    expect(await liveLogs()).toHaveLength(1);
    expect((await liveLogs())[0].groupId).not.toBe(event.groupId);
    expect((await mealPrep.list()).batches[0].remaining).toBe(4);
  });

  it('returns stock after complete diary deletion and verifies room for diary restore', async () => {
    const { batch } = await makeBatch();
    await mealPrep.logPortion(logInput(batch.id, 'delete-portion'));
    const [logged] = await liveLogs();
    await database.write(() => database.batch(prepareSoftDelete(logged, Date.now())));
    expect((await mealPrep.list()).batches[0].remaining).toBe(4);
    await database.write(async () => {
      await validateMealPrepDiaryRestore([logged]);
      await database.batch(prepareRestoreFromSoftDelete(logged, Date.now()));
    });
    expect((await mealPrep.list()).batches[0].remaining).toBe(3.25);
    await database.write(() => database.batch(prepareSoftDelete(logged, Date.now())));
    await mealPrep.discardPortion({ batchId: batch.id, unit: 'servings', quantity: 4 });
    await expect(database.write(() => validateMealPrepDiaryRestore([logged]))).rejects.toThrow(
      'stock'
    );
  });

  it('discards or closes inventory without adding diary entries, supports undo', async () => {
    const { batch } = await makeBatch();
    const discarded = await mealPrep.discardPortion({
      batchId: batch.id,
      unit: 'servings',
      quantity: 1,
      operationId: 'discarded-1',
    });
    await expect(mealPrep.updateBatch(batch.id, { servings: 3 })).rejects.toThrow('fixed');
    expect(await liveLogs()).toHaveLength(0);
    const closed = await mealPrep.closeBatch(batch.id, 'closed-1');
    expect((await mealPrep.list()).batches[0]).toMatchObject({ closed: true, remaining: 0 });
    await mealPrep.undoPortion(closed.id);
    await mealPrep.undoPortion(discarded.id);
    expect((await mealPrep.list()).batches[0]).toMatchObject({ closed: false, remaining: 4 });
    expect(await liveLogs()).toHaveLength(0);
  });

  it('round-trips planned and consumed entries and their batch through a database backup', async () => {
    const { batch } = await makeBatch();
    await mealPrep.logPortion(logInput(batch.id, 'backup-log'));
    await mealPrep.saveReservation({
      batchId: batch.id,
      date: '2026-12-23',
      mealType: 'lunch',
      servings: 1,
    });
    const raw = await database.get('meal_prep_records').query().unsafeFetchRaw();
    expect(JSON.stringify(raw)).not.toContain('Rice bowl');
    const data = await dumpDatabase();
    await restoreDatabase(data, { askToContinue });
    expect((await mealPrep.list()).batches[0]).toMatchObject({ remaining: 3.25, unassigned: 2.25 });
    expect(await liveLogs()).toHaveLength(1);
  });
});

describe('meal prep cook plans, grocery lists and optional scheduling', () => {
  it('combines exact ingredient identity and updates checked items when cooks change', async () => {
    const { meal } = await recipe();
    const first = await mealPrep.saveCookPlan({
      recipeId: meal.id,
      date: cookDate,
      multiplier: 1,
      expectedServings: 4,
    });
    await mealPrep.saveCookPlan({
      recipeId: meal.id,
      date: '2026-12-22',
      multiplier: 2,
      expectedServings: 8,
    });
    const [item] = await mealPrep.shoppingList();
    expect(item).toMatchObject({ name: 'Rice', quantity: 2400, checked: false, unit: 'g' });
    await mealPrep.saveShoppingItem({ ...item, checked: true });
    expect((await mealPrep.shoppingList())[0].checked).toBe(true);
    await mealPrep.cancelCookPlan(first.id);
    expect((await mealPrep.shoppingList())[0]).toMatchObject({
      quantity: 1600,
      checked: false,
      changed: true,
    });
    expect(await liveLogs()).toHaveLength(0);
  });

  it('isolates checkmarks and edited quantities for partially selected cooks', async () => {
    const { meal } = await recipe();
    const [first, second] = await Promise.all([
      mealPrep.saveCookPlan({
        recipeId: meal.id,
        date: cookDate,
        multiplier: 1,
        expectedServings: 4,
      }),
      mealPrep.saveCookPlan({
        recipeId: meal.id,
        date: '2026-12-22',
        multiplier: 2,
        expectedServings: 8,
      }),
    ]);
    const [filtered] = await mealPrep.shoppingList([first.id]);
    expect(filtered).toMatchObject({ quantity: 800, checked: false, cookScope: [first.id] });

    await mealPrep.saveShoppingItem({ ...filtered, checked: true });
    expect((await mealPrep.shoppingList([first.id]))[0]).toMatchObject({
      quantity: 800,
      checked: true,
    });
    expect((await mealPrep.shoppingList([second.id]))[0]).toMatchObject({
      quantity: 1600,
      checked: false,
    });
    expect((await mealPrep.shoppingList())[0]).toMatchObject({ quantity: 2400, checked: false });

    await mealPrep.saveShoppingItem({ ...filtered, quantity: 750, checked: true });
    expect((await mealPrep.shoppingList([first.id]))[0]).toMatchObject({
      quantity: 750,
      checked: true,
    });
    expect((await mealPrep.shoppingList([second.id, first.id]))[0]).toMatchObject({
      quantity: 2400,
      checked: false,
    });
  });

  it('keeps shopping based on ingredients rather than the number of portions, and cooks once', async () => {
    const { meal } = await recipe();
    const plan = await mealPrep.saveCookPlan({
      recipeId: meal.id,
      date: cookDate,
      multiplier: 1,
      expectedServings: 3,
    });
    expect((await mealPrep.shoppingList())[0].quantity).toBe(800);
    const batch = await mealPrep.cookPlan(plan.id, { servings: 6, cookedOn: cookDate });
    const duplicate = await mealPrep.cookPlan(plan.id, { servings: 6, cookedOn: cookDate });
    expect(duplicate.id).toBe(batch.id);
    expect(batch.ingredients[0].grams).toBe(800);
    expect(await mealPrep.shoppingList()).toEqual([]);
    expect(await liveLogs()).toHaveLength(0);
  });

  it('normalizes shopping unit aliases, rejects free-text units, and preserves legacy units on toggle', async () => {
    await mealPrep.saveShoppingItem({
      name: 'Chicken breast',
      quantity: 2,
      unit: 'lbs',
    });
    await expect(
      mealPrep.saveShoppingItem({
        name: 'Spinach',
        quantity: 2,
        unit: 'handfuls',
      })
    ).rejects.toThrow('Enter the ingredient and its unit');

    const [saved] = await mealPrep.shoppingList();
    expect(saved).toMatchObject({ name: 'Chicken breast', quantity: 2, unit: 'lb' });

    await database.write(async () => {
      const legacy = await prepareRecord('shopping', {
        id: 'legacy-item',
        name: 'Spinach',
        quantity: 2,
        unit: 'handfuls',
        sources: [],
        checked: false,
        manual: true,
      });
      await database.batch(legacy);
    });
    const legacyItem = (await mealPrep.shoppingList()).find((entry) => entry.id === 'legacy-item');
    expect(legacyItem).toBeDefined();
    await mealPrep.saveShoppingItem({ ...legacyItem!, checked: true });
    expect(
      (await mealPrep.shoppingList()).find((entry) => entry.id === 'legacy-item')
    ).toMatchObject({
      checked: true,
      unit: 'handfuls',
    });
  });

  it('cannot overreserve a batch and frees unused reserved portions at log time', async () => {
    const { batch } = await makeBatch();
    await expect(
      mealPrep.saveReservations([
        { batchId: batch.id, date: cookDate, mealType: 'lunch', servings: 3 },
        { batchId: batch.id, date: '2026-12-22', mealType: 'lunch', servings: 2 },
      ])
    ).rejects.toThrow('stock');
    expect((await mealPrep.list()).reservations).toHaveLength(0);
    const [first] = await mealPrep.saveReservations([
      { batchId: batch.id, date: cookDate, mealType: 'lunch', servings: 1 },
      { batchId: batch.id, date: '2026-12-22', mealType: 'lunch', servings: 1 },
    ]);
    expect((await mealPrep.list()).batches[0]).toMatchObject({ remaining: 4, unassigned: 2 });
    expect(await liveLogs()).toHaveLength(0);
    await mealPrep.logReservation({
      reservationId: first.id,
      date: mealDate,
      servings: 0.5,
      operationId: 'reserved-meal',
    });
    const state = await mealPrep.list();
    expect(state.batches[0]).toMatchObject({ remaining: 3.5, unassigned: 2.5 });
    expect(state.reservations.find((r) => r.id === first.id)?.status).toBe('logged');
    expect(await liveLogs()).toHaveLength(1);
  });

  it('supports atomic prepared import rows and recipe-only logging without creating stock', async () => {
    const { meal } = await recipe();
    await database.write(async () =>
      database.batch(
        ...(await prepareMealPrepImport([
          { recipeId: meal.id, name: meal.name, date: cookDate, mealType: 'lunch', servings: 2 },
        ]))
      )
    );
    const [planned] = (await mealPrep.list()).reservations;
    expect(await liveLogs()).toHaveLength(0);
    await mealPrep.logReservation({
      reservationId: planned.id,
      date: mealDate,
      operationId: 'recipe-only',
    });
    expect((await mealPrep.list()).batches).toHaveLength(0);
    const [log] = await liveLogs();
    expect(log.amount).toBeCloseTo(400);
  });

  it('saves only one suggestion when an open slot is filled concurrently', async () => {
    const { batch } = await makeBatch();
    const input = {
      batchId: batch.id,
      date: cookDate,
      mealType: 'lunch' as const,
      servings: 1,
    };
    const [first, second] = await Promise.allSettled([
      mealPrep.saveSuggestedReservation(input),
      mealPrep.saveSuggestedReservation(input),
    ]);
    if (first.status !== 'fulfilled' || second.status !== 'rejected') {
      throw new Error('Exactly one suggestion should fill the open slot');
    }
    expect(second.reason).toBeInstanceOf(MealPrepSlotOccupiedError);
    const initial = await mealPrep.list();
    expect(initial.batches[0]).toMatchObject({ remaining: 4, unassigned: 3 });
    expect(initial.reservations.map(({ id }) => id)).toEqual([first.value.id]);
    expect(await liveLogs()).toHaveLength(0);

    await mealPrep.skipReservation(first.value.id);
    const next = await mealPrep.saveSuggestedReservation(input);
    expect(next.id).not.toBe(first.value.id);
    expect(
      (await mealPrep.list()).reservations.filter(({ status }) => status === 'planned')
    ).toHaveLength(1);
  });

  it('rejects reviewed draft preparation when the selected slot is no longer open', async () => {
    const { meal } = await recipe();
    const input = { recipeId: meal.id, date: cookDate, mealType: 'lunch' as const, servings: 1 };
    const existing = await mealPrep.saveReservation(input);
    await expect(
      database.write(async () => {
        const prepared = await prepareMealPrepImport([{ ...input, name: meal.name }], {
          requireOpenSlot: true,
        });
        await database.batch(...prepared);
      })
    ).rejects.toBeInstanceOf(MealPrepSlotOccupiedError);
    expect((await mealPrep.list()).reservations.map(({ id }) => id)).toEqual([existing.id]);
    expect(await liveLogs()).toHaveLength(0);
  });

  it('pauses and resumes planning without losing existing meals or diary entries', async () => {
    const { batch } = await makeBatch();
    await mealPrep.saveReservation({
      batchId: batch.id,
      date: cookDate,
      mealType: 'lunch',
      servings: 1,
    });
    await mealPrep.setPlanningEnabled(false);
    expect((await mealPrep.list()).planningEnabled).toBe(false);
    await expect(
      mealPrep.saveReservation({
        batchId: batch.id,
        date: cookDate,
        mealType: 'dinner',
        servings: 1,
      })
    ).rejects.toThrow('Resume');
    await mealPrep.logPortion(logInput(batch.id, 'ordinary-batch-log'));
    expect(await liveLogs()).toHaveLength(1);
    expect((await mealPrep.list()).reservations).toHaveLength(1);
    await mealPrep.setPlanningEnabled(true);
    expect((await mealPrep.list()).planningEnabled).toBe(true);
    expect((await mealPrep.list()).batches[0].remaining).toBe(3.25);
  });

  it('allocates rounded daily targets exactly and permits a flexible remainder', () => {
    const targets = { calories: 2001, protein: 121.1, carbs: 200.3, fat: 66.9, fiber: 29 };
    const plan = allocateMealPrepBudgets(
      { date: cookDate, shares: { breakfast: 25, lunch: 30, dinner: 35 } },
      targets
    );
    expect(plan.unallocated?.calories).toBe(200);
    for (const key of Object.keys(targets) as (keyof typeof targets)[]) {
      const used = Object.values(plan.allocations).reduce((sum, item) => sum + item[key], 0);
      expect(used + (plan.unallocated?.[key] ?? 0)).toBeCloseTo(targets[key]);
    }
    expect(() =>
      allocateMealPrepBudgets({ date: cookDate, shares: { breakfast: 100, snack: 1 } }, targets)
    ).toThrow('100%');
    expect(() => allocateMealPrepBudgets({ date: '2026-02-31', shares: {} }, targets)).toThrow(
      'valid date'
    );
  });
});
