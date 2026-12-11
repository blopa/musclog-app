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
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { NutritionService } from '@/database/services/NutritionService';
import { exportLogsToHealthPlatform } from '@/services/nutritionHealthExport';

const day = new Date(2026, 10, 7, 9, 30);

async function createFood(overrides: Partial<Record<string, unknown>> = {}): Promise<Food> {
  return database.write(() =>
    database.get<Food>('foods').create((food) => {
      food.name = 'Cereal';
      food.source = 'app';
      food.calories = 400;
      food.protein = 10;
      food.carbs = 70;
      food.fat = 5;
      food.fiber = 6;
      food.micros = {};
      food.isAiGenerated = false;
      food.isFavorite = false;
      food.createdAt = Date.now();
      food.updatedAt = Date.now();
      Object.assign(food, overrides);
    })
  );
}

async function logOne(
  food: Food,
  amount: number,
  extra: { portionId?: string; volume?: { enteredUnit: 'ml'; enteredAmount: number } } = {}
): Promise<NutritionLog> {
  const [log] = await NutritionService.logFoods([
    { foodId: food.id, date: day, mealType: 'breakfast', amount, ...extra },
  ]);

  return log;
}

describe('NutritionService.increaseNutritionLogAmount', () => {
  it('adds grams to a per-100 g log and scales its nutrients with it', async () => {
    const log = await logOne(await createFood(), 60);
    const before = await log.getNutrients();

    const updated = await NutritionService.increaseNutritionLogAmount(log.id, 17);
    const after = await updated.getNutrients();

    expect(updated.amount).toBe(77);
    expect(after.calories).toBeCloseTo((before.calories * 77) / 60);
    expect(after.protein).toBeCloseTo((before.protein * 77) / 60);
  });

  it('turns a log counted in portions into plain grams', async () => {
    const food = await createFood();
    const portion = await FoodPortionService.createFoodPortion('slice', 30);
    const log = await logOne(food, 2, { portionId: portion.id });

    const updated = await NutritionService.increaseNutritionLogAmount(log.id, 17);

    expect(updated.amount).toBe(77);
    expect(updated.portionId ?? null).toBeNull();
  });

  it('adds volume, keeps its unit and scales the grams to match', async () => {
    const milk = await createFood({ name: 'Milk', calories: 50 });
    const log = await logOne(milk, 258, { volume: { enteredUnit: 'ml', enteredAmount: 250 } });

    const updated = await NutritionService.increaseNutritionLogAmount(log.id, 100);

    expect(updated.amount).toBeCloseTo(361.2);
    expect(updated.enteredAmount).toBe(350);
    expect(updated.enteredUnit).toBe('ml');
  });

  it('adds servings to a per-serving log and keeps its portion', async () => {
    const bar = await createFood({ name: 'Bar', nutritionBasis: 'per_serving' });
    const log = await logOne(bar, 1);
    const portionId = log.portionId;

    const updated = await NutritionService.increaseNutritionLogAmount(log.id, 0.5);

    expect(updated.amount).toBe(1.5);
    expect(updated.portionId).toBe(portionId);
  });

  it('leaves everything else on the entry as it was', async () => {
    const log = await logOne(await createFood(), 60);
    const kept = {
      date: log.date,
      timezone: log.timezone,
      type: log.type,
      groupId: log.groupId,
      loggedMealName: log.loggedMealName,
    };

    const updated = await NutritionService.increaseNutritionLogAmount(log.id, 17);

    expect({
      date: updated.date,
      timezone: updated.timezone,
      type: updated.type,
      groupId: updated.groupId,
      loggedMealName: updated.loggedMealName,
    }).toEqual(kept);
  });

  it('refuses a deleted log and changes nothing', async () => {
    const log = await logOne(await createFood(), 60);
    await NutritionService.deleteNutritionLog(log.id);

    await expect(NutritionService.increaseNutritionLogAmount(log.id, 17)).rejects.toThrow();

    const stored = await database.get<NutritionLog>('nutrition_logs').find(log.id);
    expect(stored.amount).toBe(60);
  });

  it('refuses an addition of zero before writing anything', async () => {
    const log = await logOne(await createFood(), 60);

    await expect(NutritionService.increaseNutritionLogAmount(log.id, 0)).rejects.toThrow(
      RangeError
    );

    const stored = await database.get<NutritionLog>('nutrition_logs').find(log.id);
    expect(stored.amount).toBe(60);
  });

  it('hands the updated log to the health export', async () => {
    const log = await logOne(await createFood(), 60);

    const updated = await NutritionService.increaseNutritionLogAmount(log.id, 17);

    expect(exportLogsToHealthPlatform).toHaveBeenCalledWith(
      [updated],
      'NutritionService.increaseNutritionLogAmount'
    );
  });
});
