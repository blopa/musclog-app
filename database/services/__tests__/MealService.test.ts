import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import { MealService } from '@/database/services/MealService';
import { handleError } from '@/utils/handleError';
import { copyMealImageFile, removeMealImageFile } from '@/utils/mealImageFiles';
import i18n from '@/lang/lang';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: unknown) => ({ field, condition })),
    and: jest.fn((...clauses: unknown[]) => ({ kind: 'and', clauses })),
    or: jest.fn((...clauses: unknown[]) => ({ kind: 'or', clauses })),
    eq: jest.fn((value: unknown) => ({ kind: 'eq', value })),
    gte: jest.fn((value: unknown) => ({ kind: 'gte', value })),
    oneOf: jest.fn((values: unknown[]) => ({ kind: 'oneOf', values })),
    like: jest.fn((value: unknown) => ({ kind: 'like', value })),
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

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

jest.mock('@/utils/mealImageFiles', () => ({
  copyMealImageFile: jest.fn((uri: string) => uri.replace('file://', 'file://copy-of-')),
  removeMealImageFile: jest.fn(),
}));

jest.mock('@/constants/database', () => ({
  REPAIR_DESCRIPTORS: { meals: 'meals' },
}));

jest.mock('@/database/services/DatabaseRepairService', () => ({
  DatabaseRepairService: {},
  withRepair: jest.fn((_descriptors: unknown, run: () => unknown) => run()),
}));

const { withRepair } = require('@/database/services/DatabaseRepairService');

const mockDatabase = database as jest.Mocked<typeof database>;

const IS_NULL = { kind: 'eq', value: null };

function makeCollection(prefix: string, options: { find?: unknown; rows?: unknown[] } = {}) {
  const created: any[] = [];
  const queryClauses: unknown[][] = [];
  const query = jest.fn((...clauses: unknown[]) => {
    queryClauses.push(clauses);
    const built: any = {
      extend: jest.fn(() => built),
      fetch: jest.fn().mockResolvedValue(options.rows ?? []),
    };
    return built;
  });

  return {
    created,
    query,
    queryClauses,
    find: jest.fn().mockResolvedValue(options.find),
    create: jest.fn((callback: (r: any) => void) => {
      const record: any = { id: `${prefix}-${created.length + 1}` };
      callback(record);
      created.push(record);
      return record;
    }),
    prepareCreate: jest.fn((callback: (r: any) => void) => {
      const record: any = { id: `${prefix}-${created.length + 1}` };
      callback(record);
      created.push(record);
      return record;
    }),
  };
}

type Wired = {
  meals: ReturnType<typeof makeCollection>;
  mealFoods: ReturnType<typeof makeCollection>;
  mealSubrecipes: ReturnType<typeof makeCollection>;
  mealFoodPortions: ReturnType<typeof makeCollection>;
  foodPortions: ReturnType<typeof makeCollection>;
  nutritionLogs: ReturnType<typeof makeCollection>;
};

function wire(
  options: {
    mealFind?: unknown;
    mealRows?: unknown[];
    mealFoodFind?: unknown;
    mealFoodRows?: unknown[];
    mealSubrecipeRows?: unknown[];
    mealFoodPortionRows?: unknown[];
    foodPortionRows?: unknown[];
    foodAliasRows?: unknown[];
    nutritionLogRows?: unknown[];
  } = {}
): Wired {
  const meals = makeCollection('meal', { find: options.mealFind, rows: options.mealRows });
  const mealFoods = makeCollection('meal-food', {
    find: options.mealFoodFind,
    rows: options.mealFoodRows,
  });
  const mealSubrecipes = makeCollection('meal-subrecipe', {
    rows: options.mealSubrecipeRows,
  });
  const mealFoodPortions = makeCollection('meal-food-portion', {
    rows: options.mealFoodPortionRows,
  });
  const foodPortions = makeCollection('food-portion', {
    rows: options.foodPortionRows,
  });
  const nutritionLogs = makeCollection('nutrition-log', {
    rows: options.nutritionLogRows,
  });
  const foodAliases = makeCollection('food-alias', { rows: options.foodAliasRows });

  mockDatabase.get.mockImplementation(((table: string) => {
    if (table === 'meals') return meals;
    if (table === 'meal_subrecipes') return mealSubrecipes;
    if (table === 'meal_food_portions') return mealFoodPortions;
    if (table === 'food_portions') return foodPortions;
    if (table === 'nutrition_logs') return nutritionLogs;
    if (table === 'food_aliases') return foodAliases;
    return mealFoods;
  }) as any);

  return { meals, mealFoods, mealSubrecipes, mealFoodPortions, foodPortions, nutritionLogs };
}

function stubMeal(overrides: Record<string, unknown> = {}, foods: unknown[] = []) {
  const record: any = {
    id: 'meal-1',
    name: 'Chicken bowl',
    description: 'Weeknight staple',
    isFavorite: false,
    isArchived: false,
    isAiGenerated: false,
    preparedWeightGrams: 500,
    nutritionBasis: 'per_recipe',
    recipeServingsCount: 2,
    defaultPortionName: 'bowl',
    servingGrams: 250,
    imageUrl: 'file://meal.jpg',
    deletedAt: undefined,
    ...overrides,
  };
  record.mealFoods = { fetch: jest.fn().mockResolvedValue(foods) };
  record.subrecipes = { fetch: jest.fn().mockResolvedValue([]) };
  record.update = jest.fn(async (mutator: (r: any) => void) => mutator(record));
  record.markAsDeleted = jest.fn().mockResolvedValue(undefined);
  record.toggleFavorite = jest.fn().mockResolvedValue(undefined);
  record.archive = jest.fn().mockResolvedValue(undefined);
  record.unarchive = jest.fn().mockResolvedValue(undefined);
  return record;
}

function stubMealFood(overrides: Record<string, unknown> = {}) {
  const record: any = {
    id: 'meal-food-1',
    mealId: 'meal-1',
    foodId: 'food-1',
    amount: 120,
    portionId: 'portion-1',
    deletedAt: undefined,
    ...overrides,
  };
  record.markAsDeleted = jest.fn().mockResolvedValue(undefined);
  record.updateAmount = jest.fn().mockResolvedValue(undefined);
  return record;
}

describe('MealService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createMealFromFoods — validation', () => {
    it('refuses an empty meal before opening a write', async () => {
      wire();

      await expect(MealService.createMealFromFoods('Empty', [])).rejects.toThrow(
        'Cannot save meal without any food items'
      );
      expect(mockDatabase.write).not.toHaveBeenCalled();
    });

    it.each([
      ['a blank foodId', { foodId: '', amount: 100 }],
      ['a zero amount', { foodId: 'food-1', amount: 0 }],
      ['a negative amount', { foodId: 'food-1', amount: -5 }],
      ['a non-finite amount', { foodId: 'food-1', amount: Number.NaN }],
    ])('rejects %s before opening a write', async (_label, item) => {
      wire();

      await expect(MealService.createMealFromFoods('Bad', [item])).rejects.toThrow(
        /Cannot save meal with invalid food item/
      );
      expect(mockDatabase.write).not.toHaveBeenCalled();
    });
  });

  describe('createMealFromFoods — write path', () => {
    it('batches the meal and its foods in one write, linking foods to the new meal', async () => {
      const { meals, mealFoods } = wire({ mealFind: stubMeal({}, [{}, {}]) });

      const meal = await MealService.createMealFromFoods('Chicken bowl', [
        { foodId: 'food-1', amount: 150 },
        { foodId: 'food-2', amount: 80, portionId: 'portion-9' },
      ]);

      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      const batched = (mockDatabase.batch as jest.Mock).mock.calls[0];
      expect(batched[0]).toBe(meal);
      expect(batched).toHaveLength(3);
      expect(mealFoods.created.map((f) => f.mealId)).toEqual([meal.id, meal.id]);
      expect(mealFoods.created.map((f) => f.amount)).toEqual([150, 80]);
      expect(mealFoods.created[1].portionId).toBe('portion-9');
      expect(meals.created[0]).toMatchObject({
        name: 'Chicken bowl',
        description: '',
        isFavorite: false,
        isArchived: false,
        isAiGenerated: false,
        nutritionBasis: 'per_recipe',
        recipeServingsCount: 1,
      });
    });

    it('keeps the AI flag and the recipe options it was given', async () => {
      const { meals } = wire({ mealFind: stubMeal({}, [{}]) });

      await MealService.createMealFromFoods(
        'AI dinner',
        [{ foodId: 'food-1', amount: 100 }],
        'Generated',
        true,
        640,
        { nutritionBasis: 'per_serving', recipeServingsCount: 4, servingGrams: 160 }
      );

      expect(meals.created[0]).toMatchObject({
        isAiGenerated: true,
        description: 'Generated',
        preparedWeightGrams: 640,
        nutritionBasis: 'per_serving',
        recipeServingsCount: 4,
        servingGrams: 160,
      });
    });
  });

  describe('reads', () => {
    it('paginates newest-first and only takes when the offset is zero', async () => {
      const { meals } = wire();

      await MealService.getMealsPaginated(25, 0);

      expect(Q.where).toHaveBeenCalledWith('deleted_at', IS_NULL);
      expect(Q.sortBy).toHaveBeenCalledWith('created_at', 'desc');
      expect(Q.take).toHaveBeenCalledWith(25);
      expect(Q.skip).not.toHaveBeenCalled();
      expect(meals.queryClauses[0]).toHaveLength(2);
    });

    it('skips then takes for a later page, and paginates nothing for a non-positive limit', async () => {
      wire();

      await MealService.getMealsPaginated(25, 50);
      expect(Q.skip).toHaveBeenCalledWith(50);
      expect(Q.take).toHaveBeenCalledWith(25);

      jest.clearAllMocks();
      wire();
      await MealService.getMealsPaginated(0, 0);
      expect(Q.take).not.toHaveBeenCalled();
      expect(Q.skip).not.toHaveBeenCalled();
    });

    it('searches by a wildcard name match, excluding soft-deleted and archived meals', async () => {
      const { meals } = wire();

      await MealService.searchMeals('chick');

      expect(Q.like).toHaveBeenCalledWith('%chick%');
      expect(Q.where).toHaveBeenCalledWith('deleted_at', IS_NULL);
      expect(meals.queryClauses[0]).toContainEqual({
        kind: 'or',
        clauses: [
          { field: 'is_archived', condition: { kind: 'eq', value: false } },
          { field: 'is_archived', condition: { kind: 'eq', value: null } },
        ],
      });
    });

    it('returns empty without querying when searchMeals receives only SQL LIKE wildcards or blanks', async () => {
      const { meals } = wire();

      await expect(MealService.searchMeals('%_\\')).resolves.toEqual([]);
      await expect(MealService.searchMeals('   ')).resolves.toEqual([]);
      expect(meals.query).not.toHaveBeenCalled();
    });

    it('splits SQL LIKE wildcards into safe chunks in searchMeals', async () => {
      const { meals } = wire();

      await MealService.searchMeals('50% oats');

      expect(Q.and).toHaveBeenCalledWith(
        { field: 'name', condition: { kind: 'like', value: '%50%' } },
        { field: 'name', condition: { kind: 'like', value: '% oats%' } }
      );
      expect(meals.queryClauses[0]).toContainEqual({
        kind: 'and',
        clauses: [
          { field: 'name', condition: { kind: 'like', value: '%50%' } },
          { field: 'name', condition: { kind: 'like', value: '% oats%' } },
        ],
      });
    });

    it('folds cased Unicode letters and verifies matches in searchMeals', async () => {
      const match = stubMeal({ id: 'match', name: 'Café bowl' });
      const miss = stubMeal({ id: 'miss', name: 'CafÉ smoothie' });
      wire({ mealRows: [match, miss] });

      const results = await MealService.searchMeals('café bowl');

      expect(Q.or).toHaveBeenCalledWith(
        { field: 'name', condition: { kind: 'like', value: '%café%' } },
        { field: 'name', condition: { kind: 'like', value: '%cafÉ%' } }
      );
      expect(results).toEqual([match]);
    });

    it('filters getAllMeals by active scope by default and archived scope when requested', async () => {
      const { meals } = wire();

      await MealService.getAllMeals();
      expect(meals.queryClauses[0]).toEqual([
        { field: 'deleted_at', condition: IS_NULL },
        {
          kind: 'or',
          clauses: [
            { field: 'is_archived', condition: { kind: 'eq', value: false } },
            { field: 'is_archived', condition: { kind: 'eq', value: null } },
          ],
        },
      ]);

      await MealService.getAllMeals('archived');
      expect(meals.queryClauses[1]).toEqual([
        { field: 'deleted_at', condition: IS_NULL },
        { field: 'is_archived', condition: { kind: 'eq', value: true } },
      ]);
    });

    it('excludes archived meals from favorite meals', async () => {
      const { meals } = wire();

      await MealService.getFavoriteMeals();

      expect(meals.queryClauses[0]).toEqual([
        { field: 'deleted_at', condition: IS_NULL },
        { field: 'is_favorite', condition: true },
        {
          kind: 'or',
          clauses: [
            { field: 'is_archived', condition: { kind: 'eq', value: false } },
            { field: 'is_archived', condition: { kind: 'eq', value: null } },
          ],
        },
      ]);
    });

    it('hides soft-deleted meal_foods from a loaded meal', async () => {
      const live = stubMealFood({ id: 'live' });
      const removed = stubMealFood({ id: 'removed', deletedAt: 123 });
      wire({ mealFind: stubMeal({}, [live, removed]) });

      const result = await MealService.getMealWithFoods('meal-1');

      expect(result?.foods).toEqual([live]);
    });

    it('treats a soft-deleted meal as missing', async () => {
      wire({ mealFind: stubMeal({ deletedAt: 999 }) });

      await expect(MealService.getMealWithFoods('meal-1')).resolves.toBeNull();
      await expect(MealService.getMealImageUrl('meal-1')).resolves.toBeUndefined();
    });

    it('reports a load failure and resolves to null instead of throwing at the caller', async () => {
      const { meals } = wire();
      meals.find.mockRejectedValue(new Error('database disk image is malformed'));

      await expect(MealService.getMealWithFoods('meal-1')).resolves.toBeNull();
      expect(withRepair).toHaveBeenCalledWith('meals', expect.any(Function));
      expect(handleError).toHaveBeenCalledWith(
        expect.any(Error),
        'MealService.getMealWithFoods',
        expect.objectContaining({ showSnackbar: false })
      );
    });

    it('orders non-favourite meals by how often they were logged, then newest first', async () => {
      wire({
        mealRows: [
          stubMeal({ id: 'a', name: 'Favourite', isFavorite: true }),
          stubMeal({ id: 'b', name: 'Never logged, newest', createdAt: 100 }),
          stubMeal({ id: 'c', name: 'Logged twice', createdAt: 10 }),
          stubMeal({ id: 'd', name: 'Logged once', createdAt: 50 }),
          stubMeal({ id: 'e', name: 'Never logged, oldest', createdAt: 0 }),
        ],
        nutritionLogRows: [
          { id: 'l1', loggedMealName: 'Logged twice', groupId: 'g1', date: 1000 },
          { id: 'l2', loggedMealName: 'Logged twice', groupId: 'g1', date: 1000 },
          { id: 'l3', loggedMealName: 'Logged twice', groupId: 'g2', date: 2000 },
          { id: 'l4', loggedMealName: 'Logged once', date: 3000 },
        ],
      });

      const suggestions = await MealService.getMealSuggestions(3);

      expect(suggestions.map((m) => m.id)).toEqual(['c', 'd', 'b']);
    });

    it('looks logs up by meal name, not by meal id', async () => {
      const { nutritionLogs } = wire({
        mealRows: [stubMeal({ id: 'a', name: 'Chicken bowl' })],
        nutritionLogRows: [],
      });

      await MealService.getMealSuggestions(5);

      const clauses = nutritionLogs.query.mock.calls[0] ?? [];
      expect(JSON.stringify(clauses)).toContain('logged_meal_name');
      expect(JSON.stringify(clauses)).toContain('Chicken bowl');
      expect(JSON.stringify(clauses)).not.toContain('group_id');
    });

    it('does not query at all when every meal is a favourite', async () => {
      const { nutritionLogs } = wire({
        mealRows: [stubMeal({ id: 'a', isFavorite: true })],
      });

      await expect(MealService.getMealSuggestions(5)).resolves.toEqual([]);
      expect(nutritionLogs.query).not.toHaveBeenCalled();
    });
  });

  describe('updateMealDetails', () => {
    it('reads the meal inside the write so the deleted-check and the update are atomic', async () => {
      const { meals } = wire({ mealFind: stubMeal() });

      (mockDatabase.write as jest.Mock).mockImplementationOnce(async (callback: () => unknown) => {
        expect(meals.find).not.toHaveBeenCalled();
        return await callback();
      });

      await MealService.updateMealDetails('meal-1', { name: 'Renamed' });

      expect(meals.find).toHaveBeenCalledTimes(1);
    });

    it('leaves untouched every field the patch omits', async () => {
      const meal = stubMeal();
      wire({ mealFind: meal });

      await MealService.updateMealDetails('meal-1', { name: 'Renamed' });

      expect(meal.name).toBe('Renamed');
      expect(meal.description).toBe('Weeknight staple');
      expect(meal.imageUrl).toBe('file://meal.jpg');
      expect(meal.servingGrams).toBe(250);
      expect(meal.preparedWeightGrams).toBe(500);
      expect(meal.isArchived).toBe(false);
    });

    it('updates isArchived when provided', async () => {
      const meal = stubMeal({ isArchived: false });
      wire({ mealFind: meal });

      await MealService.updateMealDetails('meal-1', { isArchived: true });
      expect(meal.isArchived).toBe(true);

      await MealService.updateMealDetails('meal-1', { isArchived: false });
      expect(meal.isArchived).toBe(false);
    });

    it('refuses to update a soft-deleted meal', async () => {
      const meal = stubMeal({ deletedAt: 42 });
      wire({ mealFind: meal });

      await expect(MealService.updateMealDetails('meal-1', { name: 'x' })).rejects.toThrow(
        'Cannot update deleted meal'
      );
      expect(meal.update).not.toHaveBeenCalled();
    });
  });

  describe('writer nesting', () => {
    it.each([
      ['toggleMealFavorite', () => MealService.toggleMealFavorite('meal-1')],
      ['archiveMeal', () => MealService.archiveMeal('meal-1')],
      ['unarchiveMeal', () => MealService.unarchiveMeal('meal-1')],
    ])('%s delegates to the model @writer without opening a nested write', async (_name, run) => {
      wire({ mealFind: stubMeal(), mealFoodFind: stubMealFood() });

      await run();

      expect(mockDatabase.write).not.toHaveBeenCalled();
    });
  });

  describe('deleteMeal', () => {
    it('deletes the meal and the picks that point at it in one write', async () => {
      const meal = stubMeal();
      const alias = { markAsDeleted: jest.fn(async () => undefined) };
      wire({ mealFind: meal, foodAliasRows: [alias] });

      await MealService.deleteMeal('meal-1');

      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect(meal.markAsDeleted).toHaveBeenCalledTimes(1);
      expect(alias.markAsDeleted).toHaveBeenCalledTimes(1);
    });
  });

  describe('archiveMeal / unarchiveMeal', () => {
    it('archives and unarchives the meal via its model writer methods', async () => {
      const meal = stubMeal();
      const { meals } = wire({ mealFind: meal });

      await MealService.archiveMeal('meal-1');
      expect(meals.find).toHaveBeenCalledWith('meal-1');
      expect(meal.archive).toHaveBeenCalledTimes(1);

      await MealService.unarchiveMeal('meal-1');
      expect(meals.find).toHaveBeenCalledWith('meal-1');
      expect(meal.unarchive).toHaveBeenCalledTimes(1);
    });
  });

  describe('favourite flag on save', () => {
    const SAVE_FIELDS = {
      name: 'Oats',
      description: '',
      nutritionBasis: 'per_recipe' as const,
      recipeServingsCount: 1,
    };
    const FOOD_INGREDIENT = [{ kind: 'food' as const, foodId: 'food-1', amount: 100 }];

    it('creates a meal as a favourite when asked', async () => {
      const { meals } = wire();

      await MealService.saveMeal(null, { ...SAVE_FIELDS, isFavorite: true }, FOOD_INGREDIENT);

      expect(meals.created[0]).toMatchObject({ name: 'Oats', isFavorite: true });
    });

    it('creates a meal as not a favourite when the flag is left out', async () => {
      const { meals } = wire();

      await MealService.saveMeal(null, SAVE_FIELDS, FOOD_INGREDIENT);

      expect(meals.created[0].isFavorite).toBe(false);
    });

    it('marks an existing meal as a favourite and clears it again', async () => {
      const meal = stubMeal({ isFavorite: false });
      meal.prepareUpdate = jest.fn((mutator: (r: any) => void) => {
        mutator(meal);
        return meal;
      });
      wire({ mealFind: meal });

      await MealService.saveMeal('meal-1', { ...SAVE_FIELDS, isFavorite: true }, FOOD_INGREDIENT);
      expect(meal.isFavorite).toBe(true);

      await MealService.saveMeal('meal-1', { ...SAVE_FIELDS, isFavorite: false }, FOOD_INGREDIENT);
      expect(meal.isFavorite).toBe(false);
    });

    it('keeps the stored favourite flag when an edit does not send one', async () => {
      const meal = stubMeal({ isFavorite: true });
      meal.prepareUpdate = jest.fn((mutator: (r: any) => void) => {
        mutator(meal);
        return meal;
      });
      wire({ mealFind: meal });

      await MealService.saveMeal('meal-1', SAVE_FIELDS, FOOD_INGREDIENT);

      expect(meal.isFavorite).toBe(true);
    });

    it('forwards the favourite flag from createMealFromFoods options', async () => {
      const { meals } = wire({ mealFind: stubMeal({}, [{}]) });

      await MealService.createMealFromFoods(
        'Oats',
        [{ foodId: 'food-1', amount: 100 }],
        undefined,
        false,
        undefined,
        { isFavorite: true }
      );

      expect(meals.created[0].isFavorite).toBe(true);
    });
  });

  describe('duplicateMeal', () => {
    it('uses the active language for the default name', async () => {
      const { meals } = wire({ mealFind: stubMeal({}, []) });
      const previousLanguage = i18n.language;
      try {
        await i18n.changeLanguage('fr-FR');
        await MealService.duplicateMeal('meal-1');
        expect(meals.created[0].name).toBe('Chicken bowl (Copie)');
      } finally {
        await i18n.changeLanguage(previousLanguage);
      }
    });

    it('copies live foods, imageUrl and favourite status while starting unarchived', async () => {
      const original = stubMeal(
        { isFavorite: true, isArchived: true, imageUrl: 'file://meal.jpg' },
        [stubMealFood({ id: 'live', amount: 120 }), stubMealFood({ id: 'gone', deletedAt: 5 })]
      );
      const { meals, mealFoods } = wire({ mealFind: original });

      const copy = await MealService.duplicateMeal('meal-1');

      expect(meals.created[0].name).toBe('Chicken bowl (Copy)');
      expect(meals.created[0].isFavorite).toBe(true);
      expect(copyMealImageFile).toHaveBeenCalledWith('file://meal.jpg');
      expect(meals.created[0].imageUrl).toBe('file://copy-of-meal.jpg');
      expect(meals.created[0].isArchived).toBe(false);
      expect(mealFoods.created).toHaveLength(1);
      expect(mealFoods.created[0]).toMatchObject({ mealId: copy.id, amount: 120 });
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      expect((mockDatabase.batch as jest.Mock).mock.calls[0]).toHaveLength(2);
    });

    it('clones meal-owned portions, serving presets, and remaps portionId references', async () => {
      const original = stubMeal({ isFavorite: true, imageUrl: 'file://bowl.png' }, [
        stubMealFood({ id: 'mf-owned', foodId: 'food-1', amount: 1, portionId: 'owned-portion-1' }),
        stubMealFood({ id: 'mf-shared', foodId: 'food-2', amount: 2, portionId: 'food-portion-9' }),
      ]);
      const { meals, mealFoods, mealFoodPortions, foodPortions } = wire({
        mealFind: original,
        foodPortionRows: [
          {
            id: 'owned-portion-1',
            name: '1 bowl',
            gramWeight: 350,
            icon: 'bowl',
            source: 'custom',
            kind: 'mass',
            scope: 'private',
            ownerType: 'meal',
            ownerId: 'meal-1',
          },
          {
            id: 'owned-portion-deleted',
            name: 'Old bowl',
            source: 'custom',
            kind: 'named',
            scope: 'private',
            ownerType: 'meal',
            ownerId: 'meal-1',
            deletedAt: 10,
          },
        ],
        mealFoodPortionRows: [
          {
            id: 'mfp-1',
            mealId: 'meal-1',
            foodPortionId: 'owned-portion-1',
            isDefault: true,
          },
          {
            id: 'mfp-2',
            mealId: 'meal-1',
            foodPortionId: 'global-100g',
            isDefault: false,
          },
          {
            id: 'mfp-gone',
            mealId: 'meal-1',
            foodPortionId: 'owned-portion-1',
            isDefault: false,
            deletedAt: 10,
          },
        ],
      });

      const copy = await MealService.duplicateMeal('meal-1');

      expect(meals.created[0]).toMatchObject({
        isFavorite: true,
        imageUrl: 'file://copy-of-bowl.png',
      });
      expect(foodPortions.created).toHaveLength(1);
      const clonedPortion = foodPortions.created[0];
      expect(clonedPortion).toMatchObject({
        name: '1 bowl',
        gramWeight: 350,
        icon: 'bowl',
        source: 'custom',
        kind: 'mass',
        scope: 'private',
        ownerType: 'meal',
        ownerId: copy.id,
      });

      expect(mealFoodPortions.created).toEqual([
        expect.objectContaining({
          mealId: copy.id,
          foodPortionId: clonedPortion.id,
          isDefault: true,
        }),
        expect.objectContaining({
          mealId: copy.id,
          foodPortionId: 'global-100g',
          isDefault: false,
        }),
      ]);

      expect(mealFoods.created).toEqual([
        expect.objectContaining({
          mealId: copy.id,
          foodId: 'food-1',
          portionId: clonedPortion.id,
        }),
        expect.objectContaining({
          mealId: copy.id,
          foodId: 'food-2',
          portionId: 'food-portion-9',
        }),
      ]);

      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      expect((mockDatabase.batch as jest.Mock).mock.calls[0]).toHaveLength(6);
    });

    it('honours an explicit new name and carries the recipe shape across', async () => {
      const { meals } = wire({ mealFind: stubMeal({}, []) });

      await MealService.duplicateMeal('meal-1', 'Meal prep v2');

      expect(meals.created[0]).toMatchObject({
        name: 'Meal prep v2',
        nutritionBasis: 'per_recipe',
        recipeServingsCount: 2,
        defaultPortionName: 'bowl',
        servingGrams: 250,
        preparedWeightGrams: 500,
      });
    });

    it('gives the copy its own photo file so deleting one meal never breaks the other', async () => {
      const original = stubMeal({ imageUrl: 'file://meals/original.jpg' }, []);
      const { meals } = wire({ mealFind: original });

      await MealService.duplicateMeal('meal-1');

      expect(copyMealImageFile).toHaveBeenCalledWith('file://meals/original.jpg');
      expect(meals.created[0].imageUrl).not.toBe('file://meals/original.jpg');
      expect(removeMealImageFile).not.toHaveBeenCalled();
    });

    it('keeps a remote photo address as is, since there is no file to share', async () => {
      const { meals } = wire({
        mealFind: stubMeal({ imageUrl: 'https://example.com/bowl.jpg' }, []),
      });

      await MealService.duplicateMeal('meal-1');

      expect(copyMealImageFile).not.toHaveBeenCalled();
      expect(meals.created[0].imageUrl).toBe('https://example.com/bowl.jpg');
    });

    it('still duplicates the meal, without a photo, when the photo cannot be copied', async () => {
      (copyMealImageFile as jest.Mock).mockImplementationOnce(() => {
        throw new Error('file is gone');
      });
      const { meals } = wire({ mealFind: stubMeal({ imageUrl: 'file://meals/missing.jpg' }, []) });

      await MealService.duplicateMeal('meal-1');

      expect(meals.created[0].imageUrl).toBeUndefined();
      expect(handleError).toHaveBeenCalled();
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    });

    it('removes the copied photo when the meal cannot be written', async () => {
      (mockDatabase.batch as jest.Mock).mockRejectedValueOnce(new Error('disk full'));
      wire({ mealFind: stubMeal({ imageUrl: 'file://meals/original.jpg' }, []) });

      await expect(MealService.duplicateMeal('meal-1')).rejects.toThrow('disk full');

      expect(removeMealImageFile).toHaveBeenCalledWith('file://copy-of-meals/original.jpg');
    });

    it('refuses to duplicate a soft-deleted meal', async () => {
      wire({ mealFind: stubMeal({ deletedAt: 3 }) });

      await expect(MealService.duplicateMeal('meal-1')).rejects.toThrow(
        'Cannot duplicate deleted meal'
      );
      expect(mockDatabase.write).not.toHaveBeenCalled();
    });
  });
});
