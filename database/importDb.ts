import { Q } from '@nozbe/watermelondb';
import { Platform } from 'react-native';

import {
  ASYNC_STORAGE_EXCLUDED_KEYS,
  ASYNC_STORAGE_NEVER_RESTORED_KEYS,
  isRestoreForcedOffSetting,
  RESTORE_ORDER,
} from '@/constants/exportImport';
import { getExportPlatform, isSameExportPlatform } from '@/constants/platform';
import { UNITS_SETTING_TYPE } from '@/constants/settings';
import { reloadApp } from '@/utils/app';
import { decrypt, encryptDatabaseValue } from '@/utils/encryption';
import { handleError } from '@/utils/handleError';
import { isLegacyV1Dump } from '@/utils/legacyV1Backup';
import { parseDatabaseExportJson } from '@/utils/optical/gameBoyExport';
import { normalizeTimezoneToOffset } from '@/utils/timezone';
import { parseWorkoutInsightsType } from '@/utils/workoutInsightsType';
import { resetWidgets } from '@/widgets/resetWidgets';

import { replaceAppAsyncStorage } from './asyncStorageReset';
import { normalizeCycleDataForImport } from './cycleImportNormalization';
import { encryptCycleText } from './cyclePayload';
import { database } from './database-instance';
import { updateNutritionLogCountBaseline } from './dbDurability';
import { waitForBootMigrations } from './dbReady';
import {
  decryptNutritionLogSnapshotRow,
  encryptNutritionLogSnapshot,
  encryptOptionalString,
  encryptUserMetricFields,
  type NutritionLogSnapshotPlain,
  readPlainNutritionLogSnapshotRow,
  readSavedForLaterGroupNote,
} from './encryptionHelpers';
import { findImportedCurrentUserSyncId, markImportedProfileOnboarded } from './importCurrentUser';
import { restoreLegacyV1Database } from './legacyV1Import';
import { createPreRestoreBackup } from './preMigrationBackup';
import { prepareLocalCreateFromRaw } from './prepareLocalCreateFromRaw';
import { validateExportDump, type ValidationResult } from './schemaToZod';
import { AppExerciseCatalogueService } from './services/AppExerciseCatalogueService';
import { ExerciseService } from './services/ExerciseService';
import { FoodPortionService } from './services/FoodPortionService';
import { MuscleService } from './services/MuscleService';
import { normalizeWorkoutSetCompletionForImport } from './workoutSetImportNormalization';

export type ExportDump = {
  _exportVersion: number;
  [tableName: string]: unknown;
};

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

function isPlainNutritionSnapshotRow(raw: ImportRow): boolean {
  return NUTRITION_SNAPSHOT_NUMBER_KEYS.every((key) => typeof raw[key] === 'number');
}

async function prepareSavedForLaterGroupCreate(
  collection: any,
  raw: ImportRow,
  oldId: string
): Promise<any> {
  const notePlain = await readSavedForLaterGroupNote(raw);
  const noteRaw = await encryptOptionalString(notePlain);
  return collection.prepareCreate((rec: any) => {
    rec._raw.id = oldId;
    rec.name = String(raw.name ?? '');
    rec.noteRaw = noteRaw || undefined;
    rec.originalMealType = String(raw.original_meal_type ?? 'other');
    rec.originalDate = Number(raw.original_date);
    rec.timezone = raw.timezone != null ? String(raw.timezone) : undefined;
    rec.createdAt = Number(raw.created_at);
    rec.updatedAt = Number(raw.updated_at);
    if (raw.deleted_at != null) {
      rec.deletedAt = Number(raw.deleted_at);
    }
  });
}

async function readSavedForLaterItemSnapshot(raw: ImportRow): Promise<NutritionLogSnapshotPlain> {
  if (raw._decrypted === true || isPlainNutritionSnapshotRow(raw)) {
    return readPlainNutritionLogSnapshotRow(raw);
  }

  return decryptNutritionLogSnapshotRow(raw);
}

async function prepareSavedForLaterItemCreate(
  collection: any,
  raw: ImportRow,
  oldId: string
): Promise<any> {
  const snapshot = await readSavedForLaterItemSnapshot(raw);
  const encrypted = await encryptNutritionLogSnapshot(snapshot);
  return collection.prepareCreate((rec: any) => {
    rec._raw.id = oldId;
    rec.groupId = String(raw.group_id ?? '');
    if (raw.food_id != null) {
      rec.foodId = String(raw.food_id);
    }

    rec.amount = Number(raw.amount);
    if (raw.portion_id != null) {
      rec.portionId = String(raw.portion_id);
    }

    rec.loggedFoodNameRaw = encrypted.loggedFoodName;
    rec.loggedCaloriesRaw = encrypted.loggedCalories;
    rec.loggedProteinRaw = encrypted.loggedProtein;
    rec.loggedCarbsRaw = encrypted.loggedCarbs;
    rec.loggedFatRaw = encrypted.loggedFat;
    rec.loggedFiberRaw = encrypted.loggedFiber;
    rec.loggedMicrosRaw = encrypted.loggedMicrosJson;
    if (raw.logged_meal_name != null) {
      rec.loggedMealName = String(raw.logged_meal_name);
    }

    if (raw.original_group_id != null) {
      rec.originalGroupId = String(raw.original_group_id);
    }

    rec.createdAt = Number(raw.created_at);
    rec.updatedAt = Number(raw.updated_at);
    if (raw.deleted_at != null) {
      rec.deletedAt = Number(raw.deleted_at);
    }
  });
}

const CYCLE_PAYLOAD_TABLES = new Set(['cycle_periods', 'cycle_day_logs', 'cycle_contexts']);

export async function restoreDatabase(dump: string, decryptionPhrase?: string): Promise<void> {
  let jsonString = dump;
  if (decryptionPhrase && decryptionPhrase.trim()) {
    jsonString = await decrypt(jsonString, decryptionPhrase.trim());
  }

  const parsed: unknown = parseDatabaseExportJson(jsonString);

  if (isLegacyV1Dump(parsed)) {
    await restoreLegacyV1Database(parsed);
    return;
  }

  normalizeWorkoutSetCompletionForImport(parsed);

  normalizeCycleDataForImport(parsed);

  if (
    isImportRow(parsed) &&
    typeof parsed._exportVersion === 'number' &&
    parsed._exportVersion < 16
  ) {
    for (const table of ['workout_log_sets', 'workout_template_sets'] as const) {
      const rows = parsed[table];
      if (Array.isArray(rows)) {
        for (const row of rows) {
          if (!isImportRow(row)) {
            continue;
          }

          if (row.set_type == null) {
            row.set_type = row.is_drop_set ? 'drop_set' : 'normal';
          }

          delete row.is_drop_set;
        }
      }
    }
  }

  const validationResult: ValidationResult = validateExportDump(parsed);

  if (!validationResult.success) {
    const details = validationResult.details;
    const errorMessage = `Export validation failed with ${details.length} error(s):\n${details.slice(0, 10).join('\n')}${details.length > 10 ? '\n...and more' : ''}`;

    handleError(new Error(errorMessage), 'importDb.validateExport');

    throw new Error(errorMessage);
  }

  const dbData: ExportDump = validationResult.data as ExportDump;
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

    const rows = (dbData as Record<string, unknown>)[tableName];
    if (!Array.isArray(rows)) {
      continue;
    }

    for (const row of rows) {
      const raw = { ...(row as Record<string, unknown>) };
      const oldId = raw.id as string | undefined;
      if (!oldId) {
        continue;
      }

      if (raw._status === 'deleted') {
        continue;
      }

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

      if (tableName === 'user_metrics') {
        const value = Number(raw.value);
        const unit = raw.unit != null ? String(raw.unit) : '';
        const date = Number(raw.date);
        const supplementId = raw.supplement_id != null ? String(raw.supplement_id) : undefined;
        const encrypted = await encryptUserMetricFields({ value, unit, date });
        createOperations.push(
          collection.prepareCreate((rec: any) => {
            rec._raw.id = oldId;
            rec.type = raw.type;
            if (raw.external_id != null) {
              rec.externalId = String(raw.external_id);
            }

            rec.supplementId = supplementId;
            if (raw.scale_reading_id != null) {
              rec.scaleReadingId = String(raw.scale_reading_id);
            }

            rec.valueRaw = encrypted.value;
            rec.unitRaw = encrypted.unit;
            rec.date = date;
            rec.timezone = raw.timezone != null ? String(raw.timezone) : '';
            rec.createdAt = Number(raw.created_at);
            rec.updatedAt = Number(raw.updated_at);
            if (raw.deleted_at != null) {
              rec.deletedAt = Number(raw.deleted_at);
            }
          })
        );
        continue;
      }

      if (tableName === 'nutrition_logs') {
        const foodId = raw.food_id as string;
        const portionId = raw.portion_id != null ? (raw.portion_id as string) : undefined;
        const snapshot = readPlainNutritionLogSnapshotRow(raw);
        const encrypted = await encryptNutritionLogSnapshot(snapshot);
        createOperations.push(
          collection.prepareCreate((rec: any) => {
            rec._raw.id = oldId;
            rec.foodId = foodId;
            rec.type = raw.type;
            rec.amount = Number(raw.amount);
            rec.portionId = portionId;
            if (raw.entered_unit != null) {
              rec.enteredUnit = String(raw.entered_unit);
            }

            if (raw.entered_amount != null) {
              rec.enteredAmount = Number(raw.entered_amount);
            }

            rec.loggedFoodNameRaw = encrypted.loggedFoodName;
            rec.loggedCaloriesRaw = encrypted.loggedCalories;
            rec.loggedProteinRaw = encrypted.loggedProtein;
            rec.loggedCarbsRaw = encrypted.loggedCarbs;
            rec.loggedFatRaw = encrypted.loggedFat;
            rec.loggedFiberRaw = encrypted.loggedFiber;
            rec.loggedMicrosRaw = encrypted.loggedMicrosJson;
            rec.date = Number(raw.date);
            rec.timezone = raw.timezone != null ? String(raw.timezone) : undefined;
            if (raw.group_id != null) {
              rec.groupId = String(raw.group_id);
            }

            if (raw.logged_meal_name != null) {
              rec.loggedMealName = String(raw.logged_meal_name);
            }

            if (raw.external_id != null) {
              rec.externalId = String(raw.external_id);
            }

            if (raw.snapshot_basis != null) {
              rec.snapshotBasis = String(raw.snapshot_basis);
            }

            if (raw.logged_nutriscore != null) {
              rec.loggedNutriscore = String(raw.logged_nutriscore);
            }

            if (raw.logged_ecoscore != null) {
              rec.loggedEcoscore = String(raw.logged_ecoscore);
            }

            if (raw.logged_nova_group != null) {
              rec.loggedNovaGroup = Number(raw.logged_nova_group);
            }

            rec.createdAt = Number(raw.created_at);
            rec.updatedAt = Number(raw.updated_at);
            if (raw.deleted_at != null) {
              rec.deletedAt = Number(raw.deleted_at);
            }
          })
        );
        continue;
      }

      if (tableName === 'saved_for_later_groups') {
        createOperations.push(await prepareSavedForLaterGroupCreate(collection, raw, oldId));
        continue;
      }

      if (tableName === 'saved_for_later_items') {
        createOperations.push(await prepareSavedForLaterItemCreate(collection, raw, oldId));
        continue;
      }

      if (tableName === 'nutrition_checkins' && dbData._exportVersion < 2) {
        raw.completed = false;
      }

      if (raw._decrypted === true) {
        if (CYCLE_PAYLOAD_TABLES.has(tableName) && typeof raw.payload === 'string') {
          raw.payload = await encryptCycleText(raw.payload);
        } else if (tableName === 'menstrual_cycles' && typeof raw.config === 'string') {
          raw.config = await encryptCycleText(raw.config);
        } else if (
          (tableName === 'scale_readings' || tableName === 'meal_prep_records') &&
          typeof raw.payload === 'string'
        ) {
          raw.payload = await encryptDatabaseValue(raw.payload);
        }
      }

      // These rows have already passed schema-derived Zod validation and use physical database
      // column names. Raw creation sanitizes against the collection schema, so model property
      // aliases and computed getters are deliberately bypassed.
      createOperations.push(prepareLocalCreateFromRaw(collection, raw));
    }
  }

  const settingsRows = Array.isArray((dbData as any).settings) ? (dbData as any).settings : [];
  const backupHasUnitSystem = settingsRows.some(
    (row: any) => row.type === UNITS_SETTING_TYPE && row.deleted_at == null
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

  if (asyncStorageData && typeof asyncStorageData === 'object') {
    const pairs: [string, string][] = Object.entries(
      asyncStorageData as Record<string, string | null>
    )
      .filter(
        ([key, value]) =>
          value != null &&
          !ASYNC_STORAGE_NEVER_RESTORED_KEYS.has(key) &&
          !ASYNC_STORAGE_EXCLUDED_KEYS.has(key)
      )
      .map(([key, value]) => [key, value as string]);
    await replaceAppAsyncStorage(pairs, ASYNC_STORAGE_EXCLUDED_KEYS);
  } else {
    await markImportedProfileOnboarded(findImportedCurrentUserSyncId(dbData));
  }

  // On web, force Loki to persist to IndexedDB before triggering a page reload.
  // LokiJS autosaves every 500ms; if the reload fires before the first autosave
  // the just-imported data disappears from IDB and the app boots with an empty DB.
  if (Platform.OS === 'web') {
    const adapter = database.adapter as any;
    const loki = adapter?.underlyingAdapter?._driver?.loki ?? adapter?._driver?.loki;
    if (loki) {
      await new Promise<void>((resolve) => {
        loki.saveDatabase(() => resolve());
      });
    }
  }

  await updateNutritionLogCountBaseline();

  await resetWidgets();
  await reloadApp();
}
