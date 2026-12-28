import { type Model, Q } from '@nozbe/watermelondb';

import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import { decryptJson, decryptNumber, encryptJson } from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import type SavedForLaterItem from '@/database/models/SavedForLaterItem';
import { isUntouched } from '@/utils/bundledText';
import { yieldToUi } from '@/utils/flushLoadingPaint';
import { repairMilligramsAsGrams } from '@/utils/mgAsGrams';
import {
  isOneXDiaryMicros,
  type OneXDiaryEntry,
  planOneXDiaryRepair,
} from '@/utils/oneXDiaryRepair';
import { nutritionRules } from '@/utils/rules/nutrition';
import {
  hasValueOverCeiling,
  repairStoredMicros,
  type StoredMicrosOwner,
} from '@/utils/storedMicrosRepair';

const { musclogSodiumAboveG } = nutritionRules.microRepair;

const IMPORTED_SOURCES: ReadonlySet<string> = new Set(['openfood', 'usda', 'musclog']);
const TABLES_THE_UPGRADE_NEVER_BACKDATES = ['settings', 'food_portions', 'muscles'] as const;
const ROWS_PER_UI_YIELD = 50;
const HAS_MICROS = Q.where('logged_micros_json', Q.notEq(null));

type Snapshot = NutritionLog | SavedForLaterItem;
type Diary<Row extends Snapshot = Snapshot> = { row: Row; stored: MicrosData; micros: MicrosData };

function foodSodiumLimit(food: Food): number | undefined {
  if (food.source !== 'musclog') {
    return undefined;
  }

  return isUntouched(food) ? 0 : musclogSodiumAboveG;
}

function foodInGrams(food: Food, stored: MicrosData, cutoffMs: number): MicrosData {
  if (!IMPORTED_SOURCES.has(food.source ?? '') || food.updatedAt >= cutoffMs) {
    return stored;
  }

  return repairMilligramsAsGrams(stored, foodSodiumLimit(food)) ?? stored;
}

function snapshotInGrams(
  { row, micros }: Diary,
  food: Food | undefined,
  foodSodiumInMg: number | undefined,
  cutoffMs: number
): MicrosData {
  if (!food || !IMPORTED_SOURCES.has(food.source ?? '') || row.updatedAt >= cutoffMs) {
    return micros;
  }

  const copiedFromFood = micros.sodium !== undefined && micros.sodium === foodSodiumInMg;
  const storedLimit = food.source === 'musclog' ? musclogSodiumAboveG : undefined;

  return repairMilligramsAsGrams(micros, copiedFromFood ? 0 : storedLimit) ?? micros;
}

const ownerOf = (food: Food | undefined): StoredMicrosOwner => ({
  typedByHand: food !== undefined && (!food.source || food.source === 'user'),
  isPerServing: food?.nutritionBasis === 'per_serving',
});

async function readDiary<Row extends Snapshot>(rows: Row[]): Promise<Diary<Row>[]> {
  const diary: Diary<Row>[] = [];
  for (const [index, row] of rows.entries()) {
    if (index % ROWS_PER_UI_YIELD === 0) {
      await yieldToUi();
    }

    if (row.loggedMicrosRaw) {
      const stored = (await decryptJson(row.loggedMicrosRaw)) as MicrosData;
      diary.push({ row, stored, micros: stored });
    }
  }

  return diary;
}

async function databaseBirth(): Promise<number | undefined> {
  const firstRows = await Promise.all(
    TABLES_THE_UPGRADE_NEVER_BACKDATES.map((table) =>
      database
        .get<Model & { createdAt: number }>(table)
        .query(Q.where('created_at', Q.gt(0)), Q.sortBy('created_at', Q.asc), Q.take(1))
        .fetch()
    )
  );
  const births = firstRows.flatMap(([row]) => (row ? [row.createdAt] : []));

  return births.length > 0 ? Math.min(...births) : undefined;
}

async function convertOneXDiary(logs: Diary<NutritionLog>[]): Promise<void> {
  const birth = await databaseBirth();
  if (birth === undefined) {
    return;
  }

  const candidates: { diary: Diary; entry: OneXDiaryEntry }[] = [];
  for (const diary of logs) {
    const { row, micros } = diary;
    if (
      row.createdAt >= birth ||
      row.portionId != null ||
      !(row.amount > 0) ||
      row.snapshotBasis === 'per_serving' ||
      !isOneXDiaryMicros(micros)
    ) {
      continue;
    }

    const [carbs, fat] = await Promise.all([
      decryptNumber(row.loggedCarbsRaw),
      decryptNumber(row.loggedFatRaw),
    ]);
    candidates.push({ diary, entry: { micros, grams: row.amount, carbs, fat } });
  }

  planOneXDiaryRepair(candidates.map(({ entry }) => entry)).forEach((micros, index) => {
    if (micros) {
      candidates[index].diary.micros = micros;
    }
  });
}

async function snapshotMacros(row: Snapshot): Promise<StoredMicrosOwner['macros']> {
  const [protein, carbs, fat] = await Promise.all([
    decryptNumber(row.loggedProteinRaw),
    decryptNumber(row.loggedCarbsRaw),
    decryptNumber(row.loggedFatRaw),
  ]);

  return { protein, carbs, fat };
}

async function withoutImpossibleValues(
  { row, micros }: Diary,
  food: Food | undefined
): Promise<MicrosData> {
  const owner = ownerOf(food);
  const macros = hasValueOverCeiling(micros, owner) ? await snapshotMacros(row) : undefined;

  return repairStoredMicros(micros, { ...owner, macros }) ?? micros;
}

export class StoredMicrosRepair {
  static async run(cutoffMs: number): Promise<number> {
    return await database.write(async () => {
      const foods = await database.get<Food>('foods').query().fetch();
      const foodsById = new Map(foods.map((food) => [food.id, food]));
      const foodSodiumInMg = new Map<string, number>();
      const foodRepairs = foods.flatMap((food) => {
        const stored = food.micros ?? {};
        const inGrams = foodInGrams(food, stored, cutoffMs);
        if (stored.sodium !== undefined && inGrams.sodium !== stored.sodium) {
          foodSodiumInMg.set(food.id, stored.sodium);
        }

        const micros = repairStoredMicros(inGrams, { ...ownerOf(food), macros: food }) ?? inGrams;

        return micros === stored ? [] : [{ food, micros }];
      });

      const logs = await readDiary(
        await database.get<NutritionLog>('nutrition_logs').query(HAS_MICROS).fetch()
      );
      const saved = await readDiary(
        await database.get<SavedForLaterItem>('saved_for_later_items').query(HAS_MICROS).fetch()
      );
      const diary: Diary[] = [...logs, ...saved];
      const foodOf = ({ row }: Diary) => foodsById.get(row.foodId ?? '');
      for (const item of diary) {
        const food = foodOf(item);
        item.micros = snapshotInGrams(item, food, foodSodiumInMg.get(food?.id ?? ''), cutoffMs);
      }

      await convertOneXDiary(logs);

      const diaryRepairs: { row: Snapshot; cipher: string }[] = [];
      for (const item of diary) {
        const micros = await withoutImpossibleValues(item, foodOf(item));
        if (micros !== item.stored) {
          diaryRepairs.push({ row: item.row, cipher: await encryptJson({ ...micros }) });
        }
      }

      const repairedAt = Math.max(Date.now(), cutoffMs);
      const records: Model[] = [
        ...foodRepairs.map(({ food }) => food),
        ...diaryRepairs.map(({ row }) => row),
      ];
      await commitPrepared(database, records, () => [
        ...foodRepairs.map(({ food, micros }) => {
          const updatedAt =
            food.source === 'foundation' && isUntouched(food) ? food.createdAt : repairedAt;

          return food.prepareUpdate((record) => {
            record.micros = micros;
            record.updatedAt = updatedAt;
          });
        }),
        ...diaryRepairs.map(({ row, cipher }) =>
          row.prepareUpdate((record) => {
            record.loggedMicrosRaw = cipher;
            record.updatedAt = repairedAt;
          })
        ),
      ]);

      return records.length;
    });
  }
}
