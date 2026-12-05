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
import { NutritionService } from '@/database/services/NutritionService';
import type { EditedFoodOverrides } from '@/types/foodEditing';

const day = new Date(2026, 10, 7);
const lunchtime = new Date(2026, 10, 7, 12, 45);

async function loggedCandy() {
  const food = await FoodService.createCustomFood('Doce de Amendoim', {
    calories: 520,
    protein: 14,
    carbs: 50,
    fat: 30,
    fiber: 4,
  });
  const log = await NutritionService.logFood(food.id, lunchtime, 'snack', 30);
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
