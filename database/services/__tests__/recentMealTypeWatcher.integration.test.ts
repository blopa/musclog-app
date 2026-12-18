jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import type { MealType } from '@/database/models/NutritionLog';
import { HC_SENTINEL_FOOD_SOURCE } from '@/services/healthConnectConstants';
import { watchRecentlyTrackedMealType } from '@/services/recentMealTypeWatcher';
import { defaultMealType, rememberTrackedLogs } from '@/utils/defaultMealType';

const NOW = new Date(2026, 11, 18, 16, 0, 0);
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

const createFood = (source?: string) =>
  database.write(() =>
    database.get<Food>('foods').create((food) => {
      food.name = 'Food';
      food.source = source as Food['source'];
      food.createdAt = NOW.getTime();
      food.updatedAt = NOW.getTime();
    })
  );

const createLog = (food: Food, type: MealType, minutesAgo: number) =>
  database.write(() =>
    database.get<NutritionLog>('nutrition_logs').create((log) => {
      log.foodId = food.id;
      log.type = type;
      log.amount = 100;
      log.date = NOW.getTime();
      log.createdAt = NOW.getTime() - minutesAgo * 60_000;
      log.updatedAt = NOW.getTime();
    })
  );

describe('watching the recently tracked meal type', () => {
  let stop: () => void;

  beforeEach(() => {
    rememberTrackedLogs([]);
    stop = watchRecentlyTrackedMealType();
  });

  afterEach(() => stop());

  it('follows new, edited and deleted logs, and ignores health imports', async () => {
    const food = await createFood();
    const imported = await createFood(HC_SENTINEL_FOOD_SOURCE);

    const log = await createLog(food, 'lunch', 5);
    await createLog(imported, 'breakfast', 1);
    await settle();
    expect(defaultMealType(NOW)).toBe('lunch');

    await database.write(() =>
      log.update((record) => {
        record.type = 'snack';
      })
    );
    await settle();
    expect(defaultMealType(NOW)).toBe('snack');

    await log.markAsDeleted();
    await settle();
    expect(defaultMealType(NOW)).toBe('dinner');
  });
});
