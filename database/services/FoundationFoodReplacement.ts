import { Q } from '@nozbe/watermelondb';

import { localizeFoundationFood } from '@/data/foundationFoodCatalogue';
import replacedFoundationFoods from '@/data/replacedFoundationFoods.json';
import usdaFoundationFoods from '@/data/usda_foundation_foods.json';
import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type FoodFoodPortion from '@/database/models/FoodFoodPortion';
import type FoodPortion from '@/database/models/FoodPortion';
import { chunked, fetchByIds, MAX_BATCH_OPERATIONS } from '@/database/queryByIds';
import { type FoodReference, TABLES_WITH_FOOD_ID } from '@/database/services/DuplicateFoodMerge';
import {
  foundationFoodPortion,
  prepareFoundationFood,
} from '@/database/services/foundationFoodRecords';
import { EN_US } from '@/lang/lang';
import { isUntouched } from '@/utils/bundledText';
import { foundationFoodDensity } from '@/utils/foodDensity';
import {
  type FoundationFoodSeed,
  type FoundationFoodSeedRow,
  hasCatalogueOnlyExternalId,
  parseFoundationFoodSeed,
  repairUsdaSeedMicros,
} from '@/utils/foundationFoodSeed';

type ReplacedFood = (typeof replacedFoundationFoods)[number];

const MACROS = ['calories', 'protein', 'carbs', 'fat', 'fiber'] as const;

const REPLACED = new Map<string, ReplacedFood>(
  replacedFoundationFoods.map((entry) => [entry.row.external_id, entry])
);

function seededTexts({ row, copies }: ReplacedFood) {
  return Object.entries({ [EN_US]: row, ...copies });
}

function seededLocale(food: Food, replaced: ReplacedFood): string | undefined {
  return seededTexts(replaced).find(
    ([, text]) => text.name === food.name && text.description === food.description
  )?.[0];
}

function languageOf(food: Food, replaced: ReplacedFood, fallback: string): string {
  const byDescription = seededTexts(replaced).find(
    ([, text]) => text.description === food.description
  )?.[0];

  return seededLocale(food, replaced) ?? byDescription ?? fallback;
}

function genericSeed(externalId: string, language: string): FoundationFoodSeed {
  const row = (usdaFoundationFoods as FoundationFoodSeedRow[]).find(
    (candidate) => candidate.external_id === externalId
  )!;

  return localizeFoundationFood(parseFoundationFoodSeed(row, 'usda'), language);
}

function sameMicros(stored: MicrosData, seeded: MicrosData): boolean {
  const stated = Object.entries(stored).filter(([, value]) => value !== undefined);

  return (
    stated.length === Object.keys(seeded).length &&
    stated.every(([key, value]) => seeded[key] === value)
  );
}

function repairedMicros(food: Food, row: FoundationFoodSeedRow): MicrosData {
  return repairUsdaSeedMicros(food.micros ?? {}, row) ?? food.micros ?? {};
}

function holdsSeedValues(food: Food, row: FoundationFoodSeedRow): boolean {
  const seed = parseFoundationFoodSeed(row, 'usda');

  return (
    MACROS.every((macro) => food[macro] === seed[macro]) &&
    sameMicros(repairedMicros(food, row), seed.micros) &&
    !food.brand &&
    !food.imageUrl
  );
}

async function findOutdated(): Promise<Food[]> {
  const foods = await fetchByIds<Food>(
    'foods',
    'external_id',
    [...REPLACED.keys()],
    Q.where('source', 'foundation'),
    Q.where('deleted_at', Q.eq(null))
  );

  return foods.filter((food) => food.barcode === REPLACED.get(food.externalId!)?.row.barcode);
}

function oldestPerExternalId(sharing: Food[]): Set<string> {
  const oldest = new Map<string, Food>();
  for (const food of sharing) {
    const current = oldest.get(food.externalId!);
    if (!current || food.createdAt < current.createdAt) {
      oldest.set(food.externalId!, food);
    }
  }

  return new Set([...oldest.values()].map((food) => food.id));
}

async function findUsedIds(foods: Food[]): Promise<Set<string>> {
  const ids = foods.map((food) => food.id);
  const live = Q.where('deleted_at', Q.eq(null));
  const references = await Promise.all(
    TABLES_WITH_FOOD_ID.map((table) => fetchByIds<FoodReference>(table, 'food_id', ids, live))
  );
  const ownPortions = await fetchByIds<FoodPortion>(
    'food_portions',
    'owner_id',
    ids,
    Q.where('owner_type', 'food'),
    live
  );
  const links = await fetchByIds<FoodFoodPortion>('food_food_portions', 'food_id', ids, live);
  const linkedOnce = new Set<string>();
  const linkedTwice = links.flatMap(({ foodId }) => {
    if (linkedOnce.has(foodId)) {
      return [foodId];
    }

    linkedOnce.add(foodId);
    return [];
  });

  return new Set([
    ...references.flat().flatMap((reference) => (reference.foodId ? [reference.foodId] : [])),
    ...ownPortions.flatMap((portion) => (portion.ownerId ? [portion.ownerId] : [])),
    ...linkedTwice,
    ...foods.filter((food) => food.isFavorite).map((food) => food.id),
  ]);
}

function prepareReplacement(food: Food, seed: FoundationFoodSeed): Food {
  return food.prepareUpdate((record) => {
    record.name = seed.name;
    record.description = seed.description;
    record.barcode = undefined;
    record.calories = seed.calories;
    record.protein = seed.protein;
    record.carbs = seed.carbs;
    record.fat = seed.fat;
    record.fiber = seed.fiber;
    record.micros = seed.micros;
    record.gramsPerMl = foundationFoodDensity(seed.externalId);
    record.updatedAt = record.createdAt;
  });
}

function prepareDetachment(food: Food, replaced: ReplacedFood): Food {
  const micros = repairedMicros(food, replaced.row);
  const { updatedAt } = food;

  return food.prepareUpdate((record) => {
    record.externalId = undefined;
    record.micros = micros;
    record.updatedAt = updatedAt;
  });
}

export class FoundationFoodReplacement {
  static async run(): Promise<number> {
    if ((await findOutdated()).length === 0) {
      return 0;
    }

    const portion = await foundationFoodPortion();

    return await database.write(async () => {
      const foods = await findOutdated();
      const sharing = await fetchByIds<Food>(
        'foods',
        'external_id',
        foods.map((food) => food.externalId!)
      );
      const seededIds = oldestPerExternalId(sharing);
      const usedIds = await findUsedIds(foods);
      const seedLanguage =
        foods.map((food) => seededLocale(food, REPLACED.get(food.externalId!)!)).find(Boolean) ??
        EN_US;
      const genericIds = new Set(
        sharing
          .filter((food) => !food.deletedAt && hasCatalogueOnlyExternalId(food))
          .map((food) => food.externalId!)
      );
      const keptLanguages = new Map<string, string>();

      const updates = foods.map((food) => {
        const externalId = food.externalId!;
        const replaced = REPLACED.get(externalId)!;
        const language = languageOf(food, replaced, seedLanguage);
        const pristine =
          (isUntouched(food) && seededIds.has(food.id)) ||
          (seededLocale(food, replaced) !== undefined && holdsSeedValues(food, replaced.row));

        if (pristine && !usedIds.has(food.id)) {
          genericIds.add(externalId);
          return prepareReplacement(food, genericSeed(externalId, language));
        }

        keptLanguages.set(externalId, language);
        return prepareDetachment(food, replaced);
      });

      const now = Date.now();
      const additions = [...keptLanguages]
        .filter(([externalId]) => !genericIds.has(externalId))
        .flatMap(([externalId, language]) =>
          prepareFoundationFood(genericSeed(externalId, language), portion.id, now)
        );

      for (const chunk of chunked([...updates, ...additions], MAX_BATCH_OPERATIONS)) {
        await database.batch(...chunk);
      }

      return updates.length;
    });
  }
}
