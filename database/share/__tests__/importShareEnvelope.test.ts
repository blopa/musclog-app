import {
  createdColumn,
  createdId,
  envelope,
  foodEnvelope,
  isInsideWrite,
  mockDatabase,
  mockUnsafeResetDatabase,
  storedFood,
  storedPortion,
  wire,
} from './importShareEnvelopeHarness';
import { importShareEnvelope } from '@/database/share/importShareEnvelope';
import {
  deleteFoodImage,
  deleteMealImage,
  saveBase64ImageToFile,
  saveBase64MealImage,
} from '@/utils/file';
import type { NutritionDayShareEnvelope, ShareRow } from '@/utils/share/shareEnvelope';

describe('importShareEnvelope', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (mockDatabase.batch as jest.Mock).mockImplementation(async () => {
      expect(isInsideWrite()).toBe(true);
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

  it('does not reuse a generic foundation food for a branded food with the same external id', async () => {
    const { created } = wire({
      foods: [
        storedFood({
          barcode: null,
          external_id: 'external-1',
          name: 'Generic corn',
          protein: 1,
          source: 'foundation',
        }),
      ],
    });
    const branded = envelope();
    branded.records.foods[0].source = 'usda';

    const result = await importShareEnvelope({ envelope: branded });

    expect(created.foods).toHaveLength(1);
    expect(result.reused.filter((item) => item.table === 'foods')).toHaveLength(0);
  });

  it('reuses a generic foundation food for an incoming generic food with the same external id', async () => {
    const { created } = wire({
      foods: [
        storedFood({
          barcode: null,
          external_id: 'external-1',
          name: 'Generic corn',
          protein: 1,
          source: 'foundation',
        }),
      ],
    });
    const generic = envelope();
    generic.records.foods[0].source = 'foundation';
    delete generic.records.foods[0].barcode;

    const result = await importShareEnvelope({ envelope: generic });

    expect(created.foods).toBeUndefined();
    expect(result.reused).toContainEqual({
      localId: 'local-food',
      sourceId: 'sender-food',
      table: 'foods',
    });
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
      expect(isInsideWrite()).toBe(true);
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

  it('replaces the window the sender shared when their day starts later', async () => {
    const hour = 3_600_000;
    const midnight = DAY_MS - 12 * hour;
    const previousNight = storedLog({ date: midnight + hour, id: 'local-previous-night' });
    const followingNight = storedLog({ date: midnight + 25 * hour, id: 'local-following-night' });
    wire({ foods: [storedFood()], nutrition_logs: [previousNight, followingNight] });
    const envelope = dayEnvelope([{ date: midnight + 14 * hour }]);
    envelope.summary.dayStartMinutes = 6 * 60;

    const result = await importShareEnvelope({ dayMode: 'replace', envelope });

    expect(previousNight.prepareUpdate).not.toHaveBeenCalled();
    expect(followingNight.prepareUpdate).toHaveBeenCalledTimes(1);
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

  it('reuses a local food that the receiver already has when the meal names it', async () => {
    const { created } = wire();
    const shared = envelope();
    shared.records.foods.push({
      calories: 100,
      carbs: 2,
      fat: 3,
      fiber: 0,
      id: 'local-food',
      name: 'Mine',
      nutrition_basis: 'per_100g',
      protein: 1,
    } as (typeof shared.records.foods)[number]);
    shared.records.meal_foods = [
      { ...shared.records.meal_foods[0], food_id: 'local-food', id: 'sender-mf-local' },
    ] as typeof shared.records.meal_foods;

    const result = await importShareEnvelope({ envelope: shared, localFoodIds: ['local-food'] });

    expect(created.foods?.some((record) => record._raw.name === 'Mine')).toBe(false);
    expect(createdColumn(created.meal_foods, 'food_id', created.meal_foods.length - 1)).toBe(
      'local-food'
    );
    expect(result.reused).toContainEqual({
      table: 'foods',
      sourceId: 'local-food',
      localId: 'local-food',
    });
  });

  it('imports a meal food as a new food when the receiver did not pick it', async () => {
    const { created } = wire();
    const shared = envelope();
    shared.records.foods.push({
      calories: 100,
      carbs: 2,
      fat: 3,
      fiber: 0,
      id: 'local-food',
      name: 'Mine',
      nutrition_basis: 'per_100g',
      protein: 1,
    } as (typeof shared.records.foods)[number]);

    const result = await importShareEnvelope({ envelope: shared });

    expect(created.foods?.some((record) => record._raw.name === 'Mine')).toBe(true);
    expect(result.reused.filter((item) => item.table === 'foods')).toHaveLength(0);
  });
});
