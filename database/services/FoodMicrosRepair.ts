import { Q } from '@nozbe/watermelondb';

import usdaFoundationFoods from '@/data/usda_foundation_foods.json';
import { database } from '@/database/database-instance';
import Food, { type MicrosData } from '@/database/models/Food';
import { chunked, fetchByIds, MAX_BATCH_OPERATIONS } from '@/database/queryByIds';
import { isUntouched } from '@/utils/bundledText';
import {
  type FoundationFoodSeedRow,
  parseFoundationFoodSeed,
  SEED_MICRO_COLUMNS,
  seedNumber,
} from '@/utils/foundationFoodSeed';

const EXTERNAL_SOURCES = ['ai', 'openfood', 'usda', 'musclog'];
const OWN_RULE_SOURCES = ['cnf', 'foundation'];
const UNSTATED_WHEN_ZERO = ['sugar', 'saturatedFat', 'sodium'] as const;

type MicroKey = keyof MicrosData;

function repairExternalMicros(stored: MicrosData): MicrosData | undefined {
  const zeros = UNSTATED_WHEN_ZERO.filter((key) => stored[key] === 0);
  if (zeros.length === 0) {
    return undefined;
  }

  const micros = { ...stored };
  for (const key of zeros) {
    delete micros[key];
  }

  return micros;
}

function repairFoundationMicros(
  stored: MicrosData,
  row: FoundationFoodSeedRow
): MicrosData | undefined {
  const seed = parseFoundationFoodSeed(row, 'usda');
  const micros = { ...stored };
  let changed = false;

  for (const [column, name] of Object.entries(SEED_MICRO_COLUMNS)) {
    const key = name as MicroKey;
    const value = micros[key];
    const next: number | undefined = seed.micros[key];

    if (value === 0 && next === undefined) {
      delete micros[key];
      changed = true;
    } else if (next !== undefined && value === seedNumber(row[column]) && value !== next) {
      micros[key] = next;
      changed = true;
    }
  }

  return changed ? micros : undefined;
}

function usdaRowsByExternalId(): Map<string, FoundationFoodSeedRow> {
  const rows = new Map<string, FoundationFoodSeedRow>();
  for (const row of usdaFoundationFoods as FoundationFoodSeedRow[]) {
    const externalId = String(row.external_id ?? '');
    if (externalId && !rows.has(externalId)) {
      rows.set(externalId, row);
    }
  }

  return rows;
}

export class FoodMicrosRepair {
  static async run(): Promise<number> {
    const seedRows = usdaRowsByExternalId();

    return await database.write(async () => {
      const external = await database
        .get<Food>('foods')
        .query(
          Q.or(Q.where('source', Q.oneOf(EXTERNAL_SOURCES)), Q.where('is_ai_generated', true)),
          Q.where('deleted_at', Q.eq(null))
        )
        .fetch();
      const foundation = await fetchByIds<Food>(
        'foods',
        'external_id',
        [...seedRows.keys()],
        Q.where('source', 'foundation'),
        Q.where('deleted_at', Q.eq(null))
      );

      const repairs = [
        ...external
          .filter((food) => !OWN_RULE_SOURCES.includes(food.source ?? ''))
          .map((food) => ({
            food,
            micros: repairExternalMicros(food.micros ?? {}),
          })),
        ...foundation.map((food) => ({
          food,
          micros: repairFoundationMicros(food.micros ?? {}, seedRows.get(food.externalId!)!),
        })),
      ];

      const now = Date.now();
      const updates = repairs.flatMap(({ food, micros }) => {
        if (!micros) {
          return [];
        }

        const untouched = isUntouched(food);

        return [
          food.prepareUpdate((record) => {
            record.micros = micros;
            record.updatedAt = untouched ? record.createdAt : now;
          }),
        ];
      });

      for (const chunk of chunked(updates, MAX_BATCH_OPERATIONS)) {
        await database.batch(...chunk);
      }

      return updates.length;
    });
  }
}
