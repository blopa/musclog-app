import { Q } from '@nozbe/watermelondb';

import {
  ASYNC_STORAGE_EXCLUDED_KEYS,
  ASYNC_STORAGE_NEVER_RESTORED_KEYS,
  isRestoreForcedOffSetting,
  RESTORE_ORDER,
} from '@/constants/exportImport';
import { getExportPlatform, isSameExportPlatform } from '@/constants/platform';
import { UNITS_SETTING_TYPE } from '@/constants/settings';
import { leaveCloud } from '@/services/cloud/leaveCloud';
import { reloadApp } from '@/utils/app';
import { decrypt } from '@/utils/encryption';
import { handleError } from '@/utils/handleError';
import { isLegacyV1Dump } from '@/utils/legacyV1Backup';
import { parseDatabaseExportJson } from '@/utils/optical/gameBoyExport';
import type { Damage } from '@/utils/rows/damage';
import { reportMessage } from '@/utils/sentry';
import { normalizeTimezoneToOffset } from '@/utils/timezone';
import { parseWorkoutInsightsType } from '@/utils/workoutInsightsType';
import { resetWidgets } from '@/widgets/resetWidgets';

import { replaceAppAsyncStorage } from './asyncStorageReset';
import { type BackupContents, readBackup } from './backupFile';
import { normalizeCycleDataForImport } from './cycleImportNormalization';
import { encryptCycleText } from './cyclePayload';
import { database } from './database-instance';
import { updateNutritionLogCountBaseline } from './dbDurability';
import { waitForBootMigrations } from './dbReady';
import { flushWebDatabase } from './flushWebDatabase';
import { findImportedCurrentUserSyncId, markImportedProfileOnboarded } from './importCurrentUser';
import { restoreLegacyV1Database } from './legacyV1Import';
import { openRow, sealRow, TABLES_KEPT_SEALED } from './portableRows';
import { createPreRestoreBackup } from './preMigrationBackup';
import { prepareLocalCreateFromRaw } from './prepareLocalCreateFromRaw';
import { AppExerciseCatalogueService } from './services/AppExerciseCatalogueService';
import { ExerciseService } from './services/ExerciseService';
import { FoodPortionService } from './services/FoodPortionService';
import { MuscleService } from './services/MuscleService';
import { normalizeWorkoutSetCompletionForImport } from './workoutSetImportNormalization';

type ImportRow = Record<string, unknown>;

function isImportRow(value: unknown): value is ImportRow {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const NUTRITION_SNAPSHOT_NUMBER_KEYS = [
  'logged_calories',
  'logged_protein',
  'logged_carbs',
  'logged_fat',
  'logged_fiber',
] as const;

async function sealImportedRow(tableName: string, raw: ImportRow): Promise<ImportRow> {
  if (TABLES_KEPT_SEALED.has(tableName) && raw._decrypted !== true) {
    return raw;
  }

  const isSealed =
    raw._decrypted !== true &&
    (tableName === 'saved_for_later_groups' ||
      (tableName === 'saved_for_later_items' &&
        !NUTRITION_SNAPSHOT_NUMBER_KEYS.every((key) => typeof raw[key] === 'number')));

  return sealRow(tableName, isSealed ? await openRow(tableName, raw) : raw);
}

const CYCLE_PAYLOAD_TABLES = new Set(['cycle_periods', 'cycle_day_logs', 'cycle_contexts']);

const SET_TYPE_EXPORT_VERSION = 16;

function normalizeSetTypesForImport(parsed: unknown): void {
  if (
    !isImportRow(parsed) ||
    typeof parsed._exportVersion !== 'number' ||
    parsed._exportVersion >= SET_TYPE_EXPORT_VERSION
  ) {
    return;
  }

  for (const table of ['workout_log_sets', 'workout_template_sets'] as const) {
    const rows = parsed[table];

    for (const row of Array.isArray(rows) ? rows.filter(isImportRow) : []) {
      row.set_type ??= row.is_drop_set ? 'drop_set' : 'normal';
      delete row.is_drop_set;
    }
  }
}

export type AskToContinue = (damage: Damage) => Promise<boolean>;

export interface RestoreOptions {
  decryptionPhrase?: string;
  askToContinue: AskToContinue;
}

function readCurrentBackup(parsed: unknown): { backup: BackupContents; damage: Damage | null } {
  normalizeWorkoutSetCompletionForImport(parsed);
  normalizeCycleDataForImport(parsed);
  normalizeSetTypesForImport(parsed);

  const reading = readBackup(parsed);

  if ('problems' in reading) {
    const { problems } = reading;
    const error = new Error(
      [`This backup cannot be read (${problems.length} problems)`, ...problems.slice(0, 10)].join(
        '\n'
      )
    );
    handleError(error, 'importDb.readBackup');
    throw error;
  }

  return reading;
}

export async function restoreDatabase(
  dump: string,
  { decryptionPhrase, askToContinue }: RestoreOptions
): Promise<boolean> {
  let jsonString = dump;
  if (decryptionPhrase && decryptionPhrase.trim()) {
    jsonString = await decrypt(jsonString, decryptionPhrase.trim());
  }

  const parsed: unknown = parseDatabaseExportJson(jsonString);

  if (isLegacyV1Dump(parsed)) {
    await restoreLegacyV1Database(parsed);
    return true;
  }

  const { backup: dbData, damage } = readCurrentBackup(parsed);

  if (damage) {
    reportMessage('restore-damaged-backup');

    if (!(await askToContinue(damage))) {
      return false;
    }
  }

  const importBleDevices = isSameExportPlatform(dbData._exportPlatform, getExportPlatform());

  const asyncStorageData = dbData._async_storage_;

  const preWipeUnitsRows = await database
    .get('settings')
    .query(Q.where('type', UNITS_SETTING_TYPE), Q.where('deleted_at', Q.eq(null)))
    .fetch();
  const preWipeUnitsValue: string =
    preWipeUnitsRows.length > 0 ? (preWipeUnitsRows[0] as any).value : '0';

  const createOperations: any[] = [];

  for (const tableName of RESTORE_ORDER) {
    if (tableName === 'ble_devices' && !importBleDevices) {
      continue;
    }

    const collection = database.get(tableName as any);

    for (const row of dbData.tables[tableName] ?? []) {
      const raw = { ...row };

      if (tableName === 'settings' && isRestoreForcedOffSetting(String(raw.type))) {
        continue;
      }

      if (typeof raw.timezone === 'string' && raw.timezone) {
        const instantMs = Number(raw.started_at ?? raw.date ?? raw.created_at ?? Date.now());
        raw.timezone = normalizeTimezoneToOffset(raw.timezone, new Date(instantMs));
      }

      if (tableName === 'workout_templates') {
        const newVal = raw.workout_insights_type;
        const oldVal = raw.volume_calculation_type ?? raw.volumeCalculationType;

        if (newVal != null) {
          raw.workout_insights_type = parseWorkoutInsightsType(String(newVal));
        } else if (oldVal != null) {
          raw.workout_insights_type = parseWorkoutInsightsType(String(oldVal));
        }

        delete raw.volume_calculation_type;
        delete raw.volumeCalculationType;
      }

      if (tableName === 'nutrition_checkins' && dbData._exportVersion < 2) {
        raw.completed = false;
      }

      if (raw._decrypted === true) {
        if (CYCLE_PAYLOAD_TABLES.has(tableName) && typeof raw.payload === 'string') {
          raw.payload = await encryptCycleText(raw.payload);
        } else if (tableName === 'menstrual_cycles' && typeof raw.config === 'string') {
          raw.config = await encryptCycleText(raw.config);
        }
      }

      // These rows have already passed schema-derived Zod validation and use physical database
      // column names. Raw creation sanitizes against the collection schema, so model property
      // aliases and computed getters are deliberately bypassed.
      createOperations.push(
        prepareLocalCreateFromRaw(collection, await sealImportedRow(tableName, raw))
      );
    }
  }

  const backupHasUnitSystem = (dbData.tables.settings ?? []).some(
    (row) => row.type === UNITS_SETTING_TYPE && row.deleted_at == null
  );
  if (!backupHasUnitSystem) {
    const now = Date.now();
    createOperations.push(
      database.get('settings').prepareCreate((rec: any) => {
        rec.type = UNITS_SETTING_TYPE;
        rec.value = preWipeUnitsValue;
        rec.createdAt = now;
        rec.updatedAt = now;
      })
    );
  }

  await waitForBootMigrations();

  await createPreRestoreBackup();
  await leaveCloud();

  // Phase 2: Wipe the database completely before restoring.
  // unsafeResetDatabase() clears both the underlying adapter (LokiJS on web, SQLite on
  // native) and WatermelonDB's JS record caches in one step. This avoids two bugs that
  // arise from manual delete+create approaches:
  //   1. "sent over the bridge, but it's not cached" — observers fire between the delete
  //      and create transactions and leave the JS cache out of sync with the adapter.
  //   2. "Duplicate key" — LokiJS does not guarantee destroy-before-create ordering
  //      within a combined batch, so re-inserting the same IDs fails.
  // On web, unsafeResetDatabase() must be called inside a write block.
  await database.write(async () => {
    await database.unsafeResetDatabase();
  });

  if (createOperations.length > 0) {
    await database.write(async () => {
      await database.batch(createOperations);
    });
  }

  const muscleNameToId = await MuscleService.seedMuscles();

  if (dbData._exportVersion < 2) {
    await ExerciseService.backfillExerciseSources();
  }

  await AppExerciseCatalogueService.sync(muscleNameToId);
  await MuscleService.backfillExerciseMuscles(muscleNameToId);

  if (dbData._exportVersion < 3) {
    await FoodPortionService.backfillPortionSources();

    const workoutLogs = await database.get('workout_logs').query().fetch();
    if (workoutLogs.length > 0) {
      const now = Date.now();
      await database.write(async () => {
        await database.batch(
          workoutLogs.map((log: any) =>
            log.prepareUpdate((l: any) => {
              l.totalVolume = null;
              l.updatedAt = now;
            })
          )
        );
      });
    }
  }

  if (asyncStorageData) {
    const pairs: [string, string][] = Object.entries(asyncStorageData)
      .filter(
        ([key, value]) =>
          value != null &&
          !ASYNC_STORAGE_NEVER_RESTORED_KEYS.has(key) &&
          !ASYNC_STORAGE_EXCLUDED_KEYS.has(key)
      )
      .map(([key, value]) => [key, value as string]);
    await replaceAppAsyncStorage(pairs, ASYNC_STORAGE_EXCLUDED_KEYS);
  } else {
    await markImportedProfileOnboarded(findImportedCurrentUserSyncId(dbData.tables));
  }

  await flushWebDatabase();

  await updateNutritionLogCountBaseline();

  await resetWidgets();
  await reloadApp();
  return true;
}
