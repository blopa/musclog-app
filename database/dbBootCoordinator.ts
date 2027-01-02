import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { isStaticExport } from '@/constants/platform';
import { SETTINGS } from '@/constants/settingDefinitions';
import { BootForegroundClock } from '@/database/bootForegroundClock';
import { startDbDurabilityMonitoring } from '@/database/dbDurability';
import {
  isDbReady,
  markDbReady,
  markDbReadyFailed,
  trackBootMigrations,
  waitForDbReady,
} from '@/database/dbReady';
import { markDbReadyWithDayStart } from '@/database/markDbReadyWithDayStart';
import { waitForPreMigrationBackup } from '@/database/preMigrationBackup';
import { AppExerciseCatalogueService } from '@/database/services/AppExerciseCatalogueService';
import { ComebackStateUpgrade } from '@/database/services/ComebackStateUpgrade';
import { ConfettiInteractionsBackfill } from '@/database/services/ConfettiInteractionsBackfill';
import { CycleDataEncryptionMigration } from '@/database/services/CycleDataEncryptionMigration';
import { CycleRecordPurge } from '@/database/services/CycleRecordPurge';
import { DuplicateFoodMerge } from '@/database/services/DuplicateFoodMerge';
import { ExerciseService } from '@/database/services/ExerciseService';
import { FoodDensityBackfill } from '@/database/services/FoodDensityBackfill';
import { FoodMicrosRepair } from '@/database/services/FoodMicrosRepair';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { FoodService } from '@/database/services/FoodService';
import { FoundationFoodReplacement } from '@/database/services/FoundationFoodReplacement';
import { ImportedActiveCaloriesPurge } from '@/database/services/ImportedActiveCaloriesPurge';
import { LegacyExerciseCatalogueMigration } from '@/database/services/LegacyExerciseCatalogueMigration';
import { LegacyWorkoutTemplateIdRepair } from '@/database/services/LegacyWorkoutTemplateIdRepair';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionHealthOwnershipMigration } from '@/database/services/NutritionHealthOwnershipMigration';
import { NutritionService } from '@/database/services/NutritionService';
import { SettingsService } from '@/database/services/SettingsService';
import { StoredMicrosRepair } from '@/database/services/StoredMicrosRepair';
import { TimezoneMigrationService } from '@/database/services/TimezoneMigrationService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { WorkoutSetStatusMigration } from '@/database/services/WorkoutSetStatusMigration';
import { loadAllLanguages } from '@/lang/bootLanguages';
import i18n from '@/lang/lang';
import { captureBootException } from '@/utils/bootErrorReporting';
import {
  advanceBootProgressStep,
  finishBootProgress,
  startBootProgress,
} from '@/utils/bootProgress';
import { isOnboardingCompleted } from '@/utils/onboardingService';

const DB_RESET_RACE_ERRORS = [
  'No driver with tag',
  'Cannot call database.adapter.underlyingAdapter while the database is being reset',
];
const DB_READY_PROBE_SLOW_REPORT_MS = 15_000;
const DB_READY_PROBE_MAX_ELAPSED_MS = 45_000;
const BOOT_MIGRATION_SLOW_REPORT_MS = 30_000;

type BootMigration = {
  tag: string;
  webOnly?: boolean;
  runOnce?: boolean;
  run: (cutoffMs: number) => Promise<unknown>;
};

type Cancelled = () => boolean;

const bootMigrationDoneKey = (tag: string) => `boot_migration_done:${tag}`;
const bootMigrationCutoffKey = (tag: string) => `boot_migration_cutoff:${tag}`;

function isDbReadyRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return DB_RESET_RACE_ERRORS.some((needle) => msg.includes(needle));
}

async function getRunOnceMigrationCutoff(tag: string): Promise<number> {
  const key = bootMigrationCutoffKey(tag);
  const existing = await AsyncStorage.getItem(key);
  const parsed = existing ? Number(existing) : NaN;
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }

  const cutoff = Date.now();
  await AsyncStorage.setItem(key, String(cutoff));
  return cutoff;
}

// Native WatermelonDB schema migrations can miss web/LokiJS data rewrites, so
// webOnly boot migrations cover those platform-specific gaps after boot.
// runOnce migrations record a stable cutoff because repeating them later could
// overwrite user-edited data with stale historical assumptions.
const BOOT_MIGRATIONS: BootMigration[] = [
  {
    tag: 'fixNegativeFiber',
    run: () =>
      Promise.all([
        NutritionGoalService.fixNegativeFiber().catch((err) =>
          captureBootException(err, 'NutritionGoalService.fixNegativeFiber')
        ),
        FoodService.fixNegativeFiber().catch((err) =>
          captureBootException(err, 'FoodService.fixNegativeFiber')
        ),
      ]),
  },
  {
    tag: 'NutritionService.fixNegativeFiber',
    runOnce: true,
    run: () => NutritionService.fixNegativeFiber(),
  },
  {
    tag: 'ExerciseService.backfillExerciseSources',
    // Watermelon's native SQL migration covered SQLite; LokiJS needs boot-time data repair.
    webOnly: true,
    run: () => ExerciseService.backfillExerciseSources(),
  },
  {
    tag: 'FoodPortionService.backfillPortionSources',
    // Watermelon's native SQL migration covered SQLite; LokiJS needs boot-time data repair.
    webOnly: true,
    run: () => FoodPortionService.backfillPortionSources(),
  },
  {
    tag: 'AppExerciseCatalogueService.syncIfStale',
    run: () => AppExerciseCatalogueService.syncIfStale(),
  },
  {
    tag: 'LegacyExerciseCatalogueMigration.run',
    run: () => LegacyExerciseCatalogueMigration.run(),
  },
  {
    tag: 'ExerciseService.backfillSearchText',
    run: () => ExerciseService.backfillSearchText(),
  },
  {
    tag: 'WorkoutSetStatusMigration.run',
    // Native rows are rewritten by migration-v26. LokiJS ignores unsafe SQL, so web performs
    // the same rewrite in bounded batches once; an interrupted run resumes from null statuses.
    webOnly: true,
    runOnce: true,
    run: () => WorkoutSetStatusMigration.run(),
  },
  {
    tag: 'FoundationFoodReplacement.run',
    run: () => FoundationFoodReplacement.run(),
  },
  {
    tag: 'FoodDensityBackfill.run',
    run: () => FoodDensityBackfill.run(),
  },
  {
    tag: 'FoodMicrosRepair.run',
    runOnce: true,
    run: () => FoodMicrosRepair.run(),
  },
  {
    tag: 'StoredMicrosRepair.run',
    runOnce: true,
    run: (cutoffMs) => StoredMicrosRepair.run(cutoffMs),
  },
  {
    tag: 'DuplicateFoodMerge.run',
    runOnce: true,
    run: () => DuplicateFoodMerge.run(),
  },
  {
    tag: 'CycleDataEncryptionMigration.run',
    run: () => CycleDataEncryptionMigration.run(),
  },
  {
    tag: 'NutritionHealthOwnershipMigration.run',
    run: () => NutritionHealthOwnershipMigration.run(),
  },
  {
    tag: 'CycleRecordPurge.purgeDeleted',
    run: () => CycleRecordPurge.purgeDeleted(),
  },
  {
    tag: 'ImportedActiveCaloriesPurge.run',
    run: () => ImportedActiveCaloriesPurge.run(),
  },
  {
    tag: 'LegacyWorkoutTemplateIdRepair.run',
    runOnce: true,
    run: () => LegacyWorkoutTemplateIdRepair.run(),
  },
  {
    tag: 'WorkoutService.backfillNullTotalVolumes',
    run: () => WorkoutService.backfillNullTotalVolumes(),
  },
  {
    tag: 'UserMetricService.backfillTimezoneOffsets',
    run: () => UserMetricService.backfillTimezoneOffsets(),
  },
  {
    tag: 'TimezoneMigrationService.backfillMissingTimezones',
    run: () => TimezoneMigrationService.backfillMissingTimezones(),
  },
  {
    tag: 'TimezoneMigrationService.repairNullTimezoneNutritionLogs',
    run: () => TimezoneMigrationService.repairNullTimezoneNutritionLogs(),
  },
  {
    tag: 'TimezoneMigrationService.backfillConsumedTimeFromCreatedAt',
    runOnce: true,
    run: (cutoffMs) => TimezoneMigrationService.backfillConsumedTimeFromCreatedAt(cutoffMs),
  },
  {
    tag: 'SettingsService.migrateApiKeysToEncrypted',
    runOnce: true,
    run: () => SettingsService.migrateApiKeysToEncrypted(),
  },
  {
    tag: 'SettingsService.migrateRequireExportEncryptionDefault',
    run: () => SettingsService.migrateRequireExportEncryptionDefault(),
  },
  {
    tag: 'FoodPortionService.fixPortionNamesStoredAsI18nKeys',
    run: async () => {
      const language = await SettingsService.get(SETTINGS.language);
      if (!language) {
        return;
      }

      if (i18n.language !== language) {
        await i18n.changeLanguage(language);
      }

      await FoodPortionService.fixPortionNamesStoredAsI18nKeys();
    },
  },
  {
    tag: 'ComebackStateUpgrade.run',
    run: () => ComebackStateUpgrade.run(),
  },
  {
    tag: 'ConfettiInteractionsBackfill.run',
    run: () => ConfettiInteractionsBackfill.run(),
  },
];

function getActiveBootMigrations(): BootMigration[] {
  return BOOT_MIGRATIONS.filter((m) => !m.webOnly || Platform.OS === 'web');
}

async function waitForExistingDbReady(cancelled: Cancelled): Promise<void> {
  await waitForPreMigrationBackup();
  if (cancelled()) {
    return;
  }

  const foreground = new BootForegroundClock();
  const startedAt = Date.now();
  const elapsed = () => Date.now() - startedAt;
  let attempt = 0;
  let stopped = false;

  const slowTimer = foreground.setTimeout(() => {
    if (!stopped && !cancelled()) {
      captureBootException(
        new Error('DB-ready probe is still waiting'),
        'AppBoot.dbReadyProbe.slow',
        {
          attempt,
          elapsedMs: elapsed(),
          foregroundElapsedMs: foreground.elapsed(),
        }
      );
    }
  }, DB_READY_PROBE_SLOW_REPORT_MS);

  const probe = async (): Promise<void> => {
    while (!cancelled() && !stopped) {
      try {
        await SettingsService.getAnonymousBugReport();
        return;
      } catch (err: unknown) {
        if (cancelled() || stopped) {
          return;
        }

        if (isDbReadyRetryableError(err) && foreground.elapsed() < DB_READY_PROBE_MAX_ELAPSED_MS) {
          attempt += 1;
          await foreground.delay(200);
          continue;
        }

        if (isDbReadyRetryableError(err)) {
          throw new Error(
            `DB-ready probe timed out after ${foreground.elapsed()}ms foreground time and ${attempt} retry attempt(s)`
          );
        }

        captureBootException(err, 'AppBoot.dbReadyProbe', {
          attempt,
          elapsedMs: elapsed(),
          foregroundElapsedMs: foreground.elapsed(),
          retryable: false,
        });
        return;
      }
    }
  };

  const watchdog = new Promise<void>((resolve, reject) => {
    foreground.setTimeout(() => {
      if (cancelled()) {
        resolve();
        return;
      }

      reject(
        new Error(
          `DB-ready probe watchdog elapsed after ${elapsed()}ms (${foreground.elapsed()}ms foreground) and ${attempt} retry attempt(s)`
        )
      );
    }, DB_READY_PROBE_MAX_ELAPSED_MS);
  });

  try {
    await Promise.race([probe(), watchdog]);
  } finally {
    stopped = true;
    foreground.clearTimeout(slowTimer);
    foreground.dispose();
  }
}

async function runBootMigration(m: BootMigration, cancelled: Cancelled): Promise<void> {
  const foreground = new BootForegroundClock();
  const startedAt = Date.now();
  const slowTimer = foreground.setTimeout(() => {
    if (!cancelled()) {
      captureBootException(
        new Error('Boot migration is still running'),
        'AppBoot.bootMigration.slow',
        {
          tag: m.tag,
          elapsedMs: Date.now() - startedAt,
          foregroundElapsedMs: foreground.elapsed(),
        }
      );
    }
  }, BOOT_MIGRATION_SLOW_REPORT_MS);

  try {
    if (m.runOnce && (await AsyncStorage.getItem(bootMigrationDoneKey(m.tag)))) {
      return;
    }

    const cutoffMs = m.runOnce ? await getRunOnceMigrationCutoff(m.tag) : Date.now();
    await m.run(cutoffMs);

    if (m.runOnce) {
      await AsyncStorage.setItem(bootMigrationDoneKey(m.tag), '1');
      await AsyncStorage.removeItem(bootMigrationCutoffKey(m.tag));
    }
  } catch (err) {
    if (!cancelled()) {
      captureBootException(err, 'AppBoot.bootMigration', {
        tag: m.tag,
        runOnce: m.runOnce === true,
        webOnly: m.webOnly === true,
      });
    }
  } finally {
    foreground.clearTimeout(slowTimer);
    foreground.dispose();
    advanceBootProgressStep();
  }
}

async function runBootMigrations(migrations: BootMigration[], cancelled: Cancelled): Promise<void> {
  for (const m of migrations) {
    if (cancelled()) {
      return;
    }

    await runBootMigration(m, cancelled);
  }
}

async function loadLanguagesForMigrations(): Promise<void> {
  try {
    await loadAllLanguages();
  } catch (error) {
    captureBootException(error, 'AppBoot.loadAllLanguages');
  }
}

export async function runDatabaseBootSequence(cancelled: Cancelled): Promise<void> {
  if (isStaticExport) {
    markDbReady();
    return;
  }

  startDbDurabilityMonitoring();

  try {
    const migrations = getActiveBootMigrations();
    const onboardingDone = await isOnboardingCompleted();

    if (onboardingDone) {
      const dbReadyStepWeight = Math.max(1, migrations.length);
      startBootProgress([dbReadyStepWeight, ...migrations.map(() => 1)]);
      await waitForExistingDbReady(cancelled);
      if (cancelled()) {
        return;
      }

      advanceBootProgressStep();
      await markDbReadyWithDayStart();
    } else {
      await waitForDbReady();
      if (cancelled()) {
        return;
      }

      startBootProgress(migrations.map(() => 1));
    }

    await trackBootMigrations(
      loadLanguagesForMigrations().then(() => runBootMigrations(migrations, cancelled))
    );

    if (!cancelled()) {
      finishBootProgress();
    }
  } catch (err) {
    captureBootException(err, 'AppBoot.databaseBootSequence');

    if (!cancelled() && !isDbReady()) {
      markDbReadyFailed(err);
    }

    finishBootProgress();
  }
}

export function stopDatabaseBootProgress(): void {
  finishBootProgress();
}
