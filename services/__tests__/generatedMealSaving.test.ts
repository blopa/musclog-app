import { saveGeneratedMeal } from '@/services/generatedMealSaving';

const mockCreateFood = jest.fn();
const mockCreateMeal = jest.fn();
const mockDeleteImage = jest.fn();

jest.mock('@/database/services/FoodService', () => ({
  FoodService: { createCustomFood: (...args: unknown[]) => mockCreateFood(...args) },
}));
jest.mock('@/database/services/MealService', () => ({
  MealService: { createMealFromFoods: (...args: unknown[]) => mockCreateMeal(...args) },
}));
const mockEstimateLater = jest.fn();
jest.mock('@/services/nutrientFollowUp', () => ({
  estimateNutrientsLater: (...args: unknown[]) => mockEstimateLater(...args),
}));
jest.mock('@/utils/file', () => ({
  copyImageToDocumentDirectory: async (uri: string) => `saved:${uri}`,
  deleteFoodImage: (uri: string) => mockDeleteImage(uri),
}));

const known = { name: 'Rice', foodId: 'f1', grams: 150, kcal: 0, protein: 0, carbs: 0, fat: 0 };
const estimated = { name: 'Sauce', grams: 50, kcal: 60, protein: 1, carbs: 5, fat: 4, fiber: 1 };

describe('saveGeneratedMeal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateFood.mockResolvedValue({ id: 'new-food' });
  });

  it('creates a food only for an ingredient the phone does not have', async () => {
    await saveGeneratedMeal({
      name: 'Bowl',
      description: 'a bowl',
      ingredients: [known, estimated],
      photoUri: 'photo-1',
    });

    expect(mockCreateFood).toHaveBeenCalledTimes(1);
    expect(mockCreateFood).toHaveBeenCalledWith(
      'Sauce',
      { calories: 120, protein: 2, carbs: 12, fat: 8, fiber: 2 },
      undefined,
      undefined,
      undefined,
      undefined,
      { isAiGenerated: true }
    );
    expect(mockEstimateLater).toHaveBeenCalledWith([{ foodId: 'f1' }, { foodId: 'new-food' }]);
    expect(mockCreateMeal).toHaveBeenCalledWith(
      'Bowl',
      [
        { foodId: 'f1', amount: 150 },
        { foodId: 'new-food', amount: 50 },
      ],
      'a bowl',
      true,
      undefined,
      { imageUrl: 'saved:photo-1' }
    );
  });

  it('forwards enteredUnit, enteredAmount and gramsPerMl for both existing and estimated ingredients', async () => {
    await saveGeneratedMeal({
      name: 'Porridge',
      description: '',
      ingredients: [
        {
          ...known,
          grams: 240,
          volume: { enteredUnit: 'cup', enteredAmount: 1, gramsPerMl: 1.03 },
        },
        {
          ...estimated,
          grams: 15,
          volume: { enteredUnit: 'tbsp', enteredAmount: 1, gramsPerMl: 1.42 },
        },
      ],
    });

    expect(mockCreateMeal).toHaveBeenCalledWith(
      'Porridge',
      [
        {
          foodId: 'f1',
          amount: 240,
          volume: { enteredUnit: 'cup', enteredAmount: 1, gramsPerMl: 1.03 },
        },
        {
          foodId: 'new-food',
          amount: 15,
          volume: { enteredUnit: 'tbsp', enteredAmount: 1, gramsPerMl: 1.42 },
        },
      ],
      '',
      true,
      undefined,
      { imageUrl: undefined }
    );
  });

  it('saves the extra nutrients of an estimated ingredient on its food', async () => {
    const microsPer100g = { sodium: 0.9, sugar: 6 };
    await saveGeneratedMeal({
      name: 'Bowl',
      description: '',
      ingredients: [{ ...estimated, microsPer100g }],
    });

    expect(mockCreateFood).toHaveBeenCalledWith(
      'Sauce',
      expect.objectContaining({ micros: microsPer100g }),
      undefined,
      undefined,
      undefined,
      undefined,
      { isAiGenerated: true }
    );
  });

  it('removes the copied photo when the meal cannot be written', async () => {
    mockCreateMeal.mockRejectedValue(new Error('full'));

    await expect(
      saveGeneratedMeal({ name: 'Bowl', description: '', ingredients: [known], photoUri: 'p' })
    ).rejects.toThrow('full');
    expect(mockDeleteImage).toHaveBeenCalledWith('saved:p');
  });
});
