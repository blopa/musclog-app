import { database } from '@/database/database-instance';
import type { CnfProduct } from '@/utils/cnf/cnfTypes';
import { resolveExternalFoodSource } from '@/utils/externalFoodProduct';
import { deleteFoodImage } from '@/utils/foodImageFiles';
import { getProductName } from '@/utils/productName';

import { FoodMealTrackingActionService } from '../FoodMealTrackingActionService';
import { FoodService } from '../FoodService';
import { NutritionService } from '../NutritionService';

jest.mock('@/database/database-instance', () => ({
  database: {
    write: jest.fn(async (callback: () => unknown) => callback()),
  },
}));
jest.mock('@/utils/foodImageFiles', () => ({
  ...jest.requireActual('@/utils/foodImageFiles'),
  deleteFoodImage: jest.fn(async () => undefined),
}));
jest.mock('../FoodService', () => ({
  FoodService: {
    getFoodById: jest.fn(),
    getFoodByBarcode: jest.fn(),
    getFoodByExternalId: jest.fn(),
    createFromCnfProduct: jest.fn(),
    createFromV3Product: jest.fn(),
    createFromUSDAProduct: jest.fn(),
    createFromMusclogProduct: jest.fn(),
    createFromAiLabel: jest.fn(),
    updateFood: jest.fn(),
  },
}));
jest.mock('../MealService', () => ({ MealService: {} }));
jest.mock('../NutritionService', () => ({
  NutritionService: { updateNutritionLog: jest.fn(), logFoods: jest.fn() },
}));
jest.mock('@/utils/externalFoodProduct', () => ({
  resolveExternalFoodSource: jest.fn(() => 'cnf'),
}));
jest.mock('@/utils/openFoodFactsMapper', () => ({
  ...jest.requireActual('@/utils/openFoodFactsMapper'),
  extractLabelsFromOFFProduct: jest.fn(),
}));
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
      isFavorite: false,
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
      null,
      undefined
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
      cnfAppleProduct,
      expect.objectContaining({ micros: expect.objectContaining({ sugar: 5 }) }),
      null,
      expect.objectContaining({ name: 'My apple' })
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

function externalInput(overrides: {
  productFromSearch?: any;
  barcode?: string | null;
  editedOverrides?: any;
  isFavorite?: boolean;
}) {
  return {
    productDetails: null,
    refetchedProductDetails: null,
    productFromSearch: overrides.productFromSearch ?? { code: '5900026401650', _id: 'off-id' },
    barcode: overrides.barcode ?? null,
    matchedPortion: null,
    isFavorite: overrides.isFavorite ?? false,
    nutrition: {
      nutritionalData: cnfNutritionalData,
      effectiveMicrosPer100g: {},
      editedOverrides: overrides.editedOverrides ?? null,
    },
  };
}

describe('FoodMealTrackingActionService external product deduplication', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getProductName as jest.Mock).mockReturnValue({ name: 'Fallback Name', found: true });
    (FoodService.getFoodByBarcode as jest.Mock).mockResolvedValue(null);
    (FoodService.getFoodByExternalId as jest.Mock).mockResolvedValue(null);
  });

  it('reuses an existing openfood food matched by barcode and toggles favorite when requested', async () => {
    const existing = { id: 'food-off', isFavorite: false, toggleFavorite: jest.fn() };
    (resolveExternalFoodSource as jest.Mock).mockReturnValue('openfood');
    (FoodService.getFoodByBarcode as jest.Mock).mockResolvedValue(existing);

    const result = await FoodMealTrackingActionService.createFoodFromExternalProduct(
      externalInput({
        productFromSearch: { code: '5900026401650', _id: 'off-1' },
        isFavorite: true,
      })
    );

    expect(result).toBe(existing);
    expect(FoodService.getFoodByBarcode).toHaveBeenCalledWith('5900026401650');
    expect(FoodService.getFoodByExternalId).not.toHaveBeenCalled();
    expect(existing.toggleFavorite).toHaveBeenCalledTimes(1);
    expect(FoodService.createFromV3Product).not.toHaveBeenCalled();
  });

  it('falls back to openfood _id when barcode lookup finds nothing', async () => {
    const existing = { id: 'food-off-id', isFavorite: true, toggleFavorite: jest.fn() };
    (resolveExternalFoodSource as jest.Mock).mockReturnValue('openfood');
    (FoodService.getFoodByExternalId as jest.Mock).mockResolvedValue(existing);

    const result = await FoodMealTrackingActionService.createFoodFromExternalProduct(
      externalInput({
        productFromSearch: { _id: 'off-123' },
        barcode: '5900026401650',
        isFavorite: true,
      })
    );

    expect(result).toBe(existing);
    expect(FoodService.getFoodByBarcode).toHaveBeenCalledWith('5900026401650');
    expect(FoodService.getFoodByExternalId).toHaveBeenCalledWith('off-123');
    expect(existing.toggleFavorite).not.toHaveBeenCalled();
    expect(FoodService.createFromV3Product).not.toHaveBeenCalled();
  });

  it('reuses an existing usda food by fdcId or gtinUpc/barcode', async () => {
    const existingByFdc = { id: 'food-usda-1', isFavorite: false, toggleFavorite: jest.fn() };
    (resolveExternalFoodSource as jest.Mock).mockReturnValue('usda');
    (FoodService.getFoodByExternalId as jest.Mock).mockResolvedValueOnce(existingByFdc);

    const first = await FoodMealTrackingActionService.createFoodFromExternalProduct(
      externalInput({
        productFromSearch: { fdcId: 98765, gtinUpc: '059724101869' },
        isFavorite: true,
      })
    );
    expect(first).toBe(existingByFdc);
    expect(FoodService.getFoodByExternalId).toHaveBeenCalledWith('98765');
    expect(FoodService.getFoodByBarcode).not.toHaveBeenCalled();
    expect(existingByFdc.toggleFavorite).toHaveBeenCalledTimes(1);
    expect(FoodService.createFromUSDAProduct).not.toHaveBeenCalled();

    jest.clearAllMocks();
    const existingByUpc = { id: 'food-usda-2', isFavorite: false, toggleFavorite: jest.fn() };
    (FoodService.getFoodByExternalId as jest.Mock).mockResolvedValueOnce(null);
    (FoodService.getFoodByBarcode as jest.Mock).mockResolvedValueOnce(existingByUpc);

    const second = await FoodMealTrackingActionService.createFoodFromExternalProduct(
      externalInput({
        productFromSearch: { fdcId: 98765 },
        barcode: '059724101869',
      })
    );
    expect(second).toBe(existingByUpc);
    expect(FoodService.getFoodByBarcode).toHaveBeenCalledWith('059724101869');
    expect(FoodService.createFromUSDAProduct).not.toHaveBeenCalled();
  });

  it('reuses an existing musclog food by barcode or externalId fallback', async () => {
    const existing = { id: 'food-musclog', isFavorite: false, toggleFavorite: jest.fn() };
    (resolveExternalFoodSource as jest.Mock).mockReturnValue('musclog');
    (FoodService.getFoodByBarcode as jest.Mock).mockResolvedValueOnce(null);
    (FoodService.getFoodByExternalId as jest.Mock).mockResolvedValueOnce(existing);

    const result = await FoodMealTrackingActionService.createFoodFromExternalProduct(
      externalInput({
        productFromSearch: { name: 'Whey Protein' },
        barcode: '5900026401650',
        isFavorite: true,
      })
    );

    expect(result).toBe(existing);
    expect(FoodService.getFoodByBarcode).toHaveBeenCalledWith('5900026401650');
    expect(FoodService.getFoodByExternalId).toHaveBeenCalledWith('5900026401650');
    expect(existing.toggleFavorite).toHaveBeenCalledTimes(1);
    expect(FoodService.createFromMusclogProduct).not.toHaveBeenCalled();
  });

  it('creates a new food when editedOverrides is provided', async () => {
    const created = { id: 'new-edited' };
    (resolveExternalFoodSource as jest.Mock).mockReturnValue('openfood');
    (FoodService.createFromV3Product as jest.Mock).mockResolvedValue(created);

    const result = await FoodMealTrackingActionService.createFoodFromExternalProduct(
      externalInput({
        productFromSearch: { code: '5900026401650', _id: 'off-1' },
        editedOverrides: { name: 'Custom Whey' },
      })
    );

    expect(result).toBe(created);
    expect(FoodService.getFoodByBarcode).not.toHaveBeenCalled();
    expect(FoodService.getFoodByExternalId).not.toHaveBeenCalled();
    expect(FoodService.createFromV3Product).toHaveBeenCalledTimes(1);
  });

  it('never deduplicates ai label scans onto existing foods', async () => {
    const created = { id: 'new-ai' };
    (resolveExternalFoodSource as jest.Mock).mockReturnValue('ai');
    (FoodService.createFromAiLabel as jest.Mock).mockResolvedValue(created);

    const result = await FoodMealTrackingActionService.createFoodFromExternalProduct(
      externalInput({
        productFromSearch: { product_name: 'AI Label', code: '5900026401650' },
        barcode: '5900026401650',
      })
    );

    expect(result).toBe(created);
    expect(FoodService.getFoodByBarcode).not.toHaveBeenCalled();
    expect(FoodService.getFoodByExternalId).not.toHaveBeenCalled();
    expect(FoodService.createFromAiLabel).toHaveBeenCalledTimes(1);
  });
});

describe('FoodMealTrackingActionService existingFood favorites', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (NutritionService.logFoods as jest.Mock).mockResolvedValue(undefined);
  });

  function existingFoodInput(currentFavorite: boolean, targetFavorite: boolean) {
    const food: any = {
      id: 'existing-1',
      name: 'Whey Protein',
      calories: 400,
      isFavorite: currentFavorite,
      update: jest.fn(async (mutator: (record: any) => void) => {
        mutator(food);
      }),
    };

    return {
      food,
      input: {
        target: {
          kind: 'existingFood' as const,
          food,
          localFood: food,
          productDetails: null,
          refetchedProductDetails: null,
        },
        selection: {
          selectedDate: new Date(2026, 6, 14),
          selectedTime: new Date(2026, 6, 14, 12, 30),
          selectedMeal: 'breakfast' as const,
          servingSize: 30,
          isFavorite: targetFavorite,
          mealScaleFactor: 1,
          resolvedFoodServingMode: false,
        },
        nutrition: {
          nutritionalData: cnfNutritionalData,
          effectiveMicrosPer100g: {},
          editedOverrides: null,
        },
      },
    };
  }

  it('favorites an existing food when selection.isFavorite becomes true', async () => {
    const { food, input } = existingFoodInput(false, true);

    await FoodMealTrackingActionService.trackFoodOrMeal(input);

    expect(database.write).toHaveBeenCalledTimes(1);
    expect(food.update).toHaveBeenCalledTimes(1);
    expect(food.isFavorite).toBe(true);
  });

  it('un-favorites an existing food when selection.isFavorite becomes false', async () => {
    const { food, input } = existingFoodInput(true, false);

    await FoodMealTrackingActionService.trackFoodOrMeal(input);

    expect(database.write).toHaveBeenCalledTimes(1);
    expect(food.update).toHaveBeenCalledTimes(1);
    expect(food.isFavorite).toBe(false);
  });

  it('does not write when favorite state is unchanged and there are no other edits', async () => {
    const { food, input } = existingFoodInput(true, true);

    await FoodMealTrackingActionService.trackFoodOrMeal(input);

    expect(database.write).not.toHaveBeenCalled();
    expect(food.update).not.toHaveBeenCalled();
  });
});

describe('FoodMealTrackingActionService full food identity and nutrition overrides', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getProductName as jest.Mock).mockReturnValue({ name: 'Fallback Name', found: true });
    (NutritionService.logFoods as jest.Mock).mockResolvedValue(undefined);
    (NutritionService.updateNutritionLog as jest.Mock).mockResolvedValue(undefined);
    (FoodService.getFoodById as jest.Mock).mockResolvedValue(null);
  });

  it('persists brand, imageUrl, isFavorite, carbs, and cleared null strings on existing foods and deletes replaced local photo', async () => {
    const food: any = {
      id: 'existing-full',
      name: 'Whey',
      brand: 'OldBrand',
      barcode: '111222',
      description: 'Old desc',
      imageUrl: 'file://foods/old.jpg',
      calories: 400,
      carbs: 10,
      isFavorite: false,
      update: jest.fn(async (mutator: (record: any) => void) => {
        mutator(food);
      }),
    };

    await FoodMealTrackingActionService.trackFoodOrMeal({
      target: {
        kind: 'existingFood',
        food,
        localFood: food,
        productDetails: null,
        refetchedProductDetails: null,
      },
      selection: {
        selectedDate: new Date(2026, 6, 14),
        selectedTime: new Date(2026, 6, 14, 12, 30),
        selectedMeal: 'breakfast',
        servingSize: 30,
        isFavorite: false,
        mealScaleFactor: 1,
        resolvedFoodServingMode: false,
      },
      nutrition: {
        nutritionalData: { ...cnfNutritionalData, carbs: 14.5 },
        effectiveMicrosPer100g: {},
        editedOverrides: {
          brand: 'NewBrand',
          barcode: null,
          description: null,
          imageUrl: 'file://foods/new.jpg',
          isFavorite: true,
          carbs: 14.5,
        },
      },
    });

    expect(food.brand).toBe('NewBrand');
    expect(food.barcode).toBeUndefined();
    expect(food.description).toBeUndefined();
    expect(food.imageUrl).toBe('file://foods/new.jpg');
    expect(food.isFavorite).toBe(true);
    expect(food.carbs).toBe(14.5);
    expect(deleteFoodImage).toHaveBeenCalledTimes(1);
    expect(deleteFoodImage).toHaveBeenCalledWith('file://foods/old.jpg');
  });

  it('does not delete a remote image when an existing food photo is replaced', async () => {
    const food: any = {
      id: 'existing-remote',
      name: 'Whey',
      imageUrl: 'https://cdn.example.com/old.jpg',
      calories: 400,
      isFavorite: false,
      update: jest.fn(async (mutator: (record: any) => void) => {
        mutator(food);
      }),
    };

    await FoodMealTrackingActionService.trackFoodOrMeal({
      target: {
        kind: 'existingFood',
        food,
        localFood: food,
        productDetails: null,
        refetchedProductDetails: null,
      },
      selection: {
        selectedDate: new Date(2026, 6, 14),
        selectedTime: new Date(2026, 6, 14, 12, 30),
        selectedMeal: 'breakfast',
        servingSize: 30,
        isFavorite: false,
        mealScaleFactor: 1,
        resolvedFoodServingMode: false,
      },
      nutrition: {
        nutritionalData: cnfNutritionalData,
        effectiveMicrosPer100g: {},
        editedOverrides: { imageUrl: null },
      },
    });

    expect(food.imageUrl).toBeUndefined();
    expect(deleteFoodImage).not.toHaveBeenCalled();
  });

  it('passes brand, imageUrl, isFavorite, carbs, and cleared nulls through updateFoodLog without pre-reading food', async () => {
    await FoodMealTrackingActionService.trackFoodOrMeal({
      target: {
        kind: 'foodLog',
        foodLog: {
          id: 'log-full',
          foodId: 'food-log-1',
          timezone: '+02:00',
          portionId: null,
        } as any,
      },
      selection: {
        selectedDate: new Date(2026, 6, 14),
        selectedTime: new Date(2026, 6, 14, 12, 30),
        selectedMeal: 'dinner',
        servingSize: 100,
        isFavorite: false,
        mealScaleFactor: 1,
        resolvedFoodServingMode: false,
      },
      nutrition: {
        nutritionalData: { ...cnfNutritionalData, carbs: 22.5 },
        effectiveMicrosPer100g: {},
        editedOverrides: {
          brand: 'LogBrand',
          barcode: null,
          imageUrl: null,
          isFavorite: true,
          carbs: 22.5,
        },
      },
    });

    expect(FoodService.getFoodById).not.toHaveBeenCalled();
    expect(NutritionService.updateNutritionLog).toHaveBeenCalledWith(
      'log-full',
      expect.objectContaining({
        foodEdits: {
          brand: 'LogBrand',
          barcode: null,
          imageUrl: null,
          isFavorite: true,
          carbs: 22.5,
        },
      })
    );
    expect(deleteFoodImage).not.toHaveBeenCalled();
  });

  it('forwards selection.isFavorite on foodLog update when editedOverrides is null without pre-reading food', async () => {
    await FoodMealTrackingActionService.trackFoodOrMeal({
      target: {
        kind: 'foodLog',
        foodLog: {
          id: 'log-fav',
          foodId: 'food-log-2',
          timezone: '+02:00',
          portionId: null,
        } as any,
      },
      selection: {
        selectedDate: new Date(2026, 6, 14),
        selectedTime: new Date(2026, 6, 14, 12, 30),
        selectedMeal: 'lunch',
        servingSize: 100,
        isFavorite: true,
        mealScaleFactor: 1,
        resolvedFoodServingMode: false,
      },
      nutrition: {
        nutritionalData: cnfNutritionalData,
        effectiveMicrosPer100g: {},
        editedOverrides: null,
      },
    });

    expect(FoodService.getFoodById).not.toHaveBeenCalled();
    expect(NutritionService.updateNutritionLog).toHaveBeenCalledWith(
      'log-fav',
      expect.objectContaining({ foodEdits: null, isFavorite: true })
    );
  });

  it('updates an existing external food via FoodService.updateFood and deletes replaced local image', async () => {
    const updated = { id: 'food-ext-1', imageUrl: 'file://foods/new.jpg' };
    (FoodService.updateFood as jest.Mock).mockResolvedValueOnce(updated);

    const result = await FoodMealTrackingActionService.updateExternalFood(
      { id: 'food-ext-1', imageUrl: 'file://foods/old.jpg' },
      { name: 'Updated Whey', imageUrl: 'file://foods/new.jpg' }
    );

    expect(result).toBe(updated);
    expect(FoodService.updateFood).toHaveBeenCalledWith('food-ext-1', {
      name: 'Updated Whey',
      imageUrl: 'file://foods/new.jpg',
    });
    expect(deleteFoodImage).toHaveBeenCalledTimes(1);
    expect(deleteFoodImage).toHaveBeenCalledWith('file://foods/old.jpg');
  });

  it('does not delete image in updateExternalFood when imageUrl is unchanged, remote, or omitted', async () => {
    (FoodService.updateFood as jest.Mock).mockResolvedValue({ id: 'food-ext-2' });

    await FoodMealTrackingActionService.updateExternalFood(
      { id: 'food-ext-2', imageUrl: 'file://foods/same.jpg' },
      { imageUrl: 'file://foods/same.jpg' }
    );
    await FoodMealTrackingActionService.updateExternalFood(
      { id: 'food-ext-2', imageUrl: 'https://cdn.example.com/old.jpg' },
      { imageUrl: null }
    );
    await FoodMealTrackingActionService.updateExternalFood(
      { id: 'food-ext-2', imageUrl: 'file://foods/keep.jpg' },
      { name: 'Rename only' }
    );

    expect(deleteFoodImage).not.toHaveBeenCalled();
  });

  it.each([
    {
      source: 'openfood' as const,
      method: 'createFromV3Product' as const,
      product: {
        _id: 'off-1',
        code: '5900026401650',
        brands: 'Old',
        product_name: 'Oats',
        image_url: 'https://img/old.jpg',
      },
    },
    {
      source: 'usda' as const,
      method: 'createFromUSDAProduct' as const,
      product: {
        fdcId: 123,
        description: 'Milk',
        brandOwner: 'Old',
        gtinUpc: '012345678905',
      },
    },
    {
      source: 'cnf' as const,
      method: 'createFromCnfProduct' as const,
      product: cnfAppleProduct,
    },
    {
      source: 'musclog' as const,
      method: 'createFromMusclogProduct' as const,
      product: { name: 'Kip', brand: 'Old' },
    },
    {
      source: 'ai' as const,
      method: 'createFromAiLabel' as const,
      product: { product_name: 'Label Bar', code: '999', source: 'ai' },
    },
  ])(
    'passes brand, barcode, description, imageUrl, isFavorite, and carbs overrides to FoodService.$method',
    async ({ source, method, product }) => {
      (resolveExternalFoodSource as jest.Mock).mockReturnValue(source);
      (FoodService[method] as jest.Mock).mockResolvedValue({ id: `created-${source}` });

      const overrides = {
        brand: 'EditedBrand',
        barcode: '777888999',
        description: 'Edited desc',
        imageUrl: 'file://foods/edited.jpg',
        isFavorite: true,
        carbs: 42.5,
      };

      const created = await FoodMealTrackingActionService.createFoodFromExternalProduct(
        externalInput({
          productFromSearch: product,
          barcode: '000',
          isFavorite: false,
          editedOverrides: overrides,
        })
      );

      expect(created).toEqual({ id: `created-${source}` });
      const call = (FoodService[method] as jest.Mock).mock.calls[0];
      expect(call[1]).toMatchObject({ carbs: 42.5, isFavorite: true });
      expect(call[3]).toEqual(overrides);
    }
  );

  it.each([
    { source: 'usda' as const, method: 'createFromUSDAProduct' as const, field: 'gtinUpc' },
    { source: 'openfood' as const, method: 'createFromV3Product' as const, field: 'code' },
  ])(
    'keeps the scanned barcode when an edited $source product carries none',
    async ({ source, method, field }) => {
      (resolveExternalFoodSource as jest.Mock).mockReturnValue(source);
      (FoodService[method] as jest.Mock).mockResolvedValue({ id: 'created' });

      await FoodMealTrackingActionService.createFoodFromExternalProduct(
        externalInput({
          productFromSearch: { description: 'Milk' },
          barcode: '000111',
          editedOverrides: { name: 'My milk' },
        })
      );

      expect((FoodService[method] as jest.Mock).mock.calls[0][0]).toMatchObject({
        [field]: '000111',
      });
    }
  );
});

describe('FoodMealTrackingActionService provider micronutrients', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (NutritionService.logFoods as jest.Mock).mockResolvedValue(undefined);
  });

  it.each([
    [
      'usda',
      'createFromUSDAProduct',
      { foodNutrients: [{ nutrientNumber: '301', unitName: 'MG', value: 120 }] },
    ],
    ['openfood', 'createFromV3Product', { nutriments: { calcium_100g: 0.12 } }],
  ] as const)('saves %s vitamins and minerals as MicrosData', async (source, create, product) => {
    (resolveExternalFoodSource as jest.Mock).mockReturnValue(source);
    (FoodService[create] as jest.Mock).mockResolvedValue({ id: 'new' });

    const actualExternal = jest.requireActual(
      '@/utils/externalFoodProduct'
    ) as typeof import('@/utils/externalFoodProduct');
    const parsed = actualExternal.parseProductNutritionPer100g(source, product as never);

    await FoodMealTrackingActionService.createFoodFromExternalProduct({
      productDetails: null,
      refetchedProductDetails: null,
      productFromSearch: product,
      barcode: null,
      matchedPortion: null,
      nutrition: {
        nutritionalData: parsed,
        effectiveMicrosPer100g: actualExternal.microsFromNutrition(parsed),
        editedOverrides: null,
      },
      isFavorite: false,
    });

    const { micros } = (FoodService[create] as jest.Mock).mock.calls[0][1];
    expect(Object.keys(micros)).toEqual(['calcium']);
    expect(micros.calcium).toBeCloseTo(0.12, 9);
  });
});
