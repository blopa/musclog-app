import { database } from '@/database/database-instance';
import type { FoodShareEnvelope, MealShareEnvelope, ShareRow } from '@/utils/share/shareEnvelope';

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
export const mockUnsafeResetDatabase = jest.fn();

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

export const mockDatabase = database as jest.Mocked<typeof database>;

interface EnvelopeOptions {
  image?: boolean;
  foodPortions?: ShareRow[];
  ingredientPortionId?: string;
  mealPortionId?: string;
}

export function envelope(options: EnvelopeOptions = {}): MealShareEnvelope {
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

export function foodEnvelope(options: FoodEnvelopeOptions = {}): FoodShareEnvelope {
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

export function storedFood(overrides: Record<string, unknown> = {}) {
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

export function storedPortion(overrides: Record<string, unknown> = {}) {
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

export function wire(stored: Record<string, unknown[]> = {}) {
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

export const createdId = (records: any[] | undefined, index = 0) => records?.[index]?._raw?.id;
export const createdColumn = (records: any[] | undefined, column: string, index = 0) =>
  records?.[index]?._raw?.[column];
export function isInsideWrite() {
  return mockInsideWrite;
}
