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
import { FoodMealTrackingActionService } from '@/database/services/FoodMealTrackingActionService';
import { FoodService } from '@/database/services/FoodService';
import { NutritionService, type LogFoodEntry } from '@/database/services/NutritionService';
import type { EditedFoodOverrides } from '@/types/foodEditing';

const day = new Date(2026, 10, 7);
const lunchtime = new Date(2026, 10, 7, 12, 45);

async function logOne(entry: LogFoodEntry): Promise<NutritionLog> {
  return (await NutritionService.logFoods([entry]))[0];
}

async function loggedCandy() {
  const food = await FoodService.createCustomFood('Doce de Amendoim', {
    calories: 520,
    protein: 14,
    carbs: 50,
    fat: 30,
    fiber: 4,
  });
  const log = await logOne({ foodId: food.id, date: lunchtime, mealType: 'snack', amount: 30 });
  return { food, log };
}

const formAsSubmitted = (overrides: EditedFoodOverrides): EditedFoodOverrides => ({
  name: 'Doce de Amendoim',
  description: undefined,
  calories: 520,
  protein: 14,
  carbs: 50,
  fat: 30,
  fiber: 4,
  micros: {},
  ...overrides,
});

async function saveLogEdit(log: NutritionLog, overrides: EditedFoodOverrides) {
  await FoodMealTrackingActionService.trackFoodOrMeal({
    target: { kind: 'foodLog', foodLog: log },
    selection: {
      selectedDate: day,
      selectedTime: lunchtime,
      selectedMeal: 'snack',
      servingSize: 30,
      isFavorite: false,
      mealScaleFactor: 1,
      resolvedFoodServingMode: false,
    },
    nutrition: {
      nutritionalData: {
        calories: 520,
        protein: 14,
        carbs: 50,
        fat: 30,
        fiber: 4,
        sugar: 0,
        saturatedFat: 0,
        sodium: 0,
      },
      effectiveMicrosPer100g: {},
      editedOverrides: formAsSubmitted(overrides),
    },
  });
}

describe('editing the food of a logged entry', () => {
  it('saves a barcode typed on a logged food, so a scan finds the food', async () => {
    const { food, log } = await loggedCandy();

    await saveLogEdit(log, { barcode: '7896058252109' });

    const stored = await database.get<Food>('foods').find(food.id);
    expect(stored.barcode).toBe('7896058252109');
    expect((await FoodService.getFoodByBarcode('7896058252109'))?.id).toBe(food.id);
  });

  it('writes a corrected name and macro to the food and to the diary entry', async () => {
    const { food, log } = await loggedCandy();

    await saveLogEdit(log, { name: 'Paçoca', protein: 16 });

    const stored = await database.get<Food>('foods').find(food.id);
    const snapshot = await (
      await database.get<NutritionLog>('nutrition_logs').find(log.id)
    ).getDecryptedSnapshot();
    expect(stored.name).toBe('Paçoca');
    expect(stored.protein).toBe(16);
    expect(snapshot.loggedFoodName).toBe('Paçoca');
    expect(snapshot.loggedProtein).toBe(16);
    expect(snapshot.loggedCalories).toBe(520);
  });

  it('leaves the diary entry alone when only the barcode changed', async () => {
    const { food, log } = await loggedCandy();
    await database.write(async () => {
      await food.update((record) => {
        record.calories = 600;
      });
    });

    await saveLogEdit(log, { calories: 600, barcode: '123' });

    const snapshot = await (
      await database.get<NutritionLog>('nutrition_logs').find(log.id)
    ).getDecryptedSnapshot();
    expect(snapshot.loggedCalories).toBe(520);
  });
});

describe('logging an amount typed in a volume unit', () => {
  async function oil() {
    return FoodService.createCustomFood('Olive oil', {
      calories: 884,
      protein: 0,
      carbs: 0,
      fat: 100,
      fiber: 0,
    });
  }

  it('stores grams as the amount, keeps what was typed and saves the density once', async () => {
    const food = await oil();

    const log = await logOne({
      foodId: food.id,
      date: lunchtime,
      mealType: 'lunch',
      amount: 13.8,
      volume: { enteredUnit: 'tbsp', enteredAmount: 1, gramsPerMl: 0.92 },
    });

    const stored = await database.get<NutritionLog>('nutrition_logs').find(log.id);
    expect(stored.amount).toBe(13.8);
    expect(stored.enteredUnit).toBe('tbsp');
    expect(stored.enteredAmount).toBe(1);
    expect((await database.get<Food>('foods').find(food.id)).gramsPerMl).toBe(0.92);
  });

  it('ignores an implausible density and a unit it does not know', async () => {
    const food = await oil();

    const log = await logOne({
      foodId: food.id,
      date: lunchtime,
      mealType: 'lunch',
      amount: 50,
      volume: { enteredUnit: 'pint' as never, enteredAmount: 1, gramsPerMl: 400 },
    });

    const stored = await database.get<NutritionLog>('nutrition_logs').find(log.id);
    expect(stored.enteredUnit ?? null).toBeNull();
    expect((await database.get<Food>('foods').find(food.id)).gramsPerMl ?? null).toBeNull();
  });

  it('clears the entered unit when the amount is edited in grams', async () => {
    const food = await oil();
    const log = await logOne({
      foodId: food.id,
      date: lunchtime,
      mealType: 'lunch',
      amount: 15,
      volume: { enteredUnit: 'ml', enteredAmount: 16 },
    });

    await NutritionService.updateNutritionLog(log.id, { amount: 20 });

    const stored = await database.get<NutritionLog>('nutrition_logs').find(log.id);
    expect(stored.amount).toBe(20);
    expect(stored.enteredUnit ?? null).toBeNull();
    expect(stored.enteredAmount ?? null).toBeNull();
  });

  it('updates the unit and the density together', async () => {
    const food = await oil();
    const log = await logOne({ foodId: food.id, date: lunchtime, mealType: 'lunch', amount: 15 });

    await NutritionService.updateNutritionLog(log.id, {
      amount: 27.6,
      volume: { enteredUnit: 'tbsp', enteredAmount: 2, gramsPerMl: 0.92 },
    });

    const stored = await database.get<NutritionLog>('nutrition_logs').find(log.id);
    expect(stored.enteredUnit).toBe('tbsp');
    expect(stored.enteredAmount).toBe(2);
    expect((await database.get<Food>('foods').find(food.id)).gramsPerMl).toBe(0.92);
  });

  it('logs multiple foods atomically in one batch with deduplicated density updates', async () => {
    const oliveOil = await oil();
    const milk = await FoodService.createCustomFood('Milk', {
      calories: 61,
      protein: 3.2,
      carbs: 4.8,
      fat: 3.3,
      fiber: 0,
    });

    const batchSpy = jest.spyOn(database, 'batch');
    try {
      const logs = await NutritionService.logFoods([
        {
          foodId: oliveOil.id,
          date: lunchtime,
          mealType: 'lunch',
          amount: 13.65,
          volume: { enteredUnit: 'tbsp', enteredAmount: 1, gramsPerMl: 0.91 },
        },
        {
          foodId: milk.id,
          date: lunchtime,
          mealType: 'lunch',
          amount: 257.5,
          volume: { enteredUnit: 'cup', enteredAmount: 1, gramsPerMl: 1.03 },
        },
        {
          foodId: oliveOil.id,
          date: lunchtime,
          mealType: 'dinner',
          amount: 9.2,
          volume: { enteredUnit: 'tsp', enteredAmount: 2, gramsPerMl: 0.92 },
        },
      ]);

      expect(batchSpy).toHaveBeenCalledTimes(1);
      expect(batchSpy.mock.calls[0]).toHaveLength(5);
      expect(logs).toHaveLength(3);

      const storedLogs = await Promise.all(
        logs.map((log) => database.get<NutritionLog>('nutrition_logs').find(log.id))
      );
      expect(storedLogs.map((log) => [log.enteredUnit, log.enteredAmount])).toEqual([
        ['tbsp', 1],
        ['cup', 1],
        ['tsp', 2],
      ]);
      expect((await database.get<Food>('foods').find(oliveOil.id)).gramsPerMl).toBe(0.92);
      expect((await database.get<Food>('foods').find(milk.id)).gramsPerMl).toBe(1.03);
    } finally {
      batchSpy.mockRestore();
    }
  });
});

describe('updating an already saved food from a scan', () => {
  it('stores the source and quality badges with the edit', async () => {
    const { food } = await loggedCandy();

    await FoodService.updateFood(food.id, {
      brand: 'Farmhouse',
      source: 'openfood',
      displayQuality: { nutriScore: 'b', novaGroup: 3 },
    });

    const stored = await database.get<Food>('foods').find(food.id);
    expect(stored.brand).toBe('Farmhouse');
    expect(stored.source).toBe('openfood');
    expect(stored.nutriscore).toBe('b');
    expect(stored.novaGroup).toBe(3);
  });
});
