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
const EVERY_SODIUM_IS_IN_MG = 0;

type Snapshot = NutritionLog | SavedForLaterItem;
type Diary<Row extends Snapshot = Snapshot> = { row: Row; stored: MicrosData; micros: MicrosData };

function sodiumInMgAboveG(food: Food, knownToBeInMg: boolean): number | undefined {
  if (knownToBeInMg) {
    return EVERY_SODIUM_IS_IN_MG;
  }

  return food.source === 'musclog' ? musclogSodiumAboveG : undefined;
}

function foodInGrams(food: Food, stored: MicrosData, cutoffMs: number): MicrosData {
  if (!IMPORTED_SOURCES.has(food.source ?? '') || food.updatedAt >= cutoffMs) {
    return stored;
  }

  const neverEdited = food.source === 'musclog' && isUntouched(food);

  return repairMilligramsAsGrams(stored, sodiumInMgAboveG(food, neverEdited)) ?? stored;
}

function snapshotInGrams(
  { row, micros }: Diary,
  food: Food | undefined,
  foodSodiumThatWasInMg: number | undefined,
  cutoffMs: number
): MicrosData {
  if (!food || !IMPORTED_SOURCES.has(food.source ?? '') || row.updatedAt >= cutoffMs) {
    return micros;
  }

  const copiedFromFood = micros.sodium !== undefined && micros.sodium === foodSodiumThatWasInMg;

  return repairMilligramsAsGrams(micros, sodiumInMgAboveG(food, copiedFromFood)) ?? micros;
}

const ownerOf = (food: Food | undefined): StoredMicrosOwner => ({
  typedByHand: food !== undefined && (!food.source || food.source === 'user'),
  isPerServing: food?.nutritionBasis === 'per_serving',
});

function repairFoods(foods: Food[], cutoffMs: number) {
  const read = foods.map((food) => {
    const stored = food.micros ?? {};

    return { food, stored, inGrams: foodInGrams(food, stored, cutoffMs) };
  });

  return {
    sodiumThatWasInMg: new Map(
      read.flatMap(({ food, stored, inGrams }) =>
        stored.sodium !== undefined && inGrams.sodium !== stored.sodium
          ? [[food.id, stored.sodium] as const]
          : []
      )
    ),
    repairs: read.flatMap(({ food, stored, inGrams }) => {
      const micros = repairStoredMicros(inGrams, { ...ownerOf(food), macros: food }) ?? inGrams;

      return micros === stored ? [] : [{ food, micros }];
    }),
  };
}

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

async function convertOneXDiary(logs: Diary<NutritionLog>[]): Promise<Diary<NutritionLog>[]> {
  const birth = await databaseBirth();
  if (birth === undefined) {
    return logs;
  }

  const candidates: { diary: Diary<NutritionLog>; entry: OneXDiaryEntry }[] = [];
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

  const planned = planOneXDiaryRepair(candidates.map(({ entry }) => entry));
  const converted = new Map(candidates.map(({ diary }, index) => [diary, planned[index]]));

  return logs.map((diary) => ({ ...diary, micros: converted.get(diary) ?? diary.micros }));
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
      const { repairs: foodRepairs, sodiumThatWasInMg } = repairFoods(foods, cutoffMs);

      const logs = await readDiary(
        await database.get<NutritionLog>('nutrition_logs').query(HAS_MICROS).fetch()
      );
      const saved = await readDiary(
        await database.get<SavedForLaterItem>('saved_for_later_items').query(HAS_MICROS).fetch()
      );
      const foodOf = ({ row }: Diary) => foodsById.get(row.foodId ?? '');
      const inGrams = <Row extends Snapshot>(diary: Diary<Row>): Diary<Row> => {
        const food = foodOf(diary);
        const foodSodium = sodiumThatWasInMg.get(food?.id ?? '');

        return { ...diary, micros: snapshotInGrams(diary, food, foodSodium, cutoffMs) };
      };

      const diary: Diary[] = [
        ...(await convertOneXDiary(logs.map(inGrams))),
        ...saved.map(inGrams),
      ];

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
