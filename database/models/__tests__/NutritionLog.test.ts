import { decryptJson, decryptNumber, decryptOptionalString } from '@/database/encryptionHelpers';
import NutritionLog from '@/database/models/NutritionLog';
import { handleError } from '@/utils/handleError';

jest.mock('@nozbe/watermelondb', () => ({ Model: class {} }));
jest.mock('@nozbe/watermelondb/decorators', () => ({
  field: jest.fn(() => jest.fn()),
  relation: jest.fn(() => jest.fn()),
  writer: jest.fn((_target, _property, descriptor) => descriptor),
}));
jest.mock('@/database/models/Food', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/models/FoodPortion', () => ({ __esModule: true, default: class {} }));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/encryptionHelpers', () => ({
  decryptNumber: jest.fn(async (cipher?: string) => (cipher ? Number(cipher) : 0)),
  decryptOptionalString: jest.fn(async (cipher?: string) => cipher ?? ''),
  decryptJson: jest.fn(async (cipher?: string) => (cipher ? JSON.parse(cipher) : {})),
}));

const mockDecryptNumber = decryptNumber as jest.MockedFunction<typeof decryptNumber>;

function makeLog(fields: Record<string, unknown>): NutritionLog {
  return Object.assign(Object.create(NutritionLog.prototype), {
    amount: 200,
    loggedFoodNameRaw: 'Oats',
    loggedCaloriesRaw: '380',
    loggedProteinRaw: '13',
    loggedCarbsRaw: '67',
    loggedFatRaw: '7',
    loggedFiberRaw: '10',
    loggedMicrosRaw: '',
    ...fields,
  });
}

describe('NutritionLog.getNutrients', () => {
  beforeEach(() => jest.clearAllMocks());

  it('decrypts each macro once and never the food name', async () => {
    const nutrients = await makeLog({}).getNutrients();

    expect(nutrients).toEqual({
      calories: 760,
      protein: 26,
      carbs: 134,
      fat: 14,
      fiber: 20,
      alcohol: 0,
    });
    expect(mockDecryptNumber).toHaveBeenCalledTimes(5);
    expect(decryptJson).toHaveBeenCalledTimes(1);
    expect(decryptOptionalString).not.toHaveBeenCalled();
  });

  it('never reads the current food for a snapshot that stored no micros', async () => {
    const foodGetter = jest.fn(() => Promise.resolve({ micros: { alcohol: 40 } }));
    const log = makeLog({ loggedCaloriesRaw: '0' });
    Object.defineProperty(log, 'food', { get: foodGetter });

    const nutrients = await log.getNutrients();

    expect(nutrients).toMatchObject({ calories: 0, alcohol: 0 });
    expect(foodGetter).not.toHaveBeenCalled();
  });

  it('multiplies per-serving snapshots by the serving count', async () => {
    const nutrients = await makeLog({ snapshotBasis: 'per_serving', amount: 2 }).getNutrients();

    expect(nutrients.calories).toBe(760);
    expect(nutrients.fiber).toBe(20);
    expect(mockDecryptNumber).toHaveBeenCalledTimes(5);
  });

  it('keeps reading alcohol from the logged micros', async () => {
    const nutrients = await makeLog({
      amount: 100,
      loggedMicrosRaw: JSON.stringify({ alcohol: 8 }),
    }).getNutrients();

    expect(nutrients.alcohol).toBe(8);
  });

  it('clamps negative logged values to zero', async () => {
    const nutrients = await makeLog({ amount: 100, loggedFiberRaw: '-3' }).getNutrients();

    expect(nutrients.fiber).toBe(0);
  });

  it('falls back to the food when the snapshot is not usable', async () => {
    mockDecryptNumber.mockResolvedValueOnce(Number.NaN);
    const food = {
      resolvedNutritionBasis: 'per_100g',
      micros: {},
      getNutrientsForAmount: jest.fn(() => ({
        calories: 50,
        protein: 1,
        carbs: 2,
        fat: 3,
        fiber: 4,
      })),
    };

    const nutrients = await makeLog({ food: Promise.resolve(food) }).getNutrients();

    expect(food.getNutrientsForAmount).toHaveBeenCalledWith(200);
    expect(nutrients).toEqual({ calories: 50, protein: 1, carbs: 2, fat: 3, fiber: 4, alcohol: 0 });
  });
});

describe('NutritionLog.hasSnapshot', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reports a complete snapshot without decrypting the food name', async () => {
    await expect(makeLog({}).hasSnapshot()).resolves.toBe(true);
    expect(decryptOptionalString).not.toHaveBeenCalled();
  });

  it('reports an unusable snapshot', async () => {
    mockDecryptNumber.mockResolvedValueOnce(Number.NaN);
    await expect(makeLog({}).hasSnapshot()).resolves.toBe(false);
  });
});

describe('NutritionLog.getMacroGrams', () => {
  beforeEach(() => jest.clearAllMocks());

  it('decrypts only protein, carbs and fat', async () => {
    await makeLog({}).getMacroGrams();

    expect(mockDecryptNumber).toHaveBeenCalledTimes(3);
    expect(decryptJson).not.toHaveBeenCalled();
    expect(decryptOptionalString).not.toHaveBeenCalled();
  });

  it('agrees with getNutrients for a per-100g snapshot', async () => {
    const log = makeLog({ amount: 150 });
    const { protein, carbs, fat } = await log.getNutrients();

    expect(await log.getMacroGrams()).toEqual({ protein, carbs, fat });
  });

  it('agrees with getNutrients for a per-serving snapshot', async () => {
    const log = makeLog({ snapshotBasis: 'per_serving', amount: 2 });
    const { protein, carbs, fat } = await log.getNutrients();

    expect(await log.getMacroGrams()).toEqual({ protein, carbs, fat });
    expect(protein).toBe(26);
  });

  it('scales a portion by its gram weight', async () => {
    const log = makeLog({
      amount: 2,
      portionId: 'p',
      portion: Promise.resolve({ gramWeight: 50 }),
    });

    expect(await log.getMacroGrams()).toEqual({ protein: 13, carbs: 67, fat: 7 });
  });

  it('clamps negative logged values to zero', async () => {
    const macros = await makeLog({ amount: 100, loggedProteinRaw: '-3' }).getMacroGrams();

    expect(macros.protein).toBe(0);
  });
});

describe('NutritionLog.getGramWeight and fallbackPortion', () => {
  beforeEach(() => jest.clearAllMocks());

  it('uses fallbackPortion without accessing the portion relation', async () => {
    const portionGetter = jest.fn(() => Promise.resolve({ gramWeight: 999 }));
    const log = makeLog({ amount: 3, portionId: 'portion-1' });
    Object.defineProperty(log, 'portion', { get: portionGetter });

    const grams = await log.getGramWeight({ gramWeight: 40 } as never);

    expect(grams).toBe(120);
    expect(portionGetter).not.toHaveBeenCalled();
  });

  it('treats explicit null fallbackPortion as missing without querying the portion relation', async () => {
    const portionGetter = jest.fn(() => Promise.resolve({ gramWeight: 50 }));
    const log = makeLog({ amount: 75, portionId: 'portion-1' });
    Object.defineProperty(log, 'portion', { get: portionGetter });

    const grams = await log.getGramWeight(null);

    expect(grams).toBe(75);
    expect(portionGetter).not.toHaveBeenCalled();
  });
});

describe('NutritionLog.getConsumedMicros', () => {
  beforeEach(() => jest.clearAllMocks());

  it('delegates to single-pass decryption and scales snapshot micros without decrypting food name', async () => {
    const log = makeLog({
      amount: 2,
      portionId: 'portion-scoop',
      loggedMicrosRaw: JSON.stringify({ potassium: 0.3, sodium: 0.1 }),
    });
    const portionGetter = jest.fn();
    Object.defineProperty(log, 'portion', { get: portionGetter });

    const micros = await log.getConsumedMicros(undefined, { gramWeight: 50 } as never);

    expect(micros).toEqual({ potassium: 0.3, sodium: 0.1 });
    expect(mockDecryptNumber).toHaveBeenCalledTimes(5);
    expect(decryptJson).toHaveBeenCalledTimes(1);
    expect(decryptOptionalString).not.toHaveBeenCalled();
    expect(portionGetter).not.toHaveBeenCalled();
  });

  it('shows the current food micros for a snapshot that stored none, and only there', async () => {
    const log = makeLog({ loggedCaloriesRaw: '0' });

    const consumed = await log.getNutrientsAndMicros({ micros: { alcohol: 40 } } as never, null);

    expect(consumed).toMatchObject({
      calories: 0,
      alcohol: 0,
      micros: { alcohol: 80 },
    });
  });

  it('returns nothing and reports when neither a snapshot nor a food can be read', async () => {
    mockDecryptNumber.mockResolvedValueOnce(Number.NaN);
    const log = makeLog({});
    Object.defineProperty(log, 'food', { get: () => Promise.reject(new Error('gone')) });

    expect(await log.getConsumedMicros()).toEqual({});
    expect(handleError).toHaveBeenCalledWith(expect.any(Error), expect.any(String));
  });

  it('scales per-serving snapshot micros and falls back to fallbackFood when snapshot is incomplete', async () => {
    const servingLog = makeLog({
      snapshotBasis: 'per_serving',
      amount: 3,
      loggedMicrosRaw: JSON.stringify({ iron: 0.002 }),
    });
    expect(await servingLog.getConsumedMicros()).toEqual({ iron: 0.006 });

    mockDecryptNumber.mockResolvedValueOnce(Number.NaN);
    const fallbackFood = {
      resolvedNutritionBasis: 'per_100g',
      micros: { calcium: 0.12, potassium: 0.2 },
      getNutrientsForAmount: jest.fn(() => ({
        calories: 100,
        protein: 5,
        carbs: 10,
        fat: 2,
        fiber: 1,
      })),
    };
    const noSnapLog = makeLog({ amount: 250 });
    expect(await noSnapLog.getConsumedMicros(fallbackFood as never, null)).toEqual({
      calcium: 0.3,
      potassium: 0.5,
    });
  });
});

describe('NutritionLog.getConsumedMicros unstated zeros', () => {
  beforeEach(() => jest.clearAllMocks());

  const allZero = { sugar: 0, saturatedFat: 0, sodium: 0, potassium: 0 };

  it.each([
    ['an imported food', { source: 'usda' }, { potassium: 0 }],
    ['an AI estimate', { source: 'user', isAiGenerated: true }, { potassium: 0 }],
    [
      'an imported food that states some of them as zero',
      { source: 'openfood', micros: { sugar: 0, saturatedFat: 2, sodium: 0 } },
      { sugar: 0, sodium: 0, potassium: 0 },
    ],
    ['a Canadian Nutrient File food', { source: 'cnf' }, allZero],
    ['a foundation food', { source: 'foundation' }, allZero],
    ['a food the person typed', { source: 'user' }, allZero],
  ])('reads the stored zeros of %s', async (_, food, expected) => {
    const log = makeLog({ amount: 100, loggedMicrosRaw: JSON.stringify(allZero) });

    expect(await log.getConsumedMicros(food as never)).toEqual(expected);
  });
});
