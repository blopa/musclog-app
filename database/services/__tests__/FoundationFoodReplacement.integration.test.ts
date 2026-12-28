jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { localizeFoundationFood } from '@/data/foundationFoodCatalogue';
import replacedFoundationFoods from '@/data/replacedFoundationFoods.json';
import usdaFoundationFoods from '@/data/usda_foundation_foods.json';
import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type FoodFoodPortion from '@/database/models/FoodFoodPortion';
import type FoodPortion from '@/database/models/FoodPortion';
import { FoodService } from '@/database/services/FoodService';
import { FoundationFoodReplacement } from '@/database/services/FoundationFoodReplacement';
import { foundationFoodDensity } from '@/utils/foodDensity';
import { type FoundationFoodSeedRow, parseFoundationFoodSeed } from '@/utils/foundationFoodSeed';

type ReplacedFood = (typeof replacedFoundationFoods)[number];
type Copies = Record<string, { name: string; description: string }>;

const T0 = 1_700_000_000_000;
const CORN = replacedFoundationFoods.find((entry) => entry.row.external_id === '2122593')!;
const BANANA = replacedFoundationFoods.find((entry) => entry.row.external_id === '2447532')!;
const usdaRows = usdaFoundationFoods as FoundationFoodSeedRow[];

const newRow = (externalId: string) => usdaRows.find((row) => row.external_id === externalId)!;

type FoodOptions = {
  entry?: ReplacedFood;
  name?: string;
  description?: string;
  calories?: number;
  micros?: MicrosData;
  barcode?: string | null;
  externalId?: string | null;
  source?: string;
  isFavorite?: boolean;
  createdAt?: number;
  updatedAt?: number;
  deletedAt?: number;
};

function oldSeed(entry: ReplacedFood) {
  return parseFoundationFoodSeed(entry.row, 'usda');
}

async function createFood(options: FoodOptions = {}): Promise<Food> {
  const entry = options.entry ?? CORN;
  const seed = oldSeed(entry);
  const createdAt = options.createdAt ?? T0;
  const updatedAt = options.updatedAt ?? createdAt;

  return database.write(() =>
    database.get<Food>('foods').create((record) => {
      record.name = options.name ?? seed.name;
      record.description = options.description ?? seed.description;
      record.barcode = options.barcode === null ? undefined : (options.barcode ?? seed.barcode);
      record.externalId =
        options.externalId === null ? undefined : (options.externalId ?? entry.row.external_id);
      record.source = options.source ?? 'foundation';
      record.isAiGenerated = false;
      record.isFavorite = options.isFavorite ?? false;
      record.calories = options.calories ?? seed.calories;
      record.protein = seed.protein;
      record.carbs = seed.carbs;
      record.fat = seed.fat;
      record.fiber = seed.fiber;
      record.micros = options.micros ?? seed.micros;
      record.createdAt = createdAt;
      record.updatedAt = updatedAt;
      record.deletedAt = options.deletedAt;
    })
  );
}

async function addReference(
  foodId: string,
  table: 'meal_foods' | 'nutrition_logs',
  deletedAt?: number
) {
  await database.write(() =>
    database.get(table).create((record) => {
      Object.assign(record._raw, {
        amount: 100,
        created_at: T0,
        deleted_at: deletedAt,
        food_id: foodId,
        meal_id: 'meal-1',
        type: 'lunch',
        updated_at: T0,
      });
    })
  );
}

async function addPortionLink(foodId: string, portionId: string) {
  await database.write(() =>
    database.get('food_food_portions').create((record) => {
      Object.assign(record._raw, {
        created_at: T0,
        food_id: foodId,
        food_portion_id: portionId,
        is_default: false,
        updated_at: T0,
      });
    })
  );
}

const reload = (id: string) => database.get<Food>('foods').find(id);

const liveFoods = () =>
  database
    .get<Food>('foods')
    .query(Q.where('deleted_at', Q.eq(null)))
    .fetch();

const genericFoodsFor = (externalId: string) =>
  database
    .get<Food>('foods')
    .query(
      Q.where('external_id', externalId),
      Q.where('source', 'foundation'),
      Q.where('deleted_at', Q.eq(null))
    )
    .fetch();

const linksOf = (foodId: string) =>
  database
    .get<FoodFoodPortion>('food_food_portions')
    .query(Q.where('food_id', foodId), Q.where('deleted_at', Q.eq(null)))
    .fetch();

describe('FoundationFoodReplacement', () => {
  it('replaces an untouched, unused seeded English food with the generic food', async () => {
    const food = await createFood();
    const seed = parseFoundationFoodSeed(newRow(CORN.row.external_id), 'usda');

    await FoundationFoodReplacement.run();

    const updated = await reload(food.id);
    expect(updated.name).toBe(seed.name);
    expect(updated.description).toBe(seed.description);
    expect(updated.barcode).toBeFalsy();
    expect(updated.externalId).toBe(CORN.row.external_id);
    expect(updated.calories).toBe(seed.calories);
    expect(updated.protein).toBe(seed.protein);
    expect(updated.carbs).toBe(seed.carbs);
    expect(updated.fat).toBe(seed.fat);
    expect(updated.fiber).toBe(seed.fiber);
    expect(updated.micros).toEqual(seed.micros);
    expect(updated.gramsPerMl).toBe(foundationFoodDensity(CORN.row.external_id));
    expect(updated.updatedAt).toBe(updated.createdAt);
  });

  it.each(['2369392', '2291370'])(
    'gives a never-used food seeded with broken numbers real ones (%s)',
    async (externalId) => {
      const entry = replacedFoundationFoods.find((item) => item.row.external_id === externalId)!;
      const food = await createFood({ entry });
      const seed = parseFoundationFoodSeed(newRow(externalId), 'usda');

      await FoundationFoodReplacement.run();

      const updated = await reload(food.id);
      expect(updated.name).toBe(seed.name);
      expect(updated.barcode).toBeFalsy();
      expect(updated.calories).toBe(seed.calories);
      expect(updated.carbs).toBe(seed.carbs);
      expect(updated.micros).toEqual(seed.micros);
    }
  );

  it('replaces a Spanish seeded food with the Spanish text of the generic food', async () => {
    const spanish = (CORN.copies as Copies)['es-ES']!;
    const food = await createFood({ name: spanish.name, description: spanish.description });
    const localized = localizeFoundationFood(
      parseFoundationFoodSeed(newRow(CORN.row.external_id), 'usda'),
      'es-ES'
    );

    await FoundationFoodReplacement.run();

    const updated = await reload(food.id);
    expect(updated.name).toBe(localized.name);
    expect(updated.description).toBe(localized.description);
    expect(updated.barcode).toBeFalsy();
  });

  it('replaces a seeded food whose update time moved but whose content is still the old seed', async () => {
    const food = await createFood({ updatedAt: T0 + 10_000 });
    const seed = parseFoundationFoodSeed(newRow(CORN.row.external_id), 'usda');

    await FoundationFoodReplacement.run();

    const updated = await reload(food.id);
    expect(updated.name).toBe(seed.name);
    expect(updated.barcode).toBeFalsy();
    expect(updated.updatedAt).toBe(updated.createdAt);
  });

  it('keeps an edited food content and drops its external id', async () => {
    const seed = oldSeed(CORN);
    const food = await createFood({ calories: seed.calories + 50, updatedAt: T0 + 500 });

    await FoundationFoodReplacement.run();

    const kept = await reload(food.id);
    expect(kept.name).toBe(seed.name);
    expect(kept.calories).toBe(seed.calories + 50);
    expect(kept.externalId).toBeFalsy();
    expect(kept.updatedAt).toBe(T0 + 500);
  });

  it('keeps a food that a live nutrition log references and drops its external id', async () => {
    const food = await createFood();
    await addReference(food.id, 'nutrition_logs');

    await FoundationFoodReplacement.run();

    const kept = await reload(food.id);
    expect(kept.name).toBe(oldSeed(CORN).name);
    expect(kept.externalId).toBeFalsy();
  });

  it('keeps a food that a live meal food references and drops its external id', async () => {
    const food = await createFood();
    await addReference(food.id, 'meal_foods');

    await FoundationFoodReplacement.run();

    const kept = await reload(food.id);
    expect(kept.name).toBe(oldSeed(CORN).name);
    expect(kept.externalId).toBeFalsy();
  });

  it('replaces a food whose only references are soft-deleted', async () => {
    const food = await createFood();
    await addReference(food.id, 'meal_foods', T0);
    await addReference(food.id, 'nutrition_logs', T0);

    await FoundationFoodReplacement.run();

    expect((await reload(food.id)).barcode).toBeFalsy();
    expect((await reload(food.id)).externalId).toBe(CORN.row.external_id);
  });

  it('keeps a favourite food and drops its external id', async () => {
    const food = await createFood({ isFavorite: true });

    await FoundationFoodReplacement.run();

    const kept = await reload(food.id);
    expect(kept.name).toBe(oldSeed(CORN).name);
    expect(kept.externalId).toBeFalsy();
  });

  it('keeps a food with a second live portion link and drops its external id', async () => {
    const food = await createFood();
    await addPortionLink(food.id, 'portion-a');
    await addPortionLink(food.id, 'portion-b');

    await FoundationFoodReplacement.run();

    const kept = await reload(food.id);
    expect(kept.name).toBe(oldSeed(CORN).name);
    expect(kept.externalId).toBeFalsy();
  });

  it('keeps a later duplicate and replaces the original seeded food', async () => {
    const original = await createFood();
    const copy = await createFood({
      name: `${oldSeed(CORN).name} (copy)`,
      createdAt: T0 + 1000,
    });

    await FoundationFoodReplacement.run();

    const replaced = await reload(original.id);
    expect(replaced.name).toBe(parseFoundationFoodSeed(newRow(CORN.row.external_id), 'usda').name);
    expect(replaced.externalId).toBe(CORN.row.external_id);

    const kept = await reload(copy.id);
    expect(kept.name).toBe(`${oldSeed(CORN).name} (copy)`);
    expect(kept.externalId).toBeFalsy();
  });

  it('converts the old wrong micro units of a kept food', async () => {
    const seed = oldSeed(BANANA);
    const food = await createFood({
      entry: BANANA,
      isFavorite: true,
      micros: { vitaminC: 28.3 },
    });

    await FoundationFoodReplacement.run();

    const kept = await reload(food.id);
    expect(kept.micros.vitaminC).toBe(seed.micros.vitaminC);
    expect(kept.micros.vitaminC).not.toBe(28.3);
    expect(kept.externalId).toBeFalsy();
  });

  it('leaves a soft-deleted food unchanged', async () => {
    const food = await createFood({ deletedAt: T0 });

    await FoundationFoodReplacement.run();

    const untouched = await database.get<Food>('foods').find(food.id);
    expect(untouched.name).toBe(oldSeed(CORN).name);
    expect(untouched.externalId).toBe(CORN.row.external_id);
  });

  it('returns 0 on the second run', async () => {
    await createFood();

    await FoundationFoodReplacement.run();
    const second = await FoundationFoodReplacement.run();

    expect(second).toBe(0);
    const remaining = await database
      .get<Food>('foods')
      .query(Q.where('barcode', oldSeed(CORN).barcode!))
      .fetch();
    expect(remaining).toHaveLength(0);
  });
});

describe('FoundationFoodReplacement adds the generic food beside a kept food', () => {
  const CORN_ID = CORN.row.external_id;

  it('adds one live generic food with the old external id and the new seed values', async () => {
    const seed = oldSeed(CORN);
    await createFood({ calories: seed.calories + 50, updatedAt: T0 + 500 });

    await FoundationFoodReplacement.run();

    const generic = await genericFoodsFor(CORN_ID);
    expect(generic).toHaveLength(1);
    const [added] = generic;
    const expected = parseFoundationFoodSeed(newRow(CORN_ID), 'usda');
    expect(added!.name).toBe(expected.name);
    expect(added!.description).toBe(expected.description);
    expect(added!.barcode).toBeFalsy();
    expect(added!.calories).toBe(expected.calories);
    expect(added!.protein).toBe(expected.protein);
    expect(added!.carbs).toBe(expected.carbs);
    expect(added!.fat).toBe(expected.fat);
    expect(added!.fiber).toBe(expected.fiber);
    expect(added!.micros).toEqual(expected.micros);
    expect(added!.gramsPerMl).toBe(foundationFoodDensity(CORN_ID));
    expect(added!.createdAt).toBe(added!.updatedAt);
  });

  it('links the generic food to a 100 g basic portion as its default', async () => {
    const seed = oldSeed(CORN);
    await createFood({ calories: seed.calories + 50, updatedAt: T0 + 500 });

    await FoundationFoodReplacement.run();

    const [generic] = await genericFoodsFor(CORN_ID);
    const links = await linksOf(generic!.id);
    expect(links).toHaveLength(1);
    expect(links[0]!.isDefault).toBe(true);
    const portion = await database.get<FoodPortion>('food_portions').find(links[0]!.foodPortionId);
    expect(portion.gramWeight).toBe(100);
    expect(portion.source).toBe('basic');
  });

  it('adds the generic food in the Spanish text of a kept Spanish food', async () => {
    const spanish = (CORN.copies as Copies)['es-ES']!;
    const seed = oldSeed(CORN);
    await createFood({
      name: spanish.name,
      description: spanish.description,
      calories: seed.calories + 50,
      updatedAt: T0 + 500,
    });
    const localized = localizeFoundationFood(
      parseFoundationFoodSeed(newRow(CORN_ID), 'usda'),
      'es-ES'
    );

    await FoundationFoodReplacement.run();

    const [generic] = await genericFoodsFor(CORN_ID);
    expect(generic!.name).toBe(localized.name);
    expect(generic!.description).toBe(localized.description);
  });

  it('adds the generic food in the language of another seeded food when both name and description were rewritten', async () => {
    const spanish = (CORN.copies as Copies)['es-ES']!;
    const seed = oldSeed(CORN);
    await createFood({
      name: spanish.name,
      description: spanish.description,
      calories: seed.calories + 50,
      updatedAt: T0 + 500,
    });
    await createFood({
      entry: BANANA,
      name: 'Mi plátano',
      description: 'Fruta propia',
      isFavorite: true,
    });
    const bananaId = BANANA.row.external_id;
    const localized = localizeFoundationFood(
      parseFoundationFoodSeed(newRow(bananaId), 'usda'),
      'es-ES'
    );

    await FoundationFoodReplacement.run();

    const [generic] = await genericFoodsFor(bananaId);
    expect(generic!.name).toBe(localized.name);
    expect(generic!.description).toBe(localized.description);
  });

  it('does not add a generic food for an original replaced in the same run', async () => {
    const original = await createFood();
    const copy = await createFood({
      name: `${oldSeed(CORN).name} (copy)`,
      createdAt: T0 + 1000,
    });

    await FoundationFoodReplacement.run();

    expect((await genericFoodsFor(CORN_ID)).map((food) => food.id)).toEqual([original.id]);
    expect((await liveFoods()).map((food) => food.id).sort()).toEqual(
      [original.id, copy.id].sort()
    );
  });

  it('does not add a second generic food when one with that external id already exists', async () => {
    const existing = await createFood({ barcode: null, source: 'foundation' });
    const seed = oldSeed(CORN);
    await createFood({
      name: `${seed.name} (edited)`,
      calories: seed.calories + 50,
      updatedAt: T0 + 500,
    });

    await FoundationFoodReplacement.run();

    expect((await genericFoodsFor(CORN_ID)).map((food) => food.id)).toEqual([existing.id]);
    expect(await liveFoods()).toHaveLength(2);
  });

  it('adds nothing when a pristine food is replaced', async () => {
    await createFood();

    await FoundationFoodReplacement.run();

    expect(await liveFoods()).toHaveLength(1);
    expect(await linksOf((await genericFoodsFor(CORN_ID))[0]!.id)).toEqual([]);
  });

  it('adds nothing on a second run', async () => {
    const seed = oldSeed(CORN);
    await createFood({ calories: seed.calories + 50, updatedAt: T0 + 500 });

    await FoundationFoodReplacement.run();
    const afterFirst = await liveFoods();
    const linksAfterFirst = await database.get('food_food_portions').query().fetch();

    await FoundationFoodReplacement.run();

    expect(await liveFoods()).toHaveLength(afterFirst.length);
    expect(await database.get('food_food_portions').query().fetch()).toHaveLength(
      linksAfterFirst.length
    );
  });
});

describe('an online product lookup by external id', () => {
  it('passes over a generic built-in food and finds the saved product', async () => {
    const externalId = 'lookup-1';
    await createFood({ externalId, barcode: null });

    expect(await FoodService.getFoodByExternalId(externalId)).toBeNull();

    const saved = await createFood({ externalId, source: 'usda' });

    expect((await FoodService.getFoodByExternalId(externalId))?.id).toBe(saved.id);
  });
});

describe('replaced foundation food data', () => {
  const replacedIds = new Set(replacedFoundationFoods.map((entry) => entry.row.external_id));
  const rows = usdaRows.filter((row) => replacedIds.has(row.external_id));

  it('has a generic row for every replaced external id', () => {
    const found = new Set(rows.map((row) => row.external_id));
    expect([...replacedIds].filter((id) => !found.has(id))).toEqual([]);
  });

  it('stores none of them with a barcode', () => {
    expect(rows.filter((row) => row.barcode)).toEqual([]);
  });

  it('gives each a macro and no more fiber than carbs', () => {
    const amount = (value: string | undefined) => Number.parseFloat(value ?? '0');
    const broken = rows.filter(
      (row) =>
        !['kcal', 'protein', 'carbs', 'fat'].some((column) => amount(row[column]) > 0) ||
        amount(row.fiber) > amount(row.carbs)
    );

    expect(broken).toEqual([]);
  });
});
