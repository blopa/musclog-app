import { Q } from '@nozbe/watermelondb';

import { findFoundationFoodExternalIds } from '@/data/foundationFoodCatalogue';
import { database } from '@/database/database-instance';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { barcodeLookupCandidates } from '@/database/barcodeQuery';
import { FoodService } from '@/database/services/FoodService';
import { getProductName } from '@/utils/openFoodFactsMapper';
import i18n from '@/lang/lang';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: unknown) => ({ field, condition })),
    eq: jest.fn((value: unknown) => ({ kind: 'eq', value })),
    lt: jest.fn((value: unknown) => ({ kind: 'lt', value })),
    like: jest.fn((value: unknown) => ({ kind: 'like', value })),
    and: jest.fn((...conditions: unknown[]) => ({ kind: 'and', conditions })),
    oneOf: jest.fn((values: unknown[]) => ({ kind: 'oneOf', values })),
    or: jest.fn((...conditions: unknown[]) => ({ kind: 'or', conditions })),
    sortBy: jest.fn((field: string, direction: string) => ({ kind: 'sortBy', field, direction })),
    skip: jest.fn((count: number) => ({ kind: 'skip', count })),
    take: jest.fn((count: number) => ({ kind: 'take', count })),
    asc: 'asc',
    desc: 'desc',
  },
}));

jest.mock('@/database/database-instance', () => ({
  database: {
    get: jest.fn(),
    write: jest.fn(async (callback: (writer: unknown) => unknown) =>
      callback({ callWriter: (fn: () => unknown) => fn() })
    ),
    batch: jest.fn(async () => undefined),
  },
}));

jest.mock('@/database/services/FoodPortionService', () => ({
  FoodPortionService: {
    createFoodPortion: jest.fn(),
    getPortionById: jest.fn(),
  },
}));

jest.mock('@/data/foundationFoodCatalogue', () => ({
  findFoundationFoodExternalIds: jest.fn(() => []),
}));

jest.mock('@/utils/openFoodFactsMapper', () => ({
  getProductName: jest.fn(() => 'Resolved product name'),
}));

const mockDatabase = database as jest.Mocked<typeof database>;
const mockPortions = FoodPortionService as jest.Mocked<typeof FoodPortionService>;
const mockFindFoundationIds = findFoundationFoodExternalIds as jest.Mock;

const IS_NULL = { kind: 'eq', value: null };

function makeCollection(
  prefix: string,
  options: { find?: unknown; rows?: unknown[]; count?: number } = {}
) {
  const created: any[] = [];
  const queryClauses: unknown[][] = [];
  const build = (callback: (r: any) => void) => {
    const record: any = { id: `${prefix}-${created.length + 1}` };
    callback(record);
    created.push(record);
    return record;
  };

  return {
    created,
    queryClauses,
    find: jest.fn().mockResolvedValue(options.find),
    create: jest.fn(build),
    prepareCreate: jest.fn(build),
    query: jest.fn((...clauses: unknown[]) => {
      queryClauses.push(clauses);
      const built: any = {
        extend: jest.fn(() => built),
        fetch: jest.fn().mockResolvedValue(options.rows ?? []),
        fetchCount: jest.fn().mockResolvedValue(options.count ?? (options.rows ?? []).length),
      };
      return built;
    }),
  };
}

type Collections = Record<string, ReturnType<typeof makeCollection>>;

function wire(
  config: Record<string, { find?: unknown; rows?: unknown[]; count?: number }> = {}
): Collections {
  const map: Collections = {};
  mockDatabase.get.mockImplementation(
    ((table: string) => (map[table] ??= makeCollection(table, config[table] ?? {}))) as any
  );
  return map;
}

function stubFood(overrides: Record<string, unknown> = {}) {
  const record: any = {
    id: 'food-1',
    name: 'Greek yogurt',
    brand: 'Fage',
    barcode: '5201054000010',
    externalId: 'off-123',
    description: 'Milk, cultures',
    imageUrl: 'https://img/yogurt.jpg',
    isAiGenerated: false,
    calories: 97,
    protein: 9,
    carbs: 4,
    fat: 5,
    fiber: 0,
    micros: { sugar: 4 },
    isFavorite: true,
    source: 'openfood',
    deletedAt: undefined,
    ...overrides,
  };
  record.update = jest.fn(async (mutator: (r: any) => void) => mutator(record));
  record.markAsDeleted = jest.fn().mockResolvedValue(undefined);
  record.toggleFavorite = jest.fn().mockResolvedValue(undefined);
  record.prepareUpdate = jest.fn((mutator: (r: any) => void) => {
    mutator(record);
    return record;
  });
  return record;
}

const BASE_MACROS = { calories: 100, protein: 10, carbs: 5, fat: 2 };

describe('FoodService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFindFoundationIds.mockReturnValue([]);
    mockPortions.createFoodPortion.mockResolvedValue({ id: 'portion-created' } as any);
    mockPortions.getPortionById.mockResolvedValue(null as any);
  });

  describe('getLiveFoodsByIds', () => {
    it('reads all the ids in one live query and keys the foods by id', async () => {
      const rows = [{ id: 'food-1' }, { id: 'food-2' }];
      const collection = makeCollection('food', { rows });
      mockDatabase.get.mockReturnValue(collection as any);

      const byId = await FoodService.getLiveFoodsByIds(['food-1', 'food-2', 'food-1']);

      expect(collection.query).toHaveBeenCalledTimes(1);
      expect(collection.queryClauses[0]).toEqual([
        { field: 'id', condition: { kind: 'oneOf', values: ['food-1', 'food-2'] } },
        { field: 'deleted_at', condition: IS_NULL },
      ]);
      expect([...byId.keys()]).toEqual(['food-1', 'food-2']);
      expect(byId.get('food-2')).toBe(rows[1]);
    });

    it('returns an empty map without querying when no ids are given', async () => {
      const collection = makeCollection('food');
      mockDatabase.get.mockReturnValue(collection as any);

      await expect(FoodService.getLiveFoodsByIds([])).resolves.toEqual(new Map());
      expect(collection.query).not.toHaveBeenCalled();
    });
  });

  describe('createCustomFood — per_100g portion resolution', () => {
    it('creates a shared 100g mass portion and links it as the default', async () => {
      const map = wire();

      await FoodService.createCustomFood('Oats', BASE_MACROS);

      expect(mockPortions.createFoodPortion).toHaveBeenCalledWith('100g', 100, undefined, 'basic', {
        kind: 'mass',
        scope: 'global',
      });
      const [link] = map.food_food_portions.created;
      expect(link).toMatchObject({
        foodId: map.foods.created[0].id,
        foodPortionId: 'portion-created',
        isDefault: true,
      });
      expect(map.foods.created[0]).toMatchObject({
        source: 'user',
        nutritionBasis: 'per_100g',
        isFavorite: false,
        isAiGenerated: false,
      });
    });

    it('converts an ounce serving to grams and names the portion generically', async () => {
      wire();

      await FoodService.createCustomFood('Steak', BASE_MACROS, undefined, 4, 'oz');

      const [name, gramWeight] = mockPortions.createFoodPortion.mock.calls[0];
      expect(name).toBe('Default');
      expect(gramWeight).toBeCloseTo(113.398, 2);
    });

    it('treats millilitres as grams 1:1', async () => {
      wire();

      await FoodService.createCustomFood('Milk', BASE_MACROS, undefined, 250, 'ml');

      expect(mockPortions.createFoodPortion.mock.calls[0][1]).toBe(250);
    });

    it('reuses a selected portion as the default rather than minting a duplicate', async () => {
      const map = wire();
      mockPortions.getPortionById.mockResolvedValue({ id: 'portion-cup', gramWeight: 240 } as any);

      await FoodService.createCustomFood('Rice', BASE_MACROS, undefined, 100, 'g', undefined, {
        selectedPortionIds: ['portion-cup'],
      });

      expect(mockPortions.createFoodPortion).not.toHaveBeenCalled();
      expect(map.food_food_portions.created).toHaveLength(1);
      expect(map.food_food_portions.created[0]).toMatchObject({
        foodPortionId: 'portion-cup',
        isDefault: true,
      });
    });

    it('falls back to a mass portion when the selected portion carries no gram weight', async () => {
      wire();
      mockPortions.getPortionById.mockResolvedValue({ id: 'portion-slice' } as any);

      await FoodService.createCustomFood('Bread', BASE_MACROS, undefined, 100, 'g', undefined, {
        selectedPortionIds: ['portion-slice'],
      });

      expect(mockPortions.createFoodPortion).toHaveBeenCalledTimes(1);
    });

    it('links the remaining selected portions as non-default without duplicating the default', async () => {
      const map = wire();
      mockPortions.getPortionById.mockResolvedValue({ id: 'portion-cup', gramWeight: 240 } as any);

      await FoodService.createCustomFood('Rice', BASE_MACROS, undefined, 100, 'g', undefined, {
        selectedPortionIds: ['portion-cup', 'portion-tbsp'],
      });

      expect(map.food_food_portions.created).toEqual([
        expect.objectContaining({ foodPortionId: 'portion-cup', isDefault: true }),
        expect.objectContaining({ foodPortionId: 'portion-tbsp', isDefault: false }),
      ]);
    });
  });

  describe('createCustomFood — per_serving', () => {
    it('creates a private named portion owned by the food instead of a shared mass portion', async () => {
      const map = wire();

      await FoodService.createCustomFood(
        'Protein bar',
        BASE_MACROS,
        undefined,
        60,
        'g',
        undefined,
        {
          nutritionBasis: 'per_serving',
          servingName: '  1 bar  ',
        }
      );

      expect(mockPortions.createFoodPortion).not.toHaveBeenCalled();
      const foodId = map.foods.created[0].id;
      expect(map.food_portions.created[0]).toMatchObject({
        name: '1 bar',
        source: 'custom',
        kind: 'named',
        scope: 'private',
        ownerType: 'food',
        ownerId: foodId,
      });
      expect(map.food_food_portions.created[0]).toMatchObject({
        foodPortionId: map.food_portions.created[0].id,
        isDefault: true,
      });
    });

    it('falls back to a generic serving name when the given one is blank', async () => {
      const map = wire();

      await FoodService.createCustomFood('Shake', BASE_MACROS, undefined, 300, 'ml', undefined, {
        nutritionBasis: 'per_serving',
        servingName: '   ',
      });

      expect(map.food_portions.created[0].name).toBe('1 serving');
    });
  });

  describe('macro normalisation', () => {
    it('clamps negative macros to zero and drops undefined micros', async () => {
      const map = wire();

      await FoodService.createCustomFood('Odd data', {
        calories: -50,
        protein: -1,
        carbs: 12,
        fat: -0.5,
        sugar: 3,
      });

      expect(map.foods.created[0]).toMatchObject({
        calories: 0,
        protein: 0,
        carbs: 12,
        fat: 0,
        fiber: 0,
        micros: { sugar: 3 },
      });
      expect(Object.keys(map.foods.created[0].micros)).toEqual(['sugar']);
    });

    it('persists optional micros, barcode, and isFavorite on createCustomFood', async () => {
      const map = wire();

      await FoodService.createCustomFood(
        'Electrolyte Drink',
        {
          calories: 20,
          protein: 0,
          carbs: 5,
          fat: 0,
          micros: { potassium: 0.4, magnesium: 0.1 },
        },
        'Hydrate',
        100,
        'g',
        undefined,
        {
          barcode: ' 123456789012 ',
          isFavorite: true,
          micros: { sodium: 0.5 },
        }
      );

      expect(map.foods.created[0]).toMatchObject({
        barcode: '123456789012',
        isFavorite: true,
        micros: { potassium: 0.4, magnesium: 0.1, sodium: 0.5 },
      });
    });

    it('trims leading and trailing whitespace from the food name', async () => {
      const map = wire();

      const food = await FoodService.createCustomFood('  Greek Yogurt \n', BASE_MACROS);

      expect(food.name).toBe('Greek Yogurt');
      expect(map.foods.created[0].name).toBe('Greek Yogurt');
    });
  });

  describe('createFromV3Product', () => {
    it('stores an Open Food Facts food per 100g with its default portion linked', async () => {
      const map = wire();

      const food = await FoodService.createFromV3Product(
        { code: '737628064502', brands: 'Acme', image_url: 'https://img', _id: 'off-abc' } as any,
        { ...BASE_MACROS, fiber: 2 }
      );

      expect(getProductName).toHaveBeenCalled();
      expect(map.foods.created[0]).toMatchObject({
        name: 'Resolved product name',
        brand: 'Acme',
        barcode: '737628064502',
        externalId: 'off-abc',
        source: 'openfood',
        nutritionBasis: 'per_100g',
        fiber: 2,
      });
      expect(map.food_food_portions.created[0]).toMatchObject({
        foodId: food.id,
        foodPortionId: 'portion-created',
        isDefault: true,
      });
      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
    });

    it("lets the person's edits win over what the product says", async () => {
      const map = wire();

      await FoodService.createFromV3Product(
        { code: '1', brands: 'Acme', image_url: 'https://img', _id: 'off-abc' } as any,
        BASE_MACROS,
        null,
        { name: ' My oats ', brand: null, barcode: ' 222 ', isFavorite: true }
      );

      expect(map.foods.created[0]).toMatchObject({
        name: 'My oats',
        barcode: '222',
        externalId: 'off-abc',
        imageUrl: 'https://img',
        isFavorite: true,
      });
      expect('brand' in map.foods.created[0]).toBe(false);
    });

    it('only writes quality badges that the product actually carries', async () => {
      const map = wire();

      await FoodService.createFromV3Product({ code: '1' } as any, {
        ...BASE_MACROS,
        nutriscore: 'a',
        novaGroup: 1,
      });

      const food = map.foods.created[0];
      expect(food.nutriscore).toBe('a');
      expect(food.novaGroup).toBe(1);
      expect('ecoscore' in food).toBe(false);
      expect('labels' in food).toBe(false);
    });

    it('reuses a caller-supplied portion instead of creating a 100g one', async () => {
      const map = wire();

      await FoodService.createFromV3Product({ code: '1' } as any, BASE_MACROS, {
        id: 'portion-custom',
      } as any);

      expect(mockPortions.createFoodPortion).not.toHaveBeenCalled();
      expect(map.food_food_portions.created[0].foodPortionId).toBe('portion-custom');
    });
  });

  describe('barcodeLookupCandidates', () => {
    it('adds leading-zero EAN-13 candidate for 12-digit UPC-A', () => {
      expect(barcodeLookupCandidates('059724101869')).toEqual(['059724101869', '0059724101869']);
    });

    it('adds 12-digit UPC-A candidate for leading-zero 13-digit EAN-13', () => {
      expect(barcodeLookupCandidates('0059724101869')).toEqual(['0059724101869', '059724101869']);
    });

    it('keeps a single candidate for regular 13-digit EAN-13 not starting with 0', () => {
      expect(barcodeLookupCandidates('5900026401650')).toEqual(['5900026401650']);
    });

    it('trims surrounding whitespace and returns empty array for blank input', () => {
      expect(barcodeLookupCandidates('  059724101869  ')).toEqual([
        '059724101869',
        '0059724101869',
      ]);
      expect(barcodeLookupCandidates('')).toEqual([]);
      expect(barcodeLookupCandidates('   ')).toEqual([]);
    });
  });

  describe('createFromAiLabel', () => {
    it('omits the barcode when a normalized UPC-A/EAN-13 barcode is already taken', async () => {
      const map = wire({ foods: { count: 1 } });

      await FoodService.createFromAiLabel(
        { product_name: 'Scanned Cereal', code: '059724101869' } as any,
        BASE_MACROS
      );

      expect(map.foods.queryClauses[0]).toEqual([
        { field: 'deleted_at', condition: IS_NULL },
        {
          field: 'barcode',
          condition: { kind: 'oneOf', values: ['059724101869', '0059724101869'] },
        },
      ]);
      expect('barcode' in map.foods.created[0]).toBe(false);
    });
  });

  describe('createFromMusclogProduct', () => {
    it('tags the source, uses the barcode as the external id and normalises quality scores', async () => {
      const map = wire();

      await FoodService.createFromMusclogProduct(
        { name: 'Kipfilet', brand: 'AH', nutriscore: 'B', novagroup: '2', vegan: false } as any,
        BASE_MACROS,
        '8710400011118'
      );

      expect(map.foods.created[0]).toMatchObject({
        name: 'Kipfilet',
        source: 'musclog',
        nutritionBasis: 'per_100g',
        barcode: '8710400011118',
        externalId: '8710400011118',
        nutriscore: 'b',
        novaGroup: 2,
        labels: { vegan: false },
      });
    });
  });

  describe('reads', () => {
    it('never returns a soft-deleted food by id, and swallows a lookup failure', async () => {
      const map = wire({ foods: { find: stubFood({ deletedAt: 5 }) } });
      await expect(FoodService.getFoodById('food-1')).resolves.toBeNull();

      map.foods.find.mockRejectedValue(new Error('no such row'));
      await expect(FoodService.getFoodById('food-1')).resolves.toBeNull();
    });

    it('returns null rather than an empty array when no barcode or external id matches', async () => {
      const map = wire({ foods: { rows: [] } });

      await expect(FoodService.getFoodByBarcode('000')).resolves.toBeNull();
      await expect(FoodService.getFoodByExternalId('missing')).resolves.toBeNull();
      expect(map.foods.queryClauses[0]).toEqual([
        { field: 'deleted_at', condition: IS_NULL },
        { field: 'barcode', condition: '000' },
      ]);
      expect(map.foods.queryClauses[1]).toEqual([
        { field: 'deleted_at', condition: IS_NULL },
        { field: 'external_id', condition: 'missing' },
      ]);
    });

    it('returns the first match for a barcode', async () => {
      const first = stubFood({ id: 'a' });
      wire({ foods: { rows: [first, stubFood({ id: 'b' })] } });

      await expect(FoodService.getFoodByBarcode('5201054000010')).resolves.toBe(first);
    });

    it('matches a 12-digit UPC-A lookup against a stored 13-digit leading-zero EAN-13', async () => {
      const storedEan13 = stubFood({ id: 'froot-loops', barcode: '0059724101869' });
      const map = wire({ foods: { rows: [storedEan13] } });

      await expect(FoodService.getFoodByBarcode('059724101869')).resolves.toBe(storedEan13);
      expect(map.foods.queryClauses[0]).toEqual([
        { field: 'deleted_at', condition: IS_NULL },
        {
          field: 'barcode',
          condition: { kind: 'oneOf', values: ['059724101869', '0059724101869'] },
        },
      ]);
    });

    it('returns null without querying when barcode is empty or whitespace', async () => {
      const map = wire();

      await expect(FoodService.getFoodByBarcode('   ')).resolves.toBeNull();
      expect(map.foods).toBeUndefined();
    });

    it('picks the best barcode match by exactness, then favorite, then earliest createdAt', async () => {
      const paddedFavoriteOldest = stubFood({
        id: 'padded-fav',
        barcode: '0059724101869',
        isFavorite: true,
        createdAt: 100,
      });
      const exactNonFavNewer = stubFood({
        id: 'exact-non-fav-newer',
        barcode: '059724101869',
        isFavorite: false,
        createdAt: 300,
      });
      const exactFavNewer = stubFood({
        id: 'exact-fav-newer',
        barcode: '059724101869',
        isFavorite: true,
        createdAt: 400,
      });
      const exactFavOlder = stubFood({
        id: 'exact-fav-older',
        barcode: '059724101869',
        isFavorite: true,
        createdAt: 200,
      });

      wire({
        foods: {
          rows: [paddedFavoriteOldest, exactNonFavNewer, exactFavNewer, exactFavOlder],
        },
      });
      await expect(FoodService.getFoodByBarcode('059724101869')).resolves.toBe(exactFavOlder);

      wire({
        foods: {
          rows: [paddedFavoriteOldest, exactNonFavNewer],
        },
      });
      await expect(FoodService.getFoodByBarcode('059724101869')).resolves.toBe(exactNonFavNewer);

      const nonFavEarlier = stubFood({
        id: 'non-fav-earlier',
        barcode: '0059724101869',
        isFavorite: false,
        createdAt: 50,
      });
      const favLater = stubFood({
        id: 'fav-later',
        barcode: '0059724101869',
        isFavorite: true,
        createdAt: 500,
      });
      wire({
        foods: {
          rows: [nonFavEarlier, favLater],
        },
      });
      await expect(FoodService.getFoodByBarcode('059724101869')).resolves.toBe(favLater);
    });

    it('paginates newest-first, skipping only when the offset is non-zero', async () => {
      wire();

      await FoodService.getFoodsPaginated(20, 0);
      expect(Q.take).toHaveBeenCalledWith(20);
      expect(Q.skip).not.toHaveBeenCalled();

      jest.clearAllMocks();
      wire();
      await FoodService.getFoodsPaginated(20, 40);
      expect(Q.skip).toHaveBeenCalledWith(40);
      expect(Q.take).toHaveBeenCalledWith(20);
    });

    it('caps the foundation-food set the LLM prompt is built from', async () => {
      const map = wire();

      await FoodService.getFoundationFoods(50);

      expect(map.foods.queryClauses[0]).toEqual([
        { field: 'source', condition: 'foundation' },
        { field: 'deleted_at', condition: IS_NULL },
        { kind: 'take', count: 50 },
      ]);
    });

    it('reads foundation foods sorted by name with the given limit', async () => {
      const map = wire();

      await FoodService.getFoundationFoodsSorted(25);

      expect(map.foods.queryClauses[0]).toEqual([
        { field: 'source', condition: 'foundation' },
        { field: 'deleted_at', condition: IS_NULL },
        { kind: 'sortBy', field: 'name', direction: 'asc' },
        { kind: 'take', count: 25 },
      ]);
    });

    it('searches names only by default and is unbounded without a limit', async () => {
      const map = wire();

      await FoodService.searchFoods('rice');

      expect(map.foods.queryClauses[0]).toEqual([
        { field: 'deleted_at', condition: IS_NULL },
        { field: 'name', condition: { kind: 'like', value: '%rice%' } },
      ]);
    });

    it('searches names or descriptions when includeDescription is set', async () => {
      const map = wire();

      await FoodService.searchFoods('rice', { includeDescription: true, limit: 50 });

      expect(map.foods.queryClauses[0]).toEqual([
        { field: 'deleted_at', condition: IS_NULL },
        {
          kind: 'or',
          conditions: [
            { field: 'name', condition: { kind: 'like', value: '%rice%' } },
            { field: 'description', condition: { kind: 'like', value: '%rice%' } },
          ],
        },
        { kind: 'sortBy', field: 'name', direction: 'asc' },
        { kind: 'take', count: 50 },
      ]);
    });

    it('returns empty without querying when searchTerm is only SQL LIKE wildcards or non-positive limit', async () => {
      const map = wire();

      await expect(FoodService.searchFoods('%_\\')).resolves.toEqual([]);
      await expect(FoodService.searchFoods('rice', { limit: 0 })).resolves.toEqual([]);
      expect(map.foods).toBeUndefined();
    });

    it('escapes SQL LIKE wildcards safely and filters exact substring matches', async () => {
      const map = wire({
        foods: {
          rows: [
            stubFood({ id: 'exact', name: '2% milk' }),
            stubFood({ id: 'false-positive', name: '200ml milk' }),
          ],
        },
      });

      const results = await FoodService.searchFoods('2% milk');

      expect(results.map((r) => r.id)).toEqual(['exact']);
      expect(map.foods.queryClauses[0]).toEqual([
        { field: 'deleted_at', condition: IS_NULL },
        {
          kind: 'and',
          conditions: [
            { field: 'name', condition: { kind: 'like', value: '%2%' } },
            { field: 'name', condition: { kind: 'like', value: '% milk%' } },
          ],
        },
      ]);
    });

    it('runs one sorted, limited query per unique term in searchFoodsByTerms', async () => {
      const map = wire();

      await FoodService.searchFoodsByTerms(['chicken', 'chicken', 'rice'], {
        includeDescription: true,
        limit: 120,
      });

      const clause = (term: string) => [
        { field: 'deleted_at', condition: IS_NULL },
        {
          kind: 'or',
          conditions: [
            { field: 'name', condition: { kind: 'like', value: `%${term}%` } },
            { field: 'description', condition: { kind: 'like', value: `%${term}%` } },
          ],
        },
        { kind: 'sortBy', field: 'name', direction: 'asc' },
        { kind: 'take', count: 120 },
      ];

      expect(map.foods.queryClauses).toEqual([clause('chicken'), clause('rice')]);
    });

    it('returns every match when no limit is given (more than 200)', async () => {
      const rows = Array.from({ length: 350 }, (_, i) =>
        stubFood({ id: `f${i}`, name: `rice ${i}` })
      );
      const map = wire({ foods: { rows } });

      const results = await FoodService.searchFoods('rice');

      expect(results).toHaveLength(350);
      expect(JSON.stringify(map.foods.queryClauses[0])).not.toContain('"take"');
    });

    it('cuts per term so one term cannot starve another, and de-duplicates by id', async () => {
      const map = wire();
      let call = 0;
      const batches = [
        [stubFood({ id: 'a1' }), stubFood({ id: 'shared' })],
        [stubFood({ id: 'shared' }), stubFood({ id: 'b1' })],
      ];
      mockDatabase.get.mockImplementation(((table: string) => {
        const collection = (map[table] ??= makeCollection(table));
        collection.query.mockImplementation((...clauses: unknown[]) => {
          collection.queryClauses.push(clauses);
          const rows = batches[call++] ?? [];

          return { fetch: jest.fn().mockResolvedValue(rows) } as any;
        });

        return collection;
      }) as any);

      const results = await FoodService.searchFoodsByTerms(['apple', 'banana'], { limit: 2 });

      expect(map.foods.queryClauses).toHaveLength(2);
      expect(results.map((f) => f.id)).toEqual(['a1', 'shared', 'b1']);
    });

    describe('foundation foods matched by their bundled copy', () => {
      function wireByClause(nameRows: unknown[], foundationRows: unknown[]) {
        const queries: unknown[][] = [];
        const query = jest.fn((...clauses: unknown[]) => {
          queries.push(clauses);
          const isFoundation = JSON.stringify(clauses).includes('"oneOf"');
          return { fetch: jest.fn().mockResolvedValue(isFoundation ? foundationRows : nameRows) };
        });
        mockDatabase.get.mockImplementation((() => ({ query })) as any);
        return queries;
      }

      it('merges the matching foundation rows into the name matches without duplicates', async () => {
        const stored = stubFood({ id: 'stored-1', name: 'Lettuce salad', source: 'openfood' });
        const bundled = stubFood({
          id: 'found-1',
          name: 'Spring Mix',
          source: 'foundation',
          externalId: '1703909',
        });
        const queries = wireByClause([stored], [stored, bundled]);
        mockFindFoundationIds.mockReturnValue(['1703909']);

        const results = await FoodService.searchFoodsByTerms(['lettuce']);

        expect(mockFindFoundationIds).toHaveBeenCalledWith('lettuce', {
          includeDescription: false,
        });
        expect(results.map((food) => food.id)).toEqual(['stored-1', 'found-1']);
        expect(queries[1]).toEqual([
          { field: 'external_id', condition: { kind: 'oneOf', values: ['1703909'] } },
          { field: 'source', condition: 'foundation' },
          { field: 'deleted_at', condition: IS_NULL },
        ]);
      });

      it('cuts the merged result to the limit in name order', async () => {
        const zucchini = stubFood({ id: 'z', name: 'Zucchini', source: 'openfood' });
        const spring = stubFood({ id: 'found-1', name: 'Spring Mix', source: 'foundation' });
        const apple = stubFood({ id: 'found-2', name: 'Apple', source: 'foundation' });
        const queries = wireByClause([zucchini], [spring, apple]);
        mockFindFoundationIds.mockReturnValue(['1703909', '2']);

        const results = await FoodService.searchFoodsByTerms(['a'], { limit: 2 });

        expect(results.map((food) => food.id)).toEqual(['found-2', 'found-1']);
        expect(queries[0]).toContainEqual({ kind: 'take', count: 2 });
      });
    });

    it('returns nothing for a non-finite or non-positive limit in searchFoodsByTerms', async () => {
      wire();

      await expect(FoodService.searchFoodsByTerms(['rice'], { limit: Infinity })).resolves.toEqual(
        []
      );
      await expect(FoodService.searchFoodsByTerms(['rice'], { limit: -1 })).resolves.toEqual([]);
    });
  });

  describe('updateFood', () => {
    it('leaves omitted fields alone and clamps the values it does write', async () => {
      const food = stubFood();
      wire({ foods: { find: food } });

      await FoodService.updateFood('food-1', { calories: -10, protein: 12 });

      expect(food.calories).toBe(0);
      expect(food.protein).toBe(12);
      expect(food.name).toBe('Greek yogurt');
      expect(food.brand).toBe('Fage');
      expect(food.imageUrl).toBe('https://img/yogurt.jpg');
    });

    it('clears the image only when imageUrl is present in the patch', async () => {
      const food = stubFood();
      wire({ foods: { find: food } });

      await FoodService.updateFood('food-1', { imageUrl: null });

      expect(food.imageUrl).toBeUndefined();
    });

    it('clears brand, barcode and description when they are null, and leaves them when omitted', async () => {
      const food = stubFood();
      wire({ foods: { find: food } });

      await FoodService.updateFood('food-1', { brand: null, barcode: null, description: null });

      expect(food.brand).toBeUndefined();
      expect(food.barcode).toBeUndefined();
      expect(food.description).toBeUndefined();
      expect(food.name).toBe('Greek yogurt');
    });

    it('writes the favorite flag only when it is in the patch', async () => {
      const food = stubFood({ isFavorite: true });
      wire({ foods: { find: food } });

      await FoodService.updateFood('food-1', { protein: 10 });
      expect(food.isFavorite).toBe(true);

      await FoodService.updateFood('food-1', { isFavorite: false });
      expect(food.isFavorite).toBe(false);
    });

    it('refuses to update a soft-deleted food', async () => {
      const food = stubFood({ deletedAt: 9 });
      wire({ foods: { find: food } });

      await expect(FoodService.updateFood('food-1', { name: 'x' })).rejects.toThrow(
        'Cannot update deleted food'
      );
      expect(food.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteFood', () => {
    it('cascades to meal_foods, portion links and remembered picks through callWriter in one transaction', async () => {
      const food = stubFood();
      const mealFoods = [stubFood({ id: 'mf-1' }), stubFood({ id: 'mf-2' })];
      const links = [stubFood({ id: 'ffp-1' })];
      const aliases = [stubFood({ id: 'fa-1' }), stubFood({ id: 'fa-2' })];
      const map = wire({
        foods: { find: food },
        meal_foods: { rows: mealFoods },
        food_food_portions: { rows: links },
        food_aliases: { rows: aliases },
      });

      const callWriter = jest.fn(async (fn: () => unknown) => fn());
      (mockDatabase.write as jest.Mock).mockImplementationOnce(
        async (callback: (writer: unknown) => unknown) => callback({ callWriter })
      );

      await FoodService.deleteFood('food-1');

      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect(callWriter).toHaveBeenCalledTimes(6);
      expect(food.markAsDeleted).toHaveBeenCalledTimes(1);
      expect(mealFoods.every((mf) => mf.markAsDeleted.mock.calls.length === 1)).toBe(true);
      expect(links[0].markAsDeleted).toHaveBeenCalledTimes(1);
      expect(aliases.every((alias) => alias.markAsDeleted.mock.calls.length === 1)).toBe(true);
      expect(map.meal_foods.queryClauses[0]).toEqual([
        { field: 'food_id', condition: 'food-1' },
        { field: 'deleted_at', condition: IS_NULL },
      ]);
      expect(map.food_aliases.queryClauses[0]).toEqual([
        { field: 'food_id', condition: 'food-1' },
        { field: 'deleted_at', condition: IS_NULL },
      ]);
    });
  });

  describe('toggleFavorite', () => {
    it('delegates to the model @writer without opening a nested write', async () => {
      const food = stubFood();
      wire({ foods: { find: food } });

      await expect(FoodService.toggleFavorite('food-1')).resolves.toBe(food);
      expect(food.toggleFavorite).toHaveBeenCalledTimes(1);
      expect(mockDatabase.write).not.toHaveBeenCalled();
    });
  });

  describe('duplicateFood', () => {
    it('uses the active language for the copied name', async () => {
      wire({ foods: { find: stubFood() } });
      const previousLanguage = i18n.language;
      try {
        await i18n.changeLanguage('fr-FR');
        expect((await FoodService.duplicateFood('food-1')).name).toBe('Greek yogurt (Copie)');
      } finally {
        await i18n.changeLanguage(previousLanguage);
      }
    });

    it('copies the macros and every portion link, unfavourited and suffixed', async () => {
      const original = stubFood({
        nutritionBasis: 'per_serving',
        gramsPerMl: 1.03,
        nutriscore: 'b',
        ecoscore: 'c',
        novaGroup: 2,
        labels: { vegan: true, organic: true },
      });
      const map = wire({
        foods: { find: original },
        food_food_portions: {
          rows: [
            { foodPortionId: 'portion-a', isDefault: true },
            { foodPortionId: 'portion-b', isDefault: false },
          ],
        },
      });

      const copy = await FoodService.duplicateFood('food-1');

      expect(copy).toMatchObject({
        name: 'Greek yogurt (Copy)',
        isFavorite: false,
        calories: 97,
        protein: 9,
        externalId: 'off-123',
        source: 'openfood',
        nutritionBasis: 'per_serving',
        gramsPerMl: 1.03,
        nutriscore: 'b',
        ecoscore: 'c',
        novaGroup: 2,
        labels: { vegan: true, organic: true },
      });
      expect(map.food_food_portions.created).toEqual([
        expect.objectContaining({ foodId: copy.id, foodPortionId: 'portion-a', isDefault: true }),
        expect.objectContaining({ foodId: copy.id, foodPortionId: 'portion-b', isDefault: false }),
      ]);
      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
    });

    it('refuses to duplicate a soft-deleted food', async () => {
      wire({ foods: { find: stubFood({ deletedAt: 1 }) } });

      await expect(FoodService.duplicateFood('food-1')).rejects.toThrow(
        'Cannot duplicate deleted food'
      );
    });
  });

  describe('fixNegativeFiber', () => {
    it('opens no write when nothing is negative', async () => {
      wire({ foods: { rows: [] } });

      await FoodService.fixNegativeFiber();

      expect(mockDatabase.write).not.toHaveBeenCalled();
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('zeroes every negative fiber value in one batch', async () => {
      const broken = [stubFood({ id: 'a', fiber: -1 }), stubFood({ id: 'b', fiber: -3 })];
      const map = wire({ foods: { rows: broken } });

      await FoodService.fixNegativeFiber();

      expect(map.foods.queryClauses[0]).toEqual([
        { field: 'fiber', condition: { kind: 'lt', value: 0 } },
        { field: 'deleted_at', condition: IS_NULL },
      ]);
      expect(broken.map((f) => f.fiber)).toEqual([0, 0]);
      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect((mockDatabase.batch as jest.Mock).mock.calls[0]).toHaveLength(2);
      expect(broken[0].updatedAt).toBe(broken[1].updatedAt);
    });
  });
});
