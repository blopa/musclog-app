jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => {}),
  removeLogsFromHealthPlatform: jest.fn(async () => {}),
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
const mockEstimate = jest.fn();
jest.mock('@/utils/coachNutrients', () => ({
  canEstimateNutrients: () => false,
  estimateNutrients: (...args: unknown[]) => mockEstimate(...args),
}));
jest.mock('@/services/AiService', () => ({
  AiService: {
    getAiConfig: async () => ({
      provider: 'on-device',
      model: 'm',
      engine: 'gguf',
      vision: true,
    }),
  },
}));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import type NutritionLog from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { findFoodInTable } from '@/utils/foodTable/cnfFoodTable';
import { foodTableRow } from '@/utils/foodTable/foodTableRow';
import { handleError } from '@/utils/handleError';
import { draftFromTracked, trackedFromDraft } from '@/utils/trackedIngredientDraft';
import { trackedMealTotals } from '@/utils/trackedMealTotals';

import { logTrackedMeal } from '../trackedMealLogging';

const banana = () => foodTableRow({ name: 'Banana', grams: 120 })!;

const settle = async () => {
  await jest.advanceTimersByTimeAsync(2000);
  for (let turn = 0; turn < 20; turn++) {
    await jest.advanceTimersByTimeAsync(50);
  }
};

const onlyLog = async () => {
  const [log] = await database.get<NutritionLog>('nutrition_logs').query().fetch();

  return log;
};

const log = async (ingredient: TrackMealIngredient) => {
  await logTrackedMeal({
    ingredients: [ingredient],
    changedRows: undefined,
    mealType: 'lunch',
    date: new Date(2026, 10, 7),
  });
  await settle();
  expect(handleError).not.toHaveBeenCalled();

  return onlyLog();
};

const expectTableMicros = async (entry: NutritionLog, grams: number) => {
  const consumed = await entry.getConsumedMicros();
  const per100g = Object.entries(findFoodInTable('Banana')!.microsPer100g);

  expect(per100g.length).toBeGreaterThan(5);
  expect(consumed.potassium).toBeGreaterThan(0);
  for (const [key, value] of per100g) {
    expect(consumed[key as keyof typeof consumed]).toBeCloseTo((value * grams) / 100, 6);
  }
};

describe('a diary entry of a food from the food table', () => {
  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] });
    jest.clearAllMocks();
    await database.write(() => database.unsafeResetDatabase());
  });

  afterEach(() => jest.useRealTimers());

  it('holds the reviewed macros, carbs counted once, and the vitamins and minerals', async () => {
    const row = banana();
    const entry = await log(row);
    const totals = trackedMealTotals([row]);
    const consumed = await entry.getNutrients();

    expect(consumed.calories).toBeCloseTo(totals.calories, 1);
    expect(consumed.protein).toBeCloseTo(totals.protein, 1);
    expect(consumed.carbs).toBeCloseTo(totals.carbs, 1);
    expect(consumed.fat).toBeCloseTo(totals.fat, 1);
    expect(consumed.carbs).toBeCloseTo(findFoodInTable('Banana')!.per100g.carbs * 1.2, 1);
    await expectTableMicros(entry, 120);
    expect(mockEstimate).not.toHaveBeenCalled();
  });

  it('keeps every vitamin and mineral when its portion is doubled in the diary', async () => {
    const entry = await log(banana());

    await NutritionService.updateNutritionLog(entry.id, { amount: 240 });
    await settle();

    const resized = await onlyLog();

    expect(resized.amount).toBe(240);
    await expectTableMicros(resized, 240);
  });

  it('keeps them when the portion is changed in the review before logging', async () => {
    const row = banana();
    const draft = draftFromTracked(row, row.name, 'Estimate');
    const changed = trackedFromDraft({ ...draft, grams: 240 }, row);
    const entry = await log(changed);

    expect((await entry.getNutrients()).calories).toBeCloseTo(row.kcal * 2, 1);
    await expectTableMicros(entry, 240);
  });

  it('has no vitamins for a food that kept the AI macros', async () => {
    const entry = await log({
      name: 'Zzyzx qwv',
      grams: 100,
      kcal: 200,
      protein: 10,
      carbs: 20,
      fat: 8,
      fiber: 2,
    });

    expect(await entry.getConsumedMicros()).toEqual({});
    expect((await entry.getNutrients()).calories).toBeCloseTo(200, 1);
  });
});
