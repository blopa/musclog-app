import { database } from '@/database/database-instance';
import { importShareEnvelope } from '@/database/share/importShareEnvelope';
import {
  deleteFoodImage,
  deleteMealImage,
  saveBase64ImageToFile,
  saveBase64MealImage,
} from '@/utils/file';
import type {
  FoodShareEnvelope,
  MealShareEnvelope,
  NutritionDayShareEnvelope,
  ShareRow,
  WorkoutShareEnvelope,
} from '@/utils/share/shareEnvelope';
import { validateShareEnvelope } from '@/utils/share/shareEnvelope';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    eq: jest.fn((value: unknown) => ({ kind: 'eq', value })),
    gte: jest.fn((value: unknown) => ({ kind: 'gte', value })),
    lt: jest.fn((value: unknown) => ({ kind: 'lt', value })),
    oneOf: jest.fn((values: unknown[]) => ({ kind: 'oneOf', values })),
    where: jest.fn((field: string, value: unknown) => ({ field, value })),
  },
}));

jest.mock('@/database/encryptionHelpers', () => ({
  encryptNutritionLogSnapshot: jest.fn(async (plain: Record<string, unknown>) => ({
    loggedCalories: `enc:${plain.loggedCalories}`,
    loggedCarbs: `enc:${plain.loggedCarbs}`,
    loggedFat: `enc:${plain.loggedFat}`,
    loggedFiber: `enc:${plain.loggedFiber}`,
    loggedFoodName: `enc:${plain.loggedFoodName ?? ''}`,
    loggedMicrosJson: 'enc:{}',
    loggedProtein: `enc:${plain.loggedProtein}`,
  })),
  readPlainNutritionLogSnapshotRow: jest.fn((row: Record<string, unknown>) => ({
    loggedCalories: Number(row.logged_calories ?? 0),
    loggedCarbs: Number(row.logged_carbs ?? 0),
    loggedFat: Number(row.logged_fat ?? 0),
    loggedFiber: Number(row.logged_fiber ?? 0),
    loggedFoodName: row.logged_food_name,
    loggedProtein: Number(row.logged_protein ?? 0),
  })),
}));

let mockInsideWrite = false;
const mockUnsafeResetDatabase = jest.fn();

jest.mock('@/database/database-instance', () => ({
  database: {
    batch: jest.fn(async () => undefined),
    get: jest.fn(),
    unsafeResetDatabase: mockUnsafeResetDatabase,
    write: jest.fn(async (callback: () => unknown) => {
      mockInsideWrite = true;
      try {
        return await callback();
      } finally {
        mockInsideWrite = false;
      }
    }),
  },
}));

jest.mock('@/utils/file', () => ({
  deleteFoodImage: jest.fn(async () => undefined),
  deleteMealImage: jest.fn(async () => undefined),
  saveBase64ImageToFile: jest.fn(async () => 'file:///food_images/imported.jpg'),
  saveBase64MealImage: jest.fn(async () => 'file:///meals/imported.jpg'),
}));

const mockDatabase = database as jest.Mocked<typeof database>;

interface EnvelopeOptions {
  image?: boolean;
  foodPortions?: ShareRow[];
  ingredientPortionId?: string;
  mealPortionId?: string;
}

function envelope(options: EnvelopeOptions = {}): MealShareEnvelope {
  return {
    _musclogShare: 1,
    assets: options.image
      ? { mealImage: { base64: 'AQIDBA==', height: 1, mime: 'image/jpeg', width: 1 } }
      : undefined,
    createdAtMs: 1,
    kind: 'meal',
    kindVersion: 1,
    records: {
      food_food_portions: [],
      food_portions: options.foodPortions ?? [],
      foods: [
        {
          barcode: '123',
          calories: 100,
          carbs: 10,
          external_id: 'external-1',
          fat: 3,
          fiber: 1,
          id: 'sender-food',
          name: 'Shared food',
          nutrition_basis: 'per_100g',
          protein: 5,
        },
      ],
      meal_food_portions: options.mealPortionId
        ? [
            {
              food_portion_id: options.mealPortionId,
              id: 'sender-mfp',
              is_default: true,
              meal_id: 'sender-meal',
            },
          ]
        : [],
      meal_foods: [
        {
          amount: 100,
          food_id: 'sender-food',
          id: 'sender-mf',
          meal_id: 'sender-meal',
          ...(options.ingredientPortionId
            ? { portion_id: options.ingredientPortionId }
            : undefined),
        },
      ],
      meals: [
        {
          id: 'sender-meal',
          image_url: options.image ? 'share-asset:mealImage' : undefined,
          name: 'Shared meal',
        },
      ],
    },
    rootId: 'sender-meal',
    rootTable: 'meals',
    summary: {
      hasImage: Boolean(options.image),
      ingredients: [{ amount: 100, calories: 100, name: 'Shared food', unit: 'g' }],
      name: 'Shared meal',
      nutritionBasis: 'per_recipe',
      totals: { calories: 100, carbs: 10, fat: 3, fiber: 1, protein: 5 },
    },
  };
}

interface FoodEnvelopeOptions {
  image?: boolean;
  ownedPortion?: boolean;
}

function foodEnvelope(options: FoodEnvelopeOptions = {}): FoodShareEnvelope {
  return {
    _musclogShare: 1,
    assets: options.image
      ? { foodImage: { base64: 'AQIDBA==', height: 1, mime: 'image/jpeg', width: 1 } }
      : undefined,
    createdAtMs: 1,
    kind: 'food',
    kindVersion: 1,
    records: {
      food_food_portions: [
        {
          food_id: 'sender-food',
          food_portion_id: 'sender-portion',
          id: 'sender-link',
          is_default: true,
        },
      ],
      food_portions: [
        {
          gram_weight: 50,
          id: 'sender-portion',
          kind: 'mass',
          name: 'Scoop',
          scope: options.ownedPortion ? 'private' : 'global',
          source: 'basic',
          ...(options.ownedPortion ? { owner_id: 'sender-food', owner_type: 'food' } : undefined),
        },
      ],
      foods: [
        {
          barcode: '123',
          calories: 100,
          carbs: 10,
          external_id: 'external-1',
          fat: 3,
          fiber: 1,
          id: 'sender-food',
          image_url: options.image ? 'share-asset:foodImage' : undefined,
          name: 'Shared food',
          nutrition_basis: 'per_100g',
          protein: 5,
        },
      ],
    },
    rootId: 'sender-food',
    rootTable: 'foods',
    summary: {
      hasImage: Boolean(options.image),
      name: 'Shared food',
      nutrients: { calories: 100, carbs: 10, fat: 3, fiber: 1, protein: 5 },
      nutritionBasis: 'per_100g',
      portions: [{ gramWeight: 50, isDefault: true, name: 'Scoop' }],
    },
  };
}

function storedFood(overrides: Record<string, unknown> = {}) {
  const columns = {
    barcode: '123',
    brand: null,
    calories: 100,
    carbs: 10,
    deleted_at: null,
    external_id: 'external-1',
    fat: 3,
    fiber: 1,
    id: 'local-food',
    name: 'Shared food',
    nutrition_basis: 'per_100g',
    protein: 5,
    ...overrides,
  };
  return {
    ...columns,
    brand: columns.brand ?? undefined,
    externalId: columns.external_id ?? undefined,
    resolvedNutritionBasis: columns.nutrition_basis,
  };
}

function storedPortion(overrides: Record<string, unknown> = {}) {
  const columns = {
    deleted_at: null,
    gram_weight: 50,
    id: 'local-portion',
    kind: 'mass',
    name: 'Scoop',
    owner_id: null,
    owner_type: null,
    scope: 'global',
    source: 'basic',
    ...overrides,
  };
  return {
    ...columns,
    gramWeight: columns.gram_weight ?? undefined,
    ownerId: columns.owner_id ?? undefined,
    ownerType: columns.owner_type ?? undefined,
    resolvedKind: columns.kind === 'named' ? 'named' : 'mass',
    resolvedScope: columns.scope === 'private' ? 'private' : 'global',
    resolvedSource: columns.source === 'custom' ? 'custom' : 'basic',
  };
}

function matchesClauses(record: Record<string, unknown>, clauses: any[]): boolean {
  return clauses.every(({ field, value }) => {
    if (value?.kind === 'oneOf') {
      return value.values.includes(record[field] ?? null);
    }
    if (value?.kind === 'gte') {
      return Number(record[field]) >= Number(value.value);
    }
    if (value?.kind === 'lt') {
      return Number(record[field]) < Number(value.value);
    }
    const expected = value?.kind === 'eq' ? value.value : value;
    return (record[field] ?? null) === (expected ?? null);
  });
}

function wire(stored: Record<string, unknown[]> = {}) {
  const created: Record<string, any[]> = {};
  const queriedTables: string[] = [];
  mockDatabase.get.mockImplementation(((table: string) => ({
    prepareCreateFromDirtyRaw: (raw: Record<string, unknown>) => {
      const record = { _raw: { ...raw }, table };
      (created[table] ??= []).push(record);
      return record;
    },
    query: (...clauses: any[]) => {
      queriedTables.push(table);
      const rows = (stored as Record<string, unknown[]>)[table] ?? [];
      return {
        fetch: jest
          .fn()
          .mockResolvedValue(rows.filter((row) => matchesClauses(row as any, clauses))),
      };
    },
  })) as any);
  return { created, queriedTables };
}

const createdId = (records: any[] | undefined, index = 0) => records?.[index]?._raw?.id;
const createdColumn = (records: any[] | undefined, column: string, index = 0) =>
  records?.[index]?._raw?.[column];

describe('importShareEnvelope', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (mockDatabase.batch as jest.Mock).mockImplementation(async () => {
      expect(mockInsideWrite).toBe(true);
    });
  });

  it('dedupes an external-id match and performs one non-destructive write', async () => {
    const { created } = wire({ foods: [storedFood()] });
    const result = await importShareEnvelope({ envelope: envelope() });

    expect(mockDatabase.write).toHaveBeenCalledTimes(1);
    expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    expect(mockUnsafeResetDatabase).not.toHaveBeenCalled();
    expect(created.foods).toBeUndefined();
    expect(result.reused).toContainEqual({
      localId: 'local-food',
      sourceId: 'sender-food',
      table: 'foods',
    });
  });

  it('resolves many foods with one bounded query per populated identity field', async () => {
    const shared = envelope();
    shared.records.foods = Array.from({ length: 20 }, (_, index) => ({
      ...shared.records.foods[0],
      barcode: undefined,
      external_id: `external-${index}`,
      id: `sender-food-${index}`,
      name: `Shared food ${index}`,
    }));
    shared.records.meal_foods = [];
    const { queriedTables } = wire({
      foods: Array.from({ length: 20 }, (_, index) =>
        storedFood({
          barcode: null,
          external_id: `external-${index}`,
          id: `local-food-${index}`,
          name: `Shared food ${index}`,
        })
      ),
    });

    const result = await importShareEnvelope({ envelope: shared });

    expect(result.reused.filter((item) => item.table === 'foods')).toHaveLength(20);
    expect(queriedTables.filter((table) => table === 'foods')).toHaveLength(2);
  });

  it('dedupes a barcode match even when no external id lines up', async () => {
    const { created } = wire({ foods: [storedFood({ external_id: 'other-external' })] });
    const result = await importShareEnvelope({ envelope: envelope() });

    expect(created.foods).toBeUndefined();
    expect(result.reused).toContainEqual({
      localId: 'local-food',
      sourceId: 'sender-food',
      table: 'foods',
    });
  });

  it('dedupes on exact name and macros when there is no barcode or external id', async () => {
    const { created } = wire({
      foods: [storedFood({ barcode: null, external_id: null })],
    });
    const bare = envelope();
    delete bare.records.foods[0].barcode;
    delete bare.records.foods[0].external_id;

    const result = await importShareEnvelope({ envelope: bare });

    expect(created.foods).toBeUndefined();
    expect(result.reused).toContainEqual({
      localId: 'local-food',
      sourceId: 'sender-food',
      table: 'foods',
    });
  });

  it('falls through to name and macros when the incoming barcode matches nothing', async () => {
    const { created } = wire({
      foods: [storedFood({ barcode: null, external_id: null })],
    });
    const result = await importShareEnvelope({ envelope: envelope() });

    expect(created.foods).toBeUndefined();
    expect(result.reused).toContainEqual({
      localId: 'local-food',
      sourceId: 'sender-food',
      table: 'foods',
    });
  });

  it('never reuses a same-named food whose macros differ', async () => {
    const { created } = wire({
      foods: [storedFood({ barcode: null, external_id: null, protein: 6 })],
    });
    const bare = envelope();
    delete bare.records.foods[0].barcode;
    delete bare.records.foods[0].external_id;

    const result = await importShareEnvelope({ envelope: bare });

    expect(created.foods).toHaveLength(1);
    expect(result.reused.filter((item) => item.table === 'foods')).toHaveLength(0);
  });

  it('never reuses a food across a nutrition-basis mismatch', async () => {
    const { created } = wire({ foods: [storedFood({ nutrition_basis: 'per_serving' })] });
    const result = await importShareEnvelope({ envelope: envelope() });

    expect(created.foods).toHaveLength(1);
    expect(result.reused.filter((item) => item.table === 'foods')).toHaveLength(0);
  });

  it('only looks for matches in the tables the kind spec marks for dedupe', async () => {
    const { created, queriedTables } = wire({ foods: [storedFood()] });
    const result = await importShareEnvelope({ envelope: envelope() });

    expect(queriedTables).toContain('foods');
    expect(queriedTables).not.toContain('meals');
    expect(queriedTables).not.toContain('meal_foods');
    expect(created.meals).toHaveLength(1);
    expect(result.reused.filter((item) => item.table === 'meals')).toHaveLength(0);
  });

  it('removes a written asset when the batch fails', async () => {
    wire();

    (mockDatabase.batch as jest.Mock).mockRejectedValueOnce(new Error('batch failed'));

    await expect(importShareEnvelope({ envelope: envelope({ image: true }) })).rejects.toThrow(
      'batch failed'
    );
    expect(saveBase64MealImage).toHaveBeenCalledTimes(1);
    expect(deleteMealImage).toHaveBeenCalledWith('file:///meals/imported.jpg');
    expect(mockDatabase.write).toHaveBeenCalledTimes(1);
    expect(mockUnsafeResetDatabase).not.toHaveBeenCalled();
  });

  it('preserves the database error when best-effort asset cleanup also fails', async () => {
    wire();
    (mockDatabase.batch as jest.Mock).mockRejectedValueOnce(new Error('batch failed'));
    (deleteMealImage as jest.Mock).mockRejectedValueOnce(new Error('cleanup failed'));

    await expect(importShareEnvelope({ envelope: envelope({ image: true }) })).rejects.toThrow(
      'batch failed'
    );
    expect(deleteMealImage).toHaveBeenCalledWith('file:///meals/imported.jpg');
  });

  describe('food share', () => {
    it('creates the food, its portions and their links when nothing matches', async () => {
      const { created } = wire();
      const result = await importShareEnvelope({ envelope: foodEnvelope() });

      expect(created.foods).toHaveLength(1);
      expect(created.food_portions).toHaveLength(1);
      expect(created.food_food_portions).toHaveLength(1);
      expect(createdColumn(created.food_food_portions, 'food_id')).toBe(createdId(created.foods));
      expect(createdColumn(created.food_food_portions, 'food_portion_id')).toBe(
        createdId(created.food_portions)
      );
      expect(result.rootId).toBe(createdId(created.foods));
    });

    it('repoints a food-private portion at the newly created food', async () => {
      const { created } = wire();
      await importShareEnvelope({ envelope: foodEnvelope({ ownedPortion: true }) });

      expect(createdColumn(created.food_portions, 'owner_id')).toBe(createdId(created.foods));
      expect(createdColumn(created.food_portions, 'owner_type')).toBe('food');
    });

    it('writes nothing when the receiver already has the food', async () => {
      const { created } = wire({ foods: [storedFood()] });
      const result = await importShareEnvelope({ envelope: foodEnvelope() });

      expect(created.foods).toBeUndefined();
      expect(created.food_portions).toBeUndefined();
      expect(created.food_food_portions).toBeUndefined();
      expect(result.rootId).toBe('local-food');
      expect(result.reused).toContainEqual({
        localId: 'local-food',
        sourceId: 'sender-food',
        table: 'foods',
      });
    });

    it('removes an incoming photo when the existing food makes it unused', async () => {
      wire({ foods: [storedFood()] });

      await importShareEnvelope({ envelope: foodEnvelope({ image: true }) });

      expect(saveBase64ImageToFile).toHaveBeenCalledTimes(1);
      expect(deleteFoodImage).toHaveBeenCalledWith('file:///food_images/imported.jpg');
    });

    it('reuses a portion the receiver already has under the same food', async () => {
      const { created } = wire({
        foods: [storedFood()],
        food_portions: [
          storedPortion({ owner_id: 'local-food', owner_type: 'food', scope: 'private' }),
        ],
      });
      const result = await importShareEnvelope({ envelope: foodEnvelope({ ownedPortion: true }) });

      expect(created.food_portions).toBeUndefined();
      expect(result.reused).toContainEqual({
        localId: 'local-portion',
        sourceId: 'sender-portion',
        table: 'food_portions',
      });
    });

    it('writes its photo to the food image store and takes it back if the batch fails', async () => {
      wire();
      await importShareEnvelope({ envelope: foodEnvelope({ image: true }) });

      expect(saveBase64ImageToFile).toHaveBeenCalledTimes(1);
      expect(saveBase64MealImage).not.toHaveBeenCalled();

      (mockDatabase.batch as jest.Mock).mockRejectedValueOnce(new Error('batch failed'));
      await expect(
        importShareEnvelope({ envelope: foodEnvelope({ image: true }) })
      ).rejects.toThrow('batch failed');
      expect(deleteFoodImage).toHaveBeenCalledWith('file:///food_images/imported.jpg');
      expect(deleteMealImage).not.toHaveBeenCalled();
    });
  });

  describe('portion dedupe', () => {
    const globalPortion = (overrides: ShareRow = {}): ShareRow => ({
      gram_weight: 50,
      id: 'sender-portion',
      kind: 'mass',
      name: 'Scoop',
      scope: 'global',
      source: 'basic',
      ...overrides,
    });

    const ownedPortion = (overrides: ShareRow = {}): ShareRow => ({
      id: 'sender-portion',
      kind: 'named',
      name: '1 serving',
      owner_id: 'sender-food',
      owner_type: 'food',
      scope: 'private',
      source: 'custom',
      ...overrides,
    });

    it('reuses a global portion with the same name and size', async () => {
      const { created } = wire({ food_portions: [storedPortion()] });
      const result = await importShareEnvelope({
        envelope: envelope({
          foodPortions: [globalPortion()],
          ingredientPortionId: 'sender-portion',
        }),
      });

      expect(created.food_portions).toBeUndefined();
      expect(result.reused).toContainEqual({
        localId: 'local-portion',
        sourceId: 'sender-portion',
        table: 'food_portions',
      });
      expect(createdColumn(created.meal_foods, 'portion_id')).toBe('local-portion');
    });

    it('reuses a portion whose source differs, so receiving the same meal twice adds nothing', async () => {
      const { created } = wire({ food_portions: [storedPortion({ source: 'custom' })] });
      const result = await importShareEnvelope({
        envelope: envelope({
          foodPortions: [globalPortion()],
          ingredientPortionId: 'sender-portion',
        }),
      });

      expect(created.food_portions).toBeUndefined();
      expect(result.reused.filter((item) => item.table === 'food_portions')).toHaveLength(1);
    });

    it.each([
      ['the size differs', { gram_weight: 60 }],
      ['the name differs', { name: 'Ladle' }],
      ['a mass portion faces a named one', { gram_weight: null, kind: 'named' }],
      ['a global portion faces a private one', { scope: 'private' }],
    ])('never reuses a global portion when %s', async (_label, overrides) => {
      const { created } = wire({ food_portions: [storedPortion(overrides)] });
      const result = await importShareEnvelope({
        envelope: envelope({
          foodPortions: [globalPortion()],
          ingredientPortionId: 'sender-portion',
        }),
      });

      expect(created.food_portions).toHaveLength(1);
      expect(result.reused.filter((item) => item.table === 'food_portions')).toHaveLength(0);
    });

    it('reuses a food-private portion when the receiver already had the owning food', async () => {
      const { created } = wire({
        foods: [storedFood()],
        food_portions: [
          storedPortion({
            gram_weight: null,
            id: 'local-serving',
            kind: 'named',
            name: '1 serving',
            owner_id: 'local-food',
            owner_type: 'food',
            scope: 'private',
            source: 'custom',
          }),
        ],
      });
      const result = await importShareEnvelope({
        envelope: envelope({
          foodPortions: [ownedPortion()],
          ingredientPortionId: 'sender-portion',
        }),
      });

      expect(created.food_portions).toBeUndefined();
      expect(result.reused).toContainEqual({
        localId: 'local-serving',
        sourceId: 'sender-portion',
        table: 'food_portions',
      });
      expect(createdColumn(created.meal_foods, 'portion_id')).toBe('local-serving');
    });

    it('never reuses an identical portion owned by a different food', async () => {
      const { created } = wire({
        foods: [storedFood()],
        food_portions: [
          storedPortion({
            gram_weight: null,
            id: 'other-foods-serving',
            kind: 'named',
            name: '1 serving',
            owner_id: 'some-other-food',
            owner_type: 'food',
            scope: 'private',
            source: 'custom',
          }),
        ],
      });
      const result = await importShareEnvelope({
        envelope: envelope({
          foodPortions: [ownedPortion()],
          ingredientPortionId: 'sender-portion',
        }),
      });

      expect(created.food_portions).toHaveLength(1);
      expect(result.reused.filter((item) => item.table === 'food_portions')).toHaveLength(0);
      expect(createdColumn(created.food_portions, 'owner_id')).toBe('local-food');
    });

    it('never reuses a food-private portion when the owning food is created fresh', async () => {
      const { created } = wire({
        food_portions: [
          storedPortion({
            gram_weight: null,
            id: 'local-serving',
            kind: 'named',
            name: '1 serving',
            owner_id: 'local-food',
            owner_type: 'food',
            scope: 'private',
            source: 'custom',
          }),
        ],
      });
      const result = await importShareEnvelope({
        envelope: envelope({
          foodPortions: [ownedPortion()],
          ingredientPortionId: 'sender-portion',
        }),
      });

      expect(result.reused.filter((item) => item.table === 'food_portions')).toHaveLength(0);
      expect(created.food_portions).toHaveLength(1);
      expect(createdColumn(created.food_portions, 'owner_id')).toBe(createdId(created.foods));
      expect(createdColumn(created.food_portions, 'owner_id')).not.toBe('local-food');
    });

    it('never reuses a meal-owned portion', async () => {
      const { created } = wire({
        foods: [storedFood()],
        food_portions: [
          storedPortion({
            gram_weight: null,
            id: 'local-bowl',
            kind: 'named',
            name: 'Bowl',
            owner_id: 'local-meal',
            owner_type: 'meal',
            scope: 'private',
            source: 'custom',
          }),
        ],
      });
      const senderBowl = ownedPortion({
        id: 'sender-bowl',
        name: 'Bowl',
        owner_id: 'sender-meal',
        owner_type: 'meal',
      });
      const result = await importShareEnvelope({
        envelope: envelope({ foodPortions: [senderBowl], mealPortionId: 'sender-bowl' }),
      });

      expect(result.reused.filter((item) => item.table === 'food_portions')).toHaveLength(0);
      expect(created.food_portions).toHaveLength(1);
      expect(createdColumn(created.food_portions, 'owner_id')).toBe(createdId(created.meals));
    });
  });
});

const DAY_MS = Date.UTC(2026, 7, 14, 12, 0, 0);

function dayEnvelope(overrides: Partial<ShareRow>[] = []): NutritionDayShareEnvelope {
  const logs =
    overrides.length > 0
      ? overrides.map((override, index) => ({
          amount: 150,
          date: DAY_MS,
          food_id: 'sender-food',
          id: `sender-log-${index}`,
          logged_calories: 100,
          logged_carbs: 10,
          logged_fat: 3,
          logged_fiber: 1,
          logged_food_name: 'Shared food',
          logged_protein: 5,
          snapshot_basis: 'per_100g',
          timezone: '+00:00',
          type: 'lunch',
          ...override,
        }))
      : [
          {
            amount: 150,
            date: DAY_MS,
            food_id: 'sender-food',
            id: 'sender-log-0',
            logged_calories: 100,
            logged_carbs: 10,
            logged_fat: 3,
            logged_fiber: 1,
            logged_food_name: 'Shared food',
            logged_protein: 5,
            snapshot_basis: 'per_100g',
            timezone: '+00:00',
            type: 'lunch',
          },
        ];

  return {
    _musclogShare: 1,
    createdAtMs: 1,
    kind: 'nutritionDay',
    kindVersion: 1,
    records: {
      food_food_portions: [],
      food_portions: [],
      foods: [
        {
          barcode: '123',
          calories: 100,
          carbs: 10,
          external_id: 'external-1',
          fat: 3,
          fiber: 1,
          id: 'sender-food',
          name: 'Shared food',
          nutrition_basis: 'per_100g',
          protein: 5,
        },
      ],
      nutrition_logs: logs,
    },
    summary: {
      dayKey: '2026-08-14',
      entries: [{ amount: 150, calories: 150, mealType: 'lunch', name: 'Shared food', unit: 'g' }],
      totals: { calories: 150, carbs: 15, fat: 4.5, fiber: 1.5, protein: 7.5 },
    },
  };
}

function storedLog(overrides: Record<string, unknown> = {}) {
  const columns = {
    date: DAY_MS,
    deleted_at: null,
    id: 'local-log',
    timezone: '+00:00',
    ...overrides,
  };
  return {
    ...columns,
    prepareUpdate: jest.fn((mutator: (record: any) => void) => {
      const record: any = { id: columns.id };
      mutator(record);
      return { table: 'nutrition_logs', update: record };
    }),
  };
}

describe('importShareEnvelope — nutritionDay', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (mockDatabase.batch as jest.Mock).mockImplementation(async () => {
      expect(mockInsideWrite).toBe(true);
    });
  });

  // Jest transforms via Babel), so a `@ts-expect-error` here would assert nothing at all.

  it('re-encrypts the plaintext snapshot with this device key before writing', async () => {
    const { created } = wire({ foods: [storedFood()] });

    await importShareEnvelope({ dayMode: 'add', envelope: dayEnvelope() });

    expect(createdColumn(created.nutrition_logs, 'logged_calories')).toBe('enc:100');
    expect(createdColumn(created.nutrition_logs, 'logged_food_name')).toBe('enc:Shared food');
  });

  it('keeps each entry on its own day and reuses the food the receiver already had', async () => {
    const { created } = wire({ foods: [storedFood()] });

    const result = await importShareEnvelope({ dayMode: 'add', envelope: dayEnvelope() });

    expect(created.foods).toBeUndefined();
    expect(createdColumn(created.nutrition_logs, 'food_id')).toBe('local-food');
    expect(createdColumn(created.nutrition_logs, 'date')).toBe(DAY_MS);
    expect(createdColumn(created.nutrition_logs, 'timezone')).toBe('+00:00');
    expect(result.replaced).toBe(0);
  });

  it('adds without touching what the day already had', async () => {
    const existing = storedLog();
    wire({ foods: [storedFood()], nutrition_logs: [existing] });

    const result = await importShareEnvelope({ dayMode: 'add', envelope: dayEnvelope() });

    expect(existing.prepareUpdate).not.toHaveBeenCalled();
    expect(result.replaced).toBe(0);
  });

  it('replaces only the days it is actually writing to', async () => {
    const sameDay = storedLog({ id: 'local-same-day' });
    const otherDay = storedLog({ date: DAY_MS - 3 * 86_400_000, id: 'local-other-day' });
    wire({ foods: [storedFood()], nutrition_logs: [sameDay, otherDay] });

    const result = await importShareEnvelope({ dayMode: 'replace', envelope: dayEnvelope() });

    expect(sameDay.prepareUpdate).toHaveBeenCalledTimes(1);
    expect(otherDay.prepareUpdate).not.toHaveBeenCalled();
    expect(result.replaced).toBe(1);
  });

  it('soft-deletes the replaced rows in the same batch as the new ones', async () => {
    const existing = storedLog();
    wire({ foods: [storedFood()], nutrition_logs: [existing] });

    await importShareEnvelope({ dayMode: 'replace', envelope: dayEnvelope() });

    expect(mockDatabase.write).toHaveBeenCalledTimes(1);
    expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    const [mutator] = existing.prepareUpdate.mock.calls[0];
    const record: any = {};
    mutator(record);
    expect(record.deletedAt).toEqual(expect.any(Number));
    expect(record.updatedAt).toEqual(expect.any(Number));
  });

  it('puts the cached rows back when the replacement batch is rejected', async () => {
    const existing: any = storedLog();
    existing._raw = { id: 'local-log', deleted_at: null };
    existing._preparedState = null;
    existing.prepareUpdate.mockImplementation((mutator: (record: any) => void) => {
      existing._raw = { ...existing._raw, deleted_at: 123 };
      existing._preparedState = 'update';
      mutator({});
      return { table: 'nutrition_logs' };
    });
    wire({ foods: [storedFood()], nutrition_logs: [existing] });
    (mockDatabase.batch as jest.Mock).mockRejectedValueOnce(new Error('batch failed'));

    await expect(
      importShareEnvelope({ dayMode: 'replace', envelope: dayEnvelope() })
    ).rejects.toThrow('batch failed');

    expect(existing._raw.deleted_at).toBeNull();
    expect(existing._preparedState).toBeNull();
  });

  it("rewrites a meal group id instead of pointing at the sender's", async () => {
    const { created } = wire({ foods: [storedFood()] });

    await importShareEnvelope({
      dayMode: 'add',
      envelope: dayEnvelope([
        { group_id: 'sender-group' },
        { group_id: 'sender-group' },
        { group_id: 'sender-other' },
      ]),
    });

    const groups = created.nutrition_logs.map((record: any) => record._raw.group_id);
    expect(groups[0]).toBe(groups[1]);
    expect(groups[2]).not.toBe(groups[0]);
    expect(groups).not.toContain('sender-group');
  });
});

function workoutPlanEnvelope(): WorkoutShareEnvelope {
  const exercise = (id: string, name: string, source: string): ShareRow => ({
    id,
    name,
    source,
    description: '',
    muscle_group: 'chest',
    equipment_type: 'barbell',
    mechanic_type: 'compound',
    load_multiplier: 1,
  });
  return {
    _musclogShare: 1,
    createdAtMs: 1,
    kind: 'workoutPlan',
    kindVersion: 1,
    rootId: 'plan',
    rootTable: 'workout_plans',
    summary: {
      name: 'Plan',
      workouts: [
        { name: 'A', exerciseCount: 3 },
        { name: 'B', exerciseCount: 1 },
      ],
    },
    records: {
      workout_plans: [{ id: 'plan', name: 'Plan', cycle_type: 'weekly' }],
      workout_plan_templates: [
        { id: 'm1', plan_id: 'plan', template_id: 'w1', position: 0, week_days_json: '[1]' },
        { id: 'm2', plan_id: 'plan', template_id: 'w2', position: 1, week_days_json: '[3]' },
      ],
      workout_templates: [
        { id: 'w1', name: 'A' },
        { id: 'w2', name: 'B' },
      ],
      workout_template_exercises: [
        {
          id: 'te1',
          template_id: 'w1',
          exercise_id: 'fx-Bench',
          exercise_order: 0,
          group_id: 'sender-group',
          progression_json: '{"type":"double"}',
        },
        {
          id: 'te2',
          template_id: 'w1',
          exercise_id: 'fx-Missing',
          exercise_order: 1,
          group_id: 'sender-group',
        },
        { id: 'te3', template_id: 'w1', exercise_id: 'custom', exercise_order: 2 },
        { id: 'te4', template_id: 'w2', exercise_id: 'fx-Bench', exercise_order: 0 },
      ],
      workout_template_sets: [
        {
          id: 'set',
          template_exercise_id: 'te1',
          target_reps: 8,
          target_weight: 42,
          set_order: 0,
          set_type: 'normal',
        },
      ],
      schedules: [
        { id: 'schedule', template_id: 'w2', day_of_week: 'Monday', reminder_time: '10:00' },
      ],
      exercises: [
        exercise('fx-Bench', 'Sender name', 'app'),
        exercise('fx-Missing', 'Missing', 'app'),
        exercise('custom', 'Same name', 'user'),
      ],
      exercise_muscles: [],
      exercise_aliases: [],
      muscles: [],
    },
  };
}

describe('importShareEnvelope — workout plan', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (mockDatabase.batch as jest.Mock).mockImplementation(async () => {
      expect(mockInsideWrite).toBe(true);
    });
  });

  it('reuses catalogue IDs and preserves all plan relationships while creating other exercises', async () => {
    const { created } = wire({
      exercises: [
        { id: 'fx-Bench', name: 'Different local name', source: 'app', deleted_at: null },
        { id: 'local-custom', name: 'Same name', source: 'user', deleted_at: null },
      ],
    });
    const incoming = validateShareEnvelope(workoutPlanEnvelope());
    const result = await importShareEnvelope({ envelope: incoming });
    expect(result.reused).toContainEqual({
      table: 'exercises',
      sourceId: 'fx-Bench',
      localId: 'fx-Bench',
    });
    expect(created.exercises).toHaveLength(2);
    const missing = created.exercises.find((r: any) => r._raw.name === 'Missing')._raw;
    const custom = created.exercises.find((r: any) => r._raw.name === 'Same name')._raw;
    expect(missing.source).toBe('user');
    expect(custom.source).toBe('user');
    expect(custom.id).not.toBe('local-custom');
    const templates = created.workout_templates.map((r: any) => r._raw);
    const memberships = created.workout_plan_templates.map((r: any) => r._raw);
    const blocks = created.workout_template_exercises.map((r: any) => r._raw);
    expect(result.rootId).toBe(createdId(created.workout_plans));
    expect(
      memberships.map((r: any) => [r.plan_id, r.template_id, r.position, r.week_days_json])
    ).toEqual([
      [result.rootId, templates[0].id, 0, '[1]'],
      [result.rootId, templates[1].id, 1, '[3]'],
    ]);
    expect(blocks.map((r: any) => [r.template_id, r.exercise_id])).toEqual([
      [templates[0].id, 'fx-Bench'],
      [templates[0].id, missing.id],
      [templates[0].id, custom.id],
      [templates[1].id, 'fx-Bench'],
    ]);
    expect(blocks[0].group_id).toBe(blocks[1].group_id);
    expect(blocks[0].group_id).not.toBe('sender-group');
    expect(blocks[0].progression_json).toBe('{"type":"double"}');
    expect(created.workout_template_sets[0]._raw).toMatchObject({
      template_exercise_id: blocks[0].id,
      target_reps: 8,
      target_weight: 42,
    });
    expect(created.schedules[0]._raw).toMatchObject({
      template_id: templates[1].id,
      day_of_week: 'Monday',
      reminder_time: '10:00',
    });
  });

  it('remembers a missing catalogue exercise and reuses it on a later receipt', async () => {
    const first = wire();
    await importShareEnvelope({ envelope: validateShareEnvelope(workoutPlanEnvelope()) });
    const copy = first.created.exercises.find((record) => record._raw.name === 'Missing')._raw;
    expect(copy.catalogue_origin_id).toBe('fx-Missing');

    const next = wire({
      exercises: [{ ...copy, catalogueOriginId: copy.catalogue_origin_id }],
    });
    const incoming = workoutPlanEnvelope();
    const result = await importShareEnvelope({ envelope: validateShareEnvelope(incoming) });
    expect(result.reused).toContainEqual({
      table: 'exercises',
      sourceId: 'fx-Missing',
      localId: copy.id,
    });
    expect(next.created.exercises.some((record) => record._raw.name === 'Missing')).toBe(false);
    expect(next.created.workout_template_exercises[1]._raw.exercise_id).toBe(copy.id);
  });

  it('matches a forwarded fallback to the installed catalogue entry and ignores deleted copies', async () => {
    const { created } = wire({
      exercises: [
        { id: 'fx-Bench', source: 'app', deleted_at: null },
        {
          id: 'copy',
          source: 'user',
          catalogue_origin_id: 'fx-Bench',
          catalogueOriginId: 'fx-Bench',
        },
        {
          id: 'deleted-copy',
          source: 'user',
          catalogue_origin_id: 'fx-Missing',
          catalogueOriginId: 'fx-Missing',
          deleted_at: 1,
        },
      ],
    });
    const incoming = workoutPlanEnvelope();
    incoming.records.exercises[0] = {
      ...incoming.records.exercises[0],
      id: 'forwarded',
      source: 'user',
      catalogue_origin_id: 'fx-Bench',
    };
    for (const row of incoming.records.workout_template_exercises) {
      if (row.exercise_id === 'fx-Bench') {
        row.exercise_id = 'forwarded';
      }
    }

    await importShareEnvelope({ envelope: validateShareEnvelope(incoming) });
    expect(created.workout_template_exercises[0]._raw.exercise_id).toBe('fx-Bench');
    expect(created.exercises.find((row) => row._raw.name === 'Missing')?._raw.id).not.toBe(
      'deleted-copy'
    );
    expect(created.exercises).toHaveLength(2);
  });

  it('creates one fallback when a plan contains both a shipped exercise and a forwarded copy', async () => {
    const { created } = wire();
    const incoming = workoutPlanEnvelope();
    incoming.records.exercises.push({
      ...incoming.records.exercises[0],
      id: 'forwarded',
      source: 'user',
      catalogue_origin_id: 'fx-Bench',
    });
    incoming.records.workout_template_exercises[3].exercise_id = 'forwarded';

    await importShareEnvelope({ envelope: validateShareEnvelope(incoming) });
    expect(created.exercises).toHaveLength(3);
    const blocks = created.workout_template_exercises;
    expect(blocks[0]._raw.exercise_id).toBe(blocks[3]._raw.exercise_id);
  });

  it('rejects a missing exercise dependency before writing', async () => {
    wire();
    const incoming = workoutPlanEnvelope();
    incoming.records.exercises = incoming.records.exercises.filter(
      (row) => row.id !== 'fx-Missing'
    );
    expect(() => validateShareEnvelope(incoming)).toThrow(
      'invalid workout_template_exercises.exercise_id reference'
    );
    expect(mockDatabase.batch).not.toHaveBeenCalled();
  });
});
