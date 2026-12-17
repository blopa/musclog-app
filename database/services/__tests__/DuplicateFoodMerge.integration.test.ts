jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type FoodAlias from '@/database/models/FoodAlias';
import type FoodFoodPortion from '@/database/models/FoodFoodPortion';
import type FoodPortion from '@/database/models/FoodPortion';
import type MealFood from '@/database/models/MealFood';
import type NutritionLog from '@/database/models/NutritionLog';
import type SavedForLaterItem from '@/database/models/SavedForLaterItem';
import { DuplicateFoodMerge } from '@/database/services/DuplicateFoodMerge';

let clock = 1_000;

const createFood = (overrides: Partial<Food> = {}) =>
  database.write(() =>
    database.get<Food>('foods').create((record) => {
      clock += 1;
      Object.assign(record, {
        source: 'openfood',
        name: 'Whey Protein Growth - Beijinho',
        brand: 'Growth',
        barcode: '7890000000017',
        calories: 408,
        protein: 76.67,
        carbs: 13.33,
        fat: 5.33,
        fiber: 0,
        micros: { sugar: 2 },
        isFavorite: false,
        createdAt: clock,
        updatedAt: clock,
        ...overrides,
      });
    })
  );

const createRow = <T extends Food | NutritionLog | MealFood | SavedForLaterItem | FoodAlias>(
  table: string,
  values: Record<string, unknown>
) =>
  database.write(() =>
    database.get(table).create((record) => {
      Object.assign(record, values);
    })
  ) as Promise<T>;

const createPortion = (name: string, gramWeight: number) =>
  database.write(() =>
    database.get<FoodPortion>('food_portions').create((record) => {
      record.name = name;
      record.gramWeight = gramWeight;
    })
  );

const linkPortion = (foodId: string, portionId: string, isDefault = false) =>
  database.write(() =>
    database.get<FoodFoodPortion>('food_food_portions').create((record) => {
      record.foodId = foodId;
      record.foodPortionId = portionId;
      record.isDefault = isDefault;
    })
  );

const reload = (id: string) => database.get<Food>('foods').find(id);

const liveFoodIds = async () =>
  (
    await database
      .get<Food>('foods')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetchIds()
  ).sort();

const livePortionLinks = (foodId: string) =>
  database
    .get<FoodFoodPortion>('food_food_portions')
    .query(Q.where('food_id', foodId), Q.where('deleted_at', Q.eq(null)))
    .fetch();

describe('DuplicateFoodMerge', () => {
  it('keeps one copy and moves everything that pointed at the others', async () => {
    const oldest = await createFood();
    const favorite = await createFood({ isFavorite: true });
    const newest = await createFood();
    const log = await createRow<NutritionLog>('nutrition_logs', { foodId: oldest.id });
    const ingredient = await createRow<MealFood>('meal_foods', { foodId: newest.id });
    const saved = await createRow<SavedForLaterItem>('saved_for_later_items', {
      foodId: newest.id,
    });
    const alias = await createRow<FoodAlias>('food_aliases', {
      alias: 'whey',
      foodId: oldest.id,
    });

    await expect(DuplicateFoodMerge.run()).resolves.toBe(2);

    await expect(liveFoodIds()).resolves.toEqual([favorite.id]);
    expect((await reload(oldest.id)).deletedAt).toEqual(expect.any(Number));
    for (const row of [log, ingredient, saved, alias]) {
      const stored = await database.get(row.table).find(row.id);
      expect((stored as NutritionLog).foodId).toBe(favorite.id);
    }
  });

  it('keeps the oldest copy when none is a favorite', async () => {
    const oldest = await createFood();
    await createFood();

    await DuplicateFoodMerge.run();

    await expect(liveFoodIds()).resolves.toEqual([oldest.id]);
  });

  it('treats the 12 and 13 digit forms of a barcode as one product', async () => {
    const first = await createFood({ barcode: '012345678905' });
    await createFood({ barcode: '0012345678905' });

    await DuplicateFoodMerge.run();

    await expect(liveFoodIds()).resolves.toEqual([first.id]);
  });

  it('fills what the kept copy lacks from the others', async () => {
    const keeper = await createFood({ micros: { sugar: 2 } });
    await createFood({
      micros: { sugar: 2, sodium: 0.2 },
      description: 'Whey concentrate',
      externalId: 'off-1',
      imageUrl: 'https://images.example/front.jpg',
      gramsPerMl: 0.5,
    });

    await DuplicateFoodMerge.run();

    const merged = await reload(keeper.id);
    expect(merged.description).toBe('Whey concentrate');
    expect(merged.externalId).toBe('off-1');
    expect(merged.imageUrl).toBe('https://images.example/front.jpg');
    expect(merged.gramsPerMl).toBe(0.5);
    expect(merged.micros).toMatchObject({ sugar: 2, sodium: 0.2 });
  });

  it('keeps the photo the person took over a downloaded one', async () => {
    const keeper = await createFood({ imageUrl: 'https://images.example/front.jpg' });
    await createFood({ imageUrl: 'file:///photos/mine.jpg' });

    await DuplicateFoodMerge.run();

    expect((await reload(keeper.id)).imageUrl).toBe('file:///photos/mine.jpg');
  });

  it('links each portion once and keeps one default', async () => {
    const keeper = await createFood();
    const copy = await createFood();
    const hundred = await createPortion('100g', 100);
    const serving = await createPortion('1 serving', 30);
    const sameServing = await createPortion('1 serving', 30);
    const scoop = await createPortion('Scoop', 33);
    await linkPortion(keeper.id, hundred.id, true);
    await linkPortion(keeper.id, serving.id);
    await linkPortion(copy.id, hundred.id, true);
    await linkPortion(copy.id, sameServing.id);
    await linkPortion(copy.id, scoop.id);

    await DuplicateFoodMerge.run();

    const links = await livePortionLinks(keeper.id);
    expect(links.map((link) => link.foodPortionId).sort()).toEqual(
      [hundred.id, serving.id, scoop.id].sort()
    );
    expect(links.filter((link) => link.isDefault)).toHaveLength(1);
    await expect(livePortionLinks(copy.id)).resolves.toEqual([]);
  });

  it.each([
    ['other numbers', { calories: 410 }],
    ['another name', { name: 'Copy of Whey Protein Growth - Beijinho' }],
    ['another brand', { brand: 'Other' }],
    ['another product', { barcode: '7890000000024' }],
    ['another nutrient value', { micros: { sugar: 3 } }],
    ['a serving basis', { nutritionBasis: 'per_serving' as const }],
  ])('leaves copies with %s alone', async (_, difference) => {
    await createFood();
    await createFood(difference);

    await expect(DuplicateFoodMerge.run()).resolves.toBe(0);
    await expect(liveFoodIds()).resolves.toHaveLength(2);
  });

  it('leaves copies alone when the person wrote different descriptions', async () => {
    await createFood({ description: 'Opened in May' });
    await createFood({ description: 'Gym bag tub' });

    await expect(DuplicateFoodMerge.run()).resolves.toBe(0);
  });

  it.each([
    ['custom foods', { source: 'user' as const }],
    ['AI estimates', { source: 'ai' as const }],
    ['foods with no barcode or external id', { barcode: undefined }],
  ])('never merges %s', async (_, shape) => {
    await createFood(shape);
    await createFood(shape);

    await expect(DuplicateFoodMerge.run()).resolves.toBe(0);
    await expect(liveFoodIds()).resolves.toHaveLength(2);
  });

  it('does nothing the second time', async () => {
    await createFood();
    await createFood();

    await DuplicateFoodMerge.run();

    await expect(DuplicateFoodMerge.run()).resolves.toBe(0);
  });
});
