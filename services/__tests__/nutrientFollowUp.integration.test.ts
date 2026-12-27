jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => {}),
  removeLogsFromHealthPlatform: jest.fn(async () => {}),
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
const mockEstimate = jest.fn();
const mockCanEstimate = jest.fn(() => true);
jest.mock('@/utils/coachNutrients', () => ({
  canEstimateNutrients: () => mockCanEstimate(),
  estimateNutrients: (...args: unknown[]) => mockEstimate(...args),
}));
const mockGetConfig = jest.fn();
jest.mock('@/services/AiService', () => ({
  AiService: { getAiConfig: () => mockGetConfig() },
}));
import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';

import { logTrackedMeal, logTrackedMeals } from '../trackedMealLogging';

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
const estimate: MicrosData = { iron: 0.002, sugar: 3, sodium: 0 };
const meal = (ingredient: TrackMealIngredient) => ({
  ingredients: [ingredient],
  changedRows: undefined,
  mealType: 'lunch' as const,
});

const plain = (value: unknown) => JSON.parse(JSON.stringify(value));
const settle = async () => {
  await jest.advanceTimersByTimeAsync(2000);
  for (let turn = 0; turn < 20; turn++) {
    await jest.advanceTimersByTimeAsync(50);
  }
};
const stored = async () => {
  const [log] = await database.get<NutritionLog>('nutrition_logs').query().fetch();
  const [food] = await database.get<Food>('foods').query().fetch();

  return { log, food };
};

describe('the nutrients of a logged AI estimate', () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] });
    jest.clearAllMocks();
    mockCanEstimate.mockReturnValue(true);
    mockGetConfig.mockResolvedValue({ provider: 'openai', model: 'm' });
    mockEstimate.mockImplementation(async (_config, foods: unknown[]) => foods.map(() => estimate));
  });

  afterEach(() => jest.useRealTimers());

  it('arrive after the meal is logged, on the food and on the diary entry', async () => {
    await logTrackedMeal({ ...meal(stew), date: day });
    expect(mockEstimate).not.toHaveBeenCalled();
    expect(plain((await stored()).food.micros)).toEqual({});

    await settle();

    expect(mockEstimate.mock.calls[0][1]).toEqual([
      expect.objectContaining({ name: 'Lentil stew', calories: 120, fat: 2, fiber: 4 }),
    ]);
    const { food, log } = await stored();
    expect(plain(food.micros)).toEqual(estimate);
    const consumed = await log.getConsumedMicros();
    expect(consumed.iron).toBeCloseTo(0.005);
    expect(consumed.sugar).toBeCloseTo(7.5);
    expect(consumed.sodium).toBe(0);
  });

  it('never replace what the estimate already stated', async () => {
    await logTrackedMeal({ ...meal({ ...stew, microsPer100g: { sugar: 1 } }), date: day });
    await settle();

    const { food, log } = await stored();
    expect(plain(food.micros)).toEqual({ ...estimate, sugar: 1 });
    expect((await log.getConsumedMicros()).sugar).toBeCloseTo(2.5);
  });

  it.each([
    ['renamed', (food: Food) => food.update((record) => void (record.name = 'Beef stew'))],
    ['deleted', (food: Food) => food.update((record) => void (record.deletedAt = Date.now()))],
  ])('are dropped for a food %s while the answer was on its way', async (_, change) => {
    mockEstimate.mockImplementation(async (_config, foods: unknown[]) => {
      const { food } = await stored();
      await database.write(() => change(food));

      return foods.map(() => estimate);
    });
    await logTrackedMeal({ ...meal(stew), date: day });
    await settle();

    expect(plain((await stored()).food.micros)).toEqual({});
  });

  it('stay unknown, with the meal still logged, when the request fails', async () => {
    mockEstimate.mockRejectedValue(new Error('offline'));
    await logTrackedMeal({ ...meal(stew), date: day });
    await settle();

    const { food, log } = await stored();
    expect(log).toBeDefined();
    expect(plain(food.micros)).toEqual({});

    mockEstimate.mockImplementation(async (_config, foods: unknown[]) => foods.map(() => estimate));
    await logTrackedMeal({ ...meal({ ...stew, foodId: food.id }), date: day });
    await settle();
    expect(plain((await stored()).food.micros)).toEqual(estimate);
  });

  it('are not asked for without an AI that can estimate them', async () => {
    mockGetConfig.mockResolvedValueOnce(null);
    await logTrackedMeal({ ...meal(stew), date: day });
    await settle();
    mockCanEstimate.mockReturnValue(false);
    await logTrackedMeal({ ...meal(stew), date: day });
    await settle();

    expect(mockEstimate).not.toHaveBeenCalled();
  });

  it('are never asked for a meal that came from outside the app', async () => {
    await logTrackedMeals(day, [meal(stew)]);
    await settle();

    expect(mockGetConfig).not.toHaveBeenCalled();
    expect(mockEstimate).not.toHaveBeenCalled();
  });
});
