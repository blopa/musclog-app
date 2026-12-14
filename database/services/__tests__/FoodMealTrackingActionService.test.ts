import { FoodMealTrackingActionService } from '../FoodMealTrackingActionService';
import type { CnfProduct } from '@/utils/cnf/cnfTypes';
import { resolveExternalFoodSource } from '@/utils/externalFoodProduct';

import { FoodService } from '../FoodService';
import { NutritionService } from '../NutritionService';

jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('../FoodService', () => ({
  FoodService: {
    getFoodByExternalId: jest.fn(),
    createFromCnfProduct: jest.fn(),
  },
}));
jest.mock('../MealService', () => ({ MealService: {} }));
jest.mock('../NutritionService', () => ({
  NutritionService: { updateNutritionLog: jest.fn(), logFoods: jest.fn() },
}));
jest.mock('@/utils/externalFoodProduct', () => ({
  resolveExternalFoodSource: jest.fn(() => 'cnf'),
}));
jest.mock('@/utils/openFoodFactsMapper', () => ({ extractLabelsFromOFFProduct: jest.fn() }));
jest.mock('@/utils/productName', () => ({ getProductName: jest.fn() }));

describe('FoodMealTrackingActionService existing log edits', () => {
  it('passes typed identity and tracking fields through the nutrition mutation service', async () => {
    const day = new Date(2026, 6, 14);
    const time = new Date(2026, 6, 14, 12, 30);

    const result = await FoodMealTrackingActionService.trackFoodOrMeal({
      target: { kind: 'foodLog', foodLog: { id: 'log-1', timezone: '+02:00', portionId: 'old' } },
      selection: {
        selectedDate: day,
        selectedTime: time,
        selectedMeal: 'dinner',
        servingSize: 250,
        isFavorite: false,
        mealScaleFactor: 1,
        resolvedFoodServingMode: false,
      },
      nutrition: {
        nutritionalData: {
          calories: 0,
          protein: 0,
          carbs: 0,
          fat: 0,
          fiber: 0,
          sugar: 0,
          saturatedFat: 0,
          sodium: 0,
        },
        effectiveMicrosPer100g: {},
        editedOverrides: null,
      },
    });

    expect(result).toEqual({ kind: 'foodLogUpdated' });
    expect(NutritionService.updateNutritionLog).toHaveBeenCalledWith('log-1', {
      amount: 250,
      date: Date.UTC(2026, 6, 14, 10, 30),
      mealType: 'dinner',
      portionId: null,
      timezone: '+02:00',
      foodEdits: null,
    });
  });

  it('passes the volume the person typed through to the log edit', async () => {
    const volume = { enteredUnit: 'cup' as const, enteredAmount: 1.5, gramsPerMl: 0.53 };

    await FoodMealTrackingActionService.trackFoodOrMeal({
      target: { kind: 'foodLog', foodLog: { id: 'log-2', timezone: '+02:00', portionId: null } },
      selection: {
        selectedDate: new Date(2026, 6, 14),
        selectedTime: new Date(2026, 6, 14, 12, 30),
        selectedMeal: 'lunch',
        servingSize: 187,
        isFavorite: false,
        mealScaleFactor: 1,
        resolvedFoodServingMode: false,
        volume,
      },
      nutrition: {
        nutritionalData: {
          calories: 0,
          protein: 0,
          carbs: 0,
          fat: 0,
          fiber: 0,
          sugar: 0,
          saturatedFat: 0,
          sodium: 0,
        },
        effectiveMicrosPer100g: {},
        editedOverrides: null,
      },
    });

    expect(NutritionService.updateNutritionLog).toHaveBeenLastCalledWith(
      'log-2',
      expect.objectContaining({ amount: 187, volume })
    );
  });
});

const cnfAppleProduct: CnfProduct = {
  source: 'cnf',
  foodCode: 7215,
  name: 'Apple, Granny Smith, raw, with skin',
  groupName: 'Fruits',
  comment: '',
  nutrition: { calories: 58, protein: 0.44, carbs: 13.61, fat: 0.24, fiber: 2.8, transFat: 0 },
  measures: [{ name: '1 medium', gramWeight: 167 }],
};

const cnfNutritionalData = {
  calories: 58,
  protein: 0.44,
  carbs: 13.61,
  fat: 0.24,
  fiber: 2.8,
  sugar: 10.4,
  saturatedFat: 0.03,
  sodium: 1,
};

function cnfTarget(overrides: { productFromSearch?: CnfProduct; editedOverrides?: any } = {}) {
  return {
    target: {
      kind: 'externalProduct' as const,
      productDetails: null,
      refetchedProductDetails: null,
      productFromSearch: overrides.productFromSearch ?? cnfAppleProduct,
      barcode: null,
      matchedPortion: null,
    },
    selection: {
      selectedDate: new Date(2026, 6, 14),
      selectedTime: new Date(2026, 6, 14, 12, 30),
      selectedMeal: 'breakfast' as const,
      servingSize: 167,
      isFavorite: false,
      mealScaleFactor: 1,
      resolvedFoodServingMode: false,
    },
    nutrition: {
      nutritionalData: cnfNutritionalData,
      effectiveMicrosPer100g: {},
      editedOverrides: overrides.editedOverrides ?? null,
    },
  };
}

describe('FoodMealTrackingActionService Canadian Nutrient File', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (resolveExternalFoodSource as jest.Mock).mockReturnValue('cnf');
    (NutritionService.logFoods as jest.Mock).mockResolvedValue(undefined);
  });

  it('reuses the saved food with the stable cnf id and logs it', async () => {
    const saved = { id: 'food-cnf', isFavorite: true, toggleFavorite: jest.fn() };
    (FoodService.getFoodByExternalId as jest.Mock).mockResolvedValue(saved);

    const result = await FoodMealTrackingActionService.trackFoodOrMeal(cnfTarget());

    expect(result).toEqual({ kind: 'foodLogged' });
    expect(FoodService.getFoodByExternalId).toHaveBeenCalledWith('cnf:7215');
    expect(FoodService.createFromCnfProduct).not.toHaveBeenCalled();
    expect(saved.toggleFavorite).not.toHaveBeenCalled();
    expect(NutritionService.logFoods).toHaveBeenCalledWith([
      expect.objectContaining({ foodId: 'food-cnf', amount: 167 }),
    ]);
  });

  it('toggles the saved food to favorite only when asked and not already favorite', async () => {
    const saved = { id: 'food-cnf', isFavorite: false, toggleFavorite: jest.fn() };
    (FoodService.getFoodByExternalId as jest.Mock).mockResolvedValue(saved);
    const input = cnfTarget();
    input.selection.isFavorite = true;

    await FoodMealTrackingActionService.trackFoodOrMeal(input);

    expect(saved.toggleFavorite).toHaveBeenCalledTimes(1);
    expect(FoodService.createFromCnfProduct).not.toHaveBeenCalled();
  });

  it('creates the food from the product keeping a published zero and omitting missing nutrients', async () => {
    (FoodService.getFoodByExternalId as jest.Mock).mockResolvedValue(null);
    (FoodService.createFromCnfProduct as jest.Mock).mockResolvedValue({ id: 'new-cnf' });

    await FoodMealTrackingActionService.trackFoodOrMeal(cnfTarget());

    expect(FoodService.createFromCnfProduct).toHaveBeenCalledWith(
      cnfAppleProduct,
      {
        calories: 58,
        protein: 0.44,
        carbs: 13.61,
        fat: 0.24,
        fiber: 2.8,
        micros: expect.objectContaining({ transFat: 0 }),
        isFavorite: false,
      },
      null
    );
    const micros = (FoodService.createFromCnfProduct as jest.Mock).mock.calls[0][1].micros;
    expect(micros).not.toHaveProperty('vitaminD');
    expect(NutritionService.logFoods).toHaveBeenCalledWith([
      expect.objectContaining({ foodId: 'new-cnf' }),
    ]);
  });

  it('never looks up the saved food when the person edited the product', async () => {
    (FoodService.createFromCnfProduct as jest.Mock).mockResolvedValue({ id: 'edited-cnf' });

    await FoodMealTrackingActionService.trackFoodOrMeal(
      cnfTarget({ editedOverrides: { name: 'My apple', micros: { sugar: 5 } } })
    );

    expect(FoodService.getFoodByExternalId).not.toHaveBeenCalled();
    expect(FoodService.createFromCnfProduct).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'My apple' }),
      expect.objectContaining({ micros: expect.objectContaining({ sugar: 5 }) }),
      null
    );
  });
});

it('logs the scaled ingredient rows together and returns exactly those records for Undo', async () => {
  const logged = [{ id: 'a' }, { id: 'b' }];
  const consumed = new Date(2026, 8, 3, 9, 15);
  const recipe = {
    meal: { id: 'm', name: 'Oats' },
    lines: [
      { foodId: 'oats', amount: 200 },
      { foodId: 'milk', amount: 4, portionId: 'cup' },
    ],
  } as Parameters<typeof FoodMealTrackingActionService.logResolvedMeal>[0];
  (NutritionService.logFoods as jest.Mock).mockResolvedValueOnce(logged);
  const result = await FoodMealTrackingActionService.logResolvedMeal(
    recipe,
    'breakfast',
    0.25,
    consumed
  );
  const common = { groupId: 'm', loggedMealName: 'Oats', date: consumed, mealType: 'breakfast' };
  expect(NutritionService.logFoods).toHaveBeenLastCalledWith([
    { ...common, foodId: 'oats', amount: 50 },
    { ...common, foodId: 'milk', amount: 1, portionId: 'cup' },
  ]);
  expect(result).toBe(logged);
});
