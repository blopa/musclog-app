import { type Model, Q } from '@nozbe/watermelondb';

import { barcodeLookupCandidates } from '@/database/barcodeQuery';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type FoodFoodPortion from '@/database/models/FoodFoodPortion';
import type FoodPortion from '@/database/models/FoodPortion';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';

const PRODUCT_SOURCES = ['openfood', 'usda', 'musclog'];

export const TABLES_WITH_FOOD_ID = [
  'nutrition_logs',
  'meal_foods',
  'saved_for_later_items',
  'food_aliases',
];

export type FoodReference = Model & { foodId?: string; updatedAt: number };

function productId(food: Food): string | undefined {
  const barcode = food.barcode?.trim();
  if (!barcode) {
    return food.externalId?.trim() || undefined;
  }

  return barcodeLookupCandidates(barcode).sort((a, b) => a.length - b.length)[0];
}

function productKey(food: Food): string | undefined {
  const id = productId(food);
  if (!id) {
    return undefined;
  }

  return JSON.stringify([
    food.source,
    id,
    food.name?.trim(),
    food.brand?.trim() || '',
    food.resolvedNutritionBasis,
    food.calories,
    food.protein,
    food.carbs,
    food.fat,
    food.fiber,
  ]);
}

function ownPhoto(food: Food): string | undefined {
  return food.imageUrl && !/^https?:/i.test(food.imageUrl) ? food.imageUrl : undefined;
}

function agree(values: unknown[]): boolean {
  return new Set(values.filter((value) => value != null && value !== '')).size <= 1;
}

function contradictEachOther(copies: Food[]): boolean {
  const microNames = new Set(copies.flatMap((food) => Object.keys(food.micros ?? {})));

  return ![
    copies.map((food) => food.description?.trim()),
    copies.map((food) => food.gramsPerMl),
    copies.map(ownPhoto),
    ...[...microNames].map((name) => copies.map((food) => food.micros?.[name])),
  ].every(agree);
}

function duplicateGroups(foods: Food[]): Food[][] {
  const byProduct = new Map<string, Food[]>();
  for (const food of foods) {
    const key = productKey(food);
    if (key) {
      byProduct.set(key, [...(byProduct.get(key) ?? []), food]);
    }
  }

  return [...byProduct.values()].filter(
    (copies) => copies.length > 1 && !contradictEachOther(copies)
  );
}

function prepareKeeper(keeper: Food, extras: Food[], now: number): Food {
  const copies = [keeper, ...extras];
  const first = <T>(read: (food: Food) => T | null | undefined): T | undefined =>
    copies.map(read).find((value) => value != null && value !== '') ?? undefined;
  const micros = Object.assign(
    {},
    ...copies.map((food) =>
      Object.fromEntries(Object.entries(food.micros ?? {}).filter(([, value]) => value != null))
    )
  );

  return keeper.prepareUpdate((record) => {
    record.isFavorite = copies.some((food) => food.isFavorite);
    record.imageUrl = first(ownPhoto) ?? first((food) => food.imageUrl);
    record.description = first((food) => food.description);
    record.externalId = first((food) => food.externalId);
    record.gramsPerMl = first((food) => food.gramsPerMl);
    record.nutriscore = first((food) => food.nutriscore);
    record.ecoscore = first((food) => food.ecoscore);
    record.novaGroup = first((food) => food.novaGroup);
    record.labels = first((food) =>
      Object.values(food.labels ?? {}).some((value) => value != null) ? food.labels : undefined
    );
    record.micros = micros;
    record.updatedAt = now;
  });
}

const portionShape = (portion: FoodPortion) => JSON.stringify([portion.name, portion.gramWeight]);

async function mergeGroup(copies: Food[]): Promise<void> {
  const [keeper, ...extras] = [...copies].sort(
    (a, b) =>
      Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite)) ||
      a.createdAt - b.createdAt ||
      a.id.localeCompare(b.id)
  );
  const extraIds = extras.map((food) => food.id);
  const live = Q.where('deleted_at', Q.eq(null));

  const references = (
    await Promise.all(
      TABLES_WITH_FOOD_ID.map((table) => fetchByIds<FoodReference>(table, 'food_id', extraIds))
    )
  ).flat();
  const links = await fetchByIds<FoodFoodPortion>(
    'food_food_portions',
    'food_id',
    [keeper.id, ...extraIds],
    live
  );
  const ownedPortions = await fetchByIds<FoodPortion>(
    'food_portions',
    'owner_id',
    extraIds,
    Q.where('owner_type', 'food')
  );
  const portions = await fetchMapByIds<FoodPortion>(
    'food_portions',
    'id',
    links.map((link) => link.foodPortionId)
  );

  const keeperLinks = links.filter((link) => link.foodId === keeper.id);
  const shapeOf = (link: FoodFoodPortion) => {
    const portion = portions.get(link.foodPortionId);
    return portion ? portionShape(portion) : link.foodPortionId;
  };

  const linkedShapes = new Set(keeperLinks.map(shapeOf));
  let hasDefault = keeperLinks.some((link) => link.isDefault);
  const movedLinks = links
    .filter((link) => link.foodId !== keeper.id)
    .map((link) => {
      const shape = shapeOf(link);
      if (linkedShapes.has(shape)) {
        return { link, keep: false, isDefault: false };
      }

      linkedShapes.add(shape);
      const isDefault = link.isDefault && !hasDefault;
      hasDefault ||= isDefault;
      return { link, keep: true, isDefault };
    });

  const now = Date.now();
  const existing = [keeper, ...extras, ...references, ...ownedPortions, ...links];

  await commitPrepared(database, existing, () => [
    prepareKeeper(keeper, extras, now),
    ...references.map((reference) =>
      reference.prepareUpdate((record) => {
        record.foodId = keeper.id;
        record.updatedAt = now;
      })
    ),
    ...ownedPortions.map((portion) =>
      portion.prepareUpdate((record) => {
        record.ownerId = keeper.id;
        record.updatedAt = now;
      })
    ),
    ...movedLinks.map(({ link, keep, isDefault }) =>
      keep
        ? link.prepareUpdate((record) => {
            record.foodId = keeper.id;
            record.isDefault = isDefault;
            record.updatedAt = now;
          })
        : prepareSoftDelete(link, now)
    ),
    ...extras.map((food) => prepareSoftDelete(food, now)),
  ]);
}

export class DuplicateFoodMerge {
  static async run(): Promise<number> {
    return database.write(async () => {
      const foods = await database
        .get<Food>('foods')
        .query(Q.where('deleted_at', Q.eq(null)), Q.where('source', Q.oneOf(PRODUCT_SOURCES)))
        .fetch();

      let removed = 0;
      for (const copies of duplicateGroups(foods)) {
        await mergeGroup(copies);
        removed += copies.length - 1;
      }

      return removed;
    });
  }
}
