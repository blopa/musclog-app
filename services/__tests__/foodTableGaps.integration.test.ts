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
  canEstimateNutrients: () => true,
  estimateNutrients: (...args: unknown[]) => mockEstimate(...args),
}));
const mockGetConfig = jest.fn();
jest.mock('@/services/AiService', () => ({
  AiService: { getAiConfig: () => mockGetConfig() },
}));
import '@/database/services/__tests__/cycleTestSetup';

import commonFoundationFoods from '@/data/common_foundation_foods.json';
import usdaFoundationFoods from '@/data/usda_foundation_foods.json';
import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { findFoodInTable } from '@/utils/foodTable/cnfFoodTable';
import { handleError } from '@/utils/handleError';

import { logTrackedMeal } from '../trackedMealLogging';

const CREATED_AT = 1000;
const BANANA = 'Banana, raw';
const onDevice = { provider: 'on-device', model: 'm', engine: 'gguf', vision: true };

type NewFood = {
  name?: string;
  source?: string;
  isAiGenerated?: boolean;
  externalId?: string;
  nutritionBasis?: 'per_serving';
  calories?: number;
  micros?: MicrosData;
};

const addFood = ({
  name = BANANA,
  source = 'foundation',
  isAiGenerated = false,
  externalId,
  nutritionBasis,
  calories = 89,
  micros,
}: NewFood = {}) =>
  database.write(() =>
    database.get<Food>('foods').create((food) => {
      food.name = name;
      food.source = source;
      food.isAiGenerated = isAiGenerated;
      food.externalId = externalId;
      food.nutritionBasis = nutritionBasis;
      food.calories = calories;
      food.protein = 1;
      food.carbs = 23;
      food.fat = 0.3;
      food.fiber = 2;
      food.micros = micros;
      food.createdAt = CREATED_AT;
      food.updatedAt = CREATED_AT;
    })
  );

const settle = async () => {
  await jest.advanceTimersByTimeAsync(2000);
  for (let turn = 0; turn < 20; turn++) {
    await jest.advanceTimersByTimeAsync(50);
  }
};

const logAndSettle = async (food: Food) => {
  await logTrackedMeal({
    ingredients: [
      {
        name: food.name,
        foodId: food.id,
        grams: 200,
        kcal: 178,
        protein: 2,
        carbs: 46,
        fat: 0.6,
        fiber: 4,
      },
    ],
    changedRows: undefined,
    mealType: 'lunch',
    date: new Date(2026, 10, 7),
  });
  await settle();
  expect(handleError).not.toHaveBeenCalled();

  const [log] = await database.get<NutritionLog>('nutrition_logs').query().fetch();
  const stored = await database.get<Food>('foods').find(food.id);

  return { food: stored, log };
};

const plain = (value: unknown) => JSON.parse(JSON.stringify(value ?? {}));

describe('the gaps of a food logged with on-device AI', () => {
  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] });
    jest.clearAllMocks();
    mockGetConfig.mockResolvedValue(onDevice);
    await database.write(() => database.unsafeResetDatabase());
  });

  afterEach(() => jest.useRealTimers());

  it('are filled from the food table without replacing what is stated', async () => {
    const { food, log } = await logAndSettle(
      await addFood({ micros: { iron: 0.001, magnesium: 0 } })
    );

    expect(food.micros?.potassium).toBeCloseTo(0.358, 6);
    expect(food.micros?.vitaminC).toBeCloseTo(0.0087, 6);
    expect(food.micros?.iron).toBe(0.001);
    expect(food.micros?.magnesium).toBe(0);
    expect(food.micros?.saturatedFat).toBeUndefined();
    expect(food.micros?.sugar).toBeUndefined();
    expect(food.updatedAt).toBe(food.createdAt);

    const consumed = await log.getConsumedMicros();
    expect(consumed.potassium).toBeCloseTo(0.716, 6);
    expect(consumed.vitaminC).toBeCloseTo(0.0174, 6);
    expect(consumed.iron).toBeCloseTo(0.002, 6);
    expect(consumed.magnesium).toBe(0);
    expect(consumed.saturatedFat).toBeUndefined();
    expect(consumed.sugar).toBeUndefined();
    expect(mockEstimate).not.toHaveBeenCalled();
  });

  it('are looked up under the English name of a translated foundation food', async () => {
    const bread = commonFoundationFoods.find(({ name }) => name === 'Banana Bread')!;
    const { food } = await logAndSettle(
      await addFood({
        name: 'Pão de banana',
        externalId: bread.external_id,
        calories: Number(bread.kcal),
      })
    );

    expect(food.micros?.potassium).toBeGreaterThan(0);
  });

  it('follow the description of a built-in USDA food, whose name can be another food', async () => {
    const walnuts = usdaFoundationFoods.find(({ name }) => name === 'Pine Nuts')!;
    expect(walnuts.description).toContain('walnuts');
    const { food } = await logAndSettle(
      await addFood({
        name: walnuts.name,
        externalId: walnuts.external_id,
        calories: Number(walnuts.kcal),
      })
    );

    const inTable = (name: string) => findFoodInTable(name)?.microsPer100g.zinc;
    expect(food.micros?.zinc).toBe(inTable(walnuts.description));
    expect(food.micros?.zinc).not.toBe(inTable(walnuts.name));
  });

  it('are left alone when the calories say the table row is another food', async () => {
    const { food } = await logAndSettle(await addFood({ calories: 350 }));

    expect(plain(food.micros)).toEqual({});
  });

  it.each([
    ['from Open Food Facts', { source: 'openfood' }],
    ['typed by hand', { source: 'user' }],
    ['made by AI', { source: 'ai', isAiGenerated: true }],
  ])('are filled for a food %s, which counts as changed', async (_, given) => {
    const { food, log } = await logAndSettle(await addFood(given));

    expect(food.micros?.potassium).toBeCloseTo(0.358, 6);
    expect((await log.getConsumedMicros()).potassium).toBeCloseTo(0.716, 6);
    expect(food.updatedAt).toBeGreaterThan(food.createdAt);
  });

  it.each([
    ['taken from the CNF itself', { source: 'cnf' }],
    ['counted per serving', { nutritionBasis: 'per_serving' as const }],
    ['that the table does not know', { name: 'Zzyzx qwv' }],
  ])('are left alone for a food %s', async (_, given) => {
    const { food, log } = await logAndSettle(await addFood(given));

    expect(plain(food.micros)).toEqual({});
    expect((await log.getConsumedMicros()).potassium).toBeUndefined();
    expect(food.updatedAt).toBe(CREATED_AT);
  });

  it('are not filled from the table with a cloud AI', async () => {
    mockGetConfig.mockResolvedValue({ provider: 'openai', model: 'm' });
    const { food } = await logAndSettle(await addFood());

    expect(plain(food.micros)).toEqual({});
    expect(mockEstimate).not.toHaveBeenCalled();
  });
});
