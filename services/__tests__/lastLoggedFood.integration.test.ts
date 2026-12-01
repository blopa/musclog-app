/* eslint-disable simple-import-sort/imports -- Install the shared database mocks before importing services. */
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
import { NutritionService } from '@/database/services/NutritionService';

const rice = () =>
  database.write(() =>
    database.get<Food>('foods').create((food) => {
      food.name = 'Basmati rice';
      food.calories = 130;
      food.protein = 3;
      food.carbs = 28;
      food.fat = 0.3;
      food.fiber = 0;
    })
  );

const logOn = (food: Food, day: number) =>
  NutritionService.logFood(food.id, new Date(2026, 10, day, 12), 'lunch', 100);

describe('NutritionService.getMostRecentlyLoggedFoodId', () => {
  it('returns the food with the latest live log, and nothing for foods never logged', async () => {
    const first = await rice();
    const second = await rice();
    const never = await rice();
    await logOn(second, 3);
    const latest = await logOn(first, 5);
    await logOn(second, 4);

    await expect(
      NutritionService.getMostRecentlyLoggedFoodId([first.id, second.id, never.id])
    ).resolves.toBe(first.id);
    await expect(NutritionService.getMostRecentlyLoggedFoodId([never.id])).resolves.toBeUndefined();

    await NutritionService.deleteNutritionLog(latest.id);

    await expect(NutritionService.getMostRecentlyLoggedFoodId([first.id, second.id])).resolves.toBe(
      second.id
    );
  });
});
