jest.mock('@/services/nutrientFollowUp', () => ({ estimateNutrientsLater: jest.fn() }));
jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => {}),
  removeLogsFromHealthPlatform: jest.fn(async () => {}),
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import Food from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { MealService } from '@/database/services/MealService';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { trackedMealTotals } from '@/utils/trackedMealTotals';

import { logTrackedMeal } from '../trackedMealLogging';

const day = new Date(2026, 10, 14);
const dinnerTime = new Date(2026, 10, 14, 19, 10);

const makeFood = (
  name: string,
  per100g: Record<'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber', number>
) =>
  database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = name;
      record.calories = per100g.kcal;
      record.protein = per100g.protein;
      record.carbs = per100g.carbs;
      record.fat = per100g.fat;
      record.fiber = per100g.fiber;
    })
  );

const diaryLogs = () =>
  database
    .get<NutritionLog>('nutrition_logs')
    .query(Q.where('deleted_at', Q.eq(null)))
    .fetch();

async function diaryTotals() {
  const logs = await diaryLogs();
  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const log of logs) {
    const snapshot = await log.getDecryptedSnapshot();
    const share = log.amount / 100;
    totals.calories += (snapshot.loggedCalories ?? 0) * share;
    totals.protein += (snapshot.loggedProtein ?? 0) * share;
    totals.carbs += (snapshot.loggedCarbs ?? 0) * share;
    totals.fat += (snapshot.loggedFat ?? 0) * share;
    totals.fiber += (snapshot.loggedFiber ?? 0) * share;
  }

  return totals;
}

describe('logging reviewed dishes into the diary', () => {
  it('writes a saved meal as its own lines and an estimated dish as one group, matching the review totals', async () => {
    const oats = await makeFood('Oats', { kcal: 400, protein: 10, carbs: 60, fat: 8, fiber: 10 });
    const eggs = await makeFood('Eggs', { kcal: 150, protein: 12, carbs: 1, fat: 10, fiber: 0 });
    const meal = await MealService.createMealFromFoods('Pasta bowl', [
      { foodId: oats.id, amount: 100 },
      { foodId: eggs.id, amount: 50 },
    ]);

    const reviewed: TrackMealIngredient[] = [
      {
        name: 'Pasta bowl',
        grams: 300,
        kcal: 950,
        protein: 32,
        carbs: 121,
        fat: 26,
        fiber: 20,
        mealId: meal.id,
        item: { index: 0, name: 'Pasta bowl', said: false },
      },
      {
        name: 'Sauce',
        grams: 50,
        kcal: 100,
        protein: 2,
        carbs: 10,
        fat: 5,
        fiber: 2,
        item: { index: 1, name: 'Stew', said: false },
      },
      {
        name: 'Garnish',
        grams: 20,
        kcal: 30,
        protein: 1,
        carbs: 4,
        fat: 1,
        fiber: 1,
        item: { index: 1, name: 'Stew', said: false },
      },
    ];

    await logTrackedMeal({
      ingredients: reviewed,
      changedRows: undefined,
      date: day,
      mealType: 'dinner',
      consumedTime: dinnerTime,
    });

    const logs = await diaryLogs();
    expect(logs).toHaveLength(4);

    const mealLines = logs.filter((log) => log.groupId === meal.id);
    expect(mealLines.map((log) => log.amount).sort((a, b) => a - b)).toEqual([100, 200]);
    expect(mealLines.every((log) => log.loggedMealName === 'Pasta bowl')).toBe(true);

    const stewLogs = logs.filter((log) => log.groupId !== meal.id);
    expect(stewLogs).toHaveLength(2);
    expect(new Set(stewLogs.map((log) => log.groupId)).size).toBe(1);
    expect(stewLogs.every((log) => log.loggedMealName === 'Stew')).toBe(true);

    const totals = await diaryTotals();
    const review = trackedMealTotals(reviewed);
    expect(totals.calories).toBeCloseTo(review.calories, 1);
    expect(totals.protein).toBeCloseTo(review.protein, 1);
    expect(totals.fat).toBeCloseTo(review.fat, 1);
    expect(totals.carbs).toBeCloseTo(review.carbs, 1);
    expect(totals.fiber).toBeCloseTo(23, 1);
    expect(totals.carbs).not.toBeCloseTo(review.carbs + totals.fiber, 1);
  });

  it('writes nothing when one of the groups cannot be logged', async () => {
    const rice = await makeFood('Rice', { kcal: 130, protein: 3, carbs: 28, fat: 0.3, fiber: 0.4 });
    const gone = await MealService.createMealFromFoods('Old lunch', [
      { foodId: rice.id, amount: 100 },
    ]);
    await MealService.deleteMeal(gone.id);
    const foodsBefore = await database.get<Food>('foods').query().fetchCount();

    await expect(
      logTrackedMeal({
        ingredients: [
          {
            name: 'Yogurt',
            grams: 150,
            kcal: 90,
            protein: 9,
            carbs: 7,
            fat: 3,
            item: { index: 0, name: 'Snack', said: false },
          },
          {
            name: 'Old lunch',
            grams: 100,
            kcal: 130,
            protein: 3,
            carbs: 28,
            fat: 0.3,
            fiber: 0.4,
            mealId: gone.id,
            item: { index: 1, name: 'Old lunch', said: false },
          },
        ],
        changedRows: undefined,
        date: day,
        mealType: 'snack',
        consumedTime: dinnerTime,
      })
    ).rejects.toThrow();

    expect(await diaryLogs()).toHaveLength(0);
    expect(await database.get<Food>('foods').query().fetchCount()).toBe(foodsBefore);
  });
});
