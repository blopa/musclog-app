import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import MealFood from '@/database/models/MealFood';
import { mealDependencies } from '@/database/services/dataLogDependencies';

describe('data log dependency counts', () => {
  it('counts live meal contents and ignores soft-deleted rows', async () => {
    await database.write(async () => {
      await database.get<MealFood>('meal_foods').create((row) => {
        row.mealId = 'meal-a';
        row.foodId = 'food-a';
        row.amount = 100;
        row.createdAt = Date.now();
        row.updatedAt = Date.now();
      });
      await database.get<MealFood>('meal_foods').create((row) => {
        row.mealId = 'meal-a';
        row.foodId = 'food-b';
        row.amount = 100;
        row.createdAt = Date.now();
        row.updatedAt = Date.now();
        row.deletedAt = Date.now();
      });
    });

    await expect(mealDependencies('meal-a')).resolves.toBe(1);
  });
});
