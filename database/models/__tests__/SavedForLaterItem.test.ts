import SavedForLaterItem from '@/database/models/SavedForLaterItem';

jest.mock('@nozbe/watermelondb', () => ({ Model: class {} }));
jest.mock('@nozbe/watermelondb/decorators', () => ({
  field: jest.fn(() => jest.fn()),
  relation: jest.fn(() => jest.fn()),
  writer: jest.fn((_target, _property, descriptor) => descriptor),
}));
jest.mock('@/database/models/Food', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/models/FoodPortion', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/models/SavedForLaterGroup', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/encryptionHelpers', () => ({
  decryptNumber: jest.fn(async (cipher?: string) => (cipher ? Number(cipher) : 0)),
  decryptOptionalString: jest.fn(async (cipher?: string) => cipher ?? ''),
  decryptJson: jest.fn(async (cipher?: string) => (cipher ? JSON.parse(cipher) : {})),
}));

function makeItem(fields: Record<string, unknown>): SavedForLaterItem {
  return Object.assign(Object.create(SavedForLaterItem.prototype), {
    foodId: 'food-1',
    amount: 100,
    loggedFoodNameRaw: 'Protein Bar',
    loggedCaloriesRaw: '200',
    loggedProteinRaw: '20',
    loggedCarbsRaw: '22',
    loggedFatRaw: '6',
    loggedFiberRaw: '5',
    loggedMicrosRaw: JSON.stringify({ alcohol: 0 }),
    ...fields,
  });
}

describe('SavedForLaterItem.getNutrients', () => {
  it('scales per-100g snapshots by gram weight / 100', async () => {
    const item = makeItem({
      amount: 150,
      food: Promise.resolve({ nutritionBasis: 'per_100g' }),
    });

    await expect(item.getNutrients()).resolves.toEqual({
      calories: 300,
      protein: 30,
      carbs: 33,
      fat: 9,
      fiber: 7.5,
      alcohol: 0,
    });
  });

  it('scales per-100g snapshots with a mass portion by (amount * gramWeight) / 100', async () => {
    const item = makeItem({
      amount: 2,
      portionId: 'portion-50g',
      portion: Promise.resolve({ gramWeight: 50 }),
      food: Promise.resolve({ nutritionBasis: 'per_100g' }),
    });

    await expect(item.getNutrients()).resolves.toEqual({
      calories: 200,
      protein: 20,
      carbs: 22,
      fat: 6,
      fiber: 5,
      alcohol: 0,
    });
  });

  it('scales per-serving foods by item.amount instead of zeroing when portion.gramWeight is null', async () => {
    const item = makeItem({
      amount: 2,
      portionId: 'serving-portion',
      portion: Promise.resolve({ gramWeight: undefined }),
      food: Promise.resolve({ nutritionBasis: 'per_serving' }),
    });

    await expect(item.getNutrients()).resolves.toEqual({
      calories: 400,
      protein: 40,
      carbs: 44,
      fat: 12,
      fiber: 10,
      alcohol: 0,
    });
  });

  it('scales by item.amount when food is per_serving even without a portionId', async () => {
    const item = makeItem({
      amount: 3,
      food: Promise.resolve({ nutritionBasis: 'per_serving' }),
    });

    await expect(item.getNutrients()).resolves.toEqual({
      calories: 600,
      protein: 60,
      carbs: 66,
      fat: 18,
      fiber: 15,
      alcohol: 0,
    });
  });

  it('falls back to scaling by item.amount when portion has null gramWeight and food lookup fails', async () => {
    const item = makeItem({
      amount: 2,
      portionId: 'serving-portion',
      portion: Promise.resolve({ gramWeight: null }),
      food: Promise.reject(new Error('missing food')),
    });

    await expect(item.getNutrients()).resolves.toEqual({
      calories: 400,
      protein: 40,
      carbs: 44,
      fat: 12,
      fiber: 10,
      alcohol: 0,
    });
  });
});
