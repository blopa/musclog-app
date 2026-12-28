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
import NutritionLog from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';

import { logTrackedMeal } from '../trackedMealLogging';

const day = new Date(2026, 10, 7);
const stew: TrackMealIngredient = {
  name: 'Lentil stew',
  grams: 250,
  kcal: 300,
  protein: 18,
  carbs: 40,
  fat: 5,
  fiber: 10,
};

async function logged(ingredient: TrackMealIngredient) {
  await logTrackedMeal({
    ingredients: [ingredient],
    changedRows: undefined,
    date: day,
    mealType: 'lunch',
  });
  const [log] = await database.get<NutritionLog>('nutrition_logs').query().fetch();

  return { log, food: (await log.food)! };
}

const plain = (value: unknown) => JSON.parse(JSON.stringify(value));

describe('the extra nutrients of a logged AI estimate', () => {
  it('reach the food per 100 g and the diary entry for the portion', async () => {
    const { log, food } = await logged({
      ...stew,
      microsPer100g: { sodium: 0.4, saturatedFat: 0.6 },
    });

    expect(plain(food.micros)).toEqual({ sodium: 0.4, saturatedFat: 0.6 });
    const consumed = await log.getConsumedMicros();
    expect(consumed.sodium).toBeCloseTo(1);
    expect(consumed.saturatedFat).toBeCloseTo(1.5);
  });

  it('stay unknown, not zero, when the estimate did not say', async () => {
    const { log, food } = await logged(stew);

    expect(plain(food.micros)).toEqual({});
    expect(plain(await log.getConsumedMicros())).toEqual({});
  });

  it('stay unknown for a meal logged through the single custom-meal path', async () => {
    const log = await NutritionService.logCustomMeal(
      { name: 'Soup', calories: 100, protein: 2, carbs: 15, fat: 3 } as never,
      day,
      'lunch',
      250
    );

    expect(plain((await log.food)!.micros)).toEqual({});
  });
});
