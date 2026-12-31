import BUILT_IN_ROWS from '../../../../data/usda_foundation_foods.json';
import { FOOD_BUCKETS, foodBucket, FOODS } from '../../../../utils/cloud/documentKeys';
import { SHARED_FOOD_PROVIDERS } from '../../../../utils/cloud/sharedFoods';
import type { DocumentRows, SyncRow, SyncValue } from '../../../../utils/cloud/documentRows';
import {
  type FoundationFoodSeed,
  type FoundationFoodSeedRow,
  parseFoundationFoodSeed,
} from '../../../../utils/foundationFoodSeed';
import type { DocumentStore } from '../documentStore';
import { figure, isLive, words } from '../rows';
import { containsEveryWord, plain } from './textMatch';
import { ToolError } from './toolError';

const BUILT_IN_PREFIX = 'foundation:';
const ALL_BUCKETS = Array.from({ length: FOOD_BUCKETS }, (_, index) =>
  String(index).padStart(2, '0')
);

export interface FoodNutrients {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface KnownFood extends FoodNutrients {
  id: string;
  name: string;
  brand: string;
  description: string;
  isPerServing: boolean;
  isBuiltIn: boolean;
  servingId?: string;
  extras: Record<string, SyncValue | undefined>;
}

const seeds = (BUILT_IN_ROWS as FoundationFoodSeedRow[]).map((row) =>
  parseFoundationFoodSeed(row, 'usda')
);
const builtIn = new Map<string, FoundationFoodSeed>();

for (const seed of seeds) {
  const id = `${BUILT_IN_PREFIX}${seed.externalId}`;

  if (!builtIn.has(id)) {
    builtIn.set(id, seed);
  }
}

function fromSeed(id: string, seed: FoundationFoodSeed): KnownFood {
  const { name, description, calories, protein, carbs, fat, fiber, micros } = seed;

  return {
    id,
    name,
    brand: '',
    description,
    isPerServing: false,
    isBuiltIn: true,
    calories,
    protein,
    carbs,
    fat,
    fiber,
    extras: { logged_micros_json: JSON.stringify(micros) },
  };
}

function fromRow(row: SyncRow, links: readonly SyncRow[]): KnownFood {
  const isPerServing = row.nutrition_basis === 'per_serving';
  const serving = isPerServing
    ? links.find((link) => isLive(link) && link.food_id === row.id && link.is_default)
    : undefined;

  return {
    id: row.id,
    name: words(row, 'name'),
    brand: words(row, 'brand'),
    description: ownWords(row, 'description'),
    isPerServing,
    isBuiltIn: row.id.startsWith(BUILT_IN_PREFIX),
    servingId: serving && words(serving, 'food_portion_id'),
    calories: figure(row, 'calories'),
    protein: figure(row, 'protein'),
    carbs: figure(row, 'carbs'),
    fat: figure(row, 'fat'),
    fiber: figure(row, 'fiber'),
    extras: {
      logged_micros_json: row.micros_json,
      logged_nutriscore: row.nutriscore,
      logged_ecoscore: row.ecoscore,
      logged_nova_group: row.nova_group,
    },
  };
}

const PUBLIC_PROVIDERS: readonly string[] = SHARED_FOOD_PROVIDERS.filter(
  (provider) => provider !== 'foundation'
);

const ownWords = (row: SyncRow, column: string): string =>
  PUBLIC_PROVIDERS.includes(words(row, 'source')) ? '' : words(row, column);

const foodsIn = (bucket: DocumentRows): SyncRow[] => bucket.foods ?? [];

const LOOKS_LIKE_COLUMNS = ['calories', 'protein', 'carbs', 'fat', 'fiber', 'nutrition_basis'];

const looksLike = (row: SyncRow): string =>
  JSON.stringify([
    plain(words(row, 'name')),
    plain(words(row, 'brand')),
    ...LOOKS_LIKE_COLUMNS.map((column) => row[column] ?? null),
  ]);

function matchRank(wanted: string, texts: readonly string[]): number | null {
  const name = plain(texts[0] ?? '');

  if (!containsEveryWord(plain(texts.join(' ')), wanted)) {
    return null;
  }

  if (name === wanted) {
    return 0;
  }

  return name.startsWith(wanted) ? 1 : 2;
}

export class FoodShelf {
  constructor(private readonly documents: Pick<DocumentStore, 'read'>) {}

  async search(query: string, limit: number): Promise<KnownFood[]> {
    const wanted = plain(query);

    if (wanted === '') {
      return [];
    }

    const buckets = await this.documents.read(ALL_BUCKETS.map((key) => ({ kind: FOODS, key })));
    const matching = buckets
      .flatMap((bucket) =>
        foodsIn(bucket)
          .filter(isLive)
          .flatMap((row) => {
            const rank = matchRank(wanted, [words(row, 'name'), words(row, 'brand')]);
            return rank === null ? [] : [{ rank, row, links: bucket.food_food_portions ?? [] }];
          })
      )
      .sort((a, b) => a.row.updated_at - b.row.updated_at);
    const own = [...new Map(matching.map((match) => [looksLike(match.row), match])).values()].map(
      ({ rank, row, links }) => ({ rank, food: fromRow(row, links) })
    );
    const known = new Set(matching.map(({ row }) => row.id));
    const offered = [...builtIn]
      .filter(([id]) => !known.has(id))
      .flatMap(([id, seed]) => {
        const rank = matchRank(wanted, [seed.name, seed.description]);
        return rank === null ? [] : [{ rank: rank + 3, food: fromSeed(id, seed) }];
      });

    return [...own, ...offered]
      .sort((a, b) => a.rank - b.rank || a.food.name.length - b.food.name.length)
      .slice(0, limit)
      .map(({ food }) => food);
  }

  async take(ids: readonly string[]): Promise<Map<string, KnownFood>> {
    const keys = [...new Set(ids.map(foodBucket))];
    const buckets =
      keys.length > 0 ? await this.documents.read(keys.map((key) => ({ kind: FOODS, key }))) : [];
    const taken = new Map<string, KnownFood>();

    for (const id of ids) {
      const bucket = buckets[keys.indexOf(foodBucket(id))] ?? {};
      const row = foodsIn(bucket).find((candidate) => candidate.id === id && isLive(candidate));
      const seed = builtIn.get(id);

      if (!row && !seed) {
        throw new ToolError(
          `There is no food with food_id ${id}. Use find_food, or describe the food with a name, grams and nutrients.`
        );
      }

      taken.set(
        id,
        row
          ? fromRow(row, bucket.food_food_portions ?? [])
          : fromSeed(id, seed as FoundationFoodSeed)
      );
    }

    return taken;
  }
}
