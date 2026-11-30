import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import { Platform } from 'react-native';

import { COACH_WELCOME_KEYS, COACH_WELCOME_PAYLOAD_JSON } from '@/constants/coachWelcome';
import { ENCRYPTION_KEY, SEEDING_COMPLETE_KEY } from '@/constants/database';
import { SUPPORTER_DEVICE_STATE } from '@/constants/misc';
import { SETTINGS } from '@/constants/settingDefinitions';
import {
  ALL_CONFETTI_ACTIVITIES,
  CONFETTI_INTERACTIONS_KEY,
} from '@/context/ConfettiInteractionsContext';
import { localizeFoundationFood } from '@/data/foundationFoodCatalogue';
import usdaFoundationFoodsData from '@/data/usda_foundation_foods.json';
import { clearAppAsyncStorage } from '@/database/asyncStorageReset';
import { database } from '@/database/database-instance';
import { markDbReady } from '@/database/dbReady';
import type { ChatMessageContext } from '@/database/models/ChatMessage';
import Food from '@/database/models/Food';
import FoodFoodPortion from '@/database/models/FoodFoodPortion';
import Setting from '@/database/models/Setting';
import { AppExerciseCatalogueService } from '@/database/services/AppExerciseCatalogueService';
import { ChatService } from '@/database/services/ChatService';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { FoodService } from '@/database/services/FoodService';
import {
  type MigrationProgressInfo,
  type MigrationResult,
  MigrationService,
  type MigrationStepKey,
} from '@/database/services/MigrationService';
import { MuscleService } from '@/database/services/MuscleService';
import { SettingsService } from '@/database/services/SettingsService';
import i18n, { AVAILABLE_LANGUAGES, EN_US } from '@/lang/lang';
import { getEncryptionKey } from '@/utils/encryption';
import { parseFoundationFoodSeed } from '@/utils/foundationFoodSeed';
import { getDefaultUnits } from '@/utils/units';

export type InitProgressPhase = 'seeding' | 'migrating';

export interface SeedProductionDataOptions {
  onProgress?: (info: {
    phase: InitProgressPhase;
    step?: MigrationStepKey;
    current?: number;
    total?: number;
  }) => void;
}
const clearAsyncStorage = async () => {
  try {
    // Keeps the encryption key and, on web, the stored recovery points: a reseed is
    // exactly the moment a user needs a backup to restore from. A bought supporter badge is
    // not app data, so a reseed leaves it too.
    await clearAppAsyncStorage([ENCRYPTION_KEY, SUPPORTER_DEVICE_STATE]);
    console.log('AsyncStorage has been cleared successfully.');
  } catch (error) {
    console.error('Error clearing AsyncStorage:', error);
  }
};

/**
 * Seed USDA foundation foods from JSON data (converted from CSV)
 */
async function seedUSDAFoundationFoods(): Promise<void> {
  try {
    // Check if foods already exist (skip if already seeded)
    const existingFoods = await FoodService.getAllFoods();
    const existingFoodsByExternalId = new Set(
      existingFoods.map((food) => food.externalId).filter((id): id is string => !!id)
    );

    if (existingFoodsByExternalId.size > 0) {
      console.log(
        `Skipping USDA foundation foods seeding: ${existingFoodsByExternalId.size} foods already exist`
      );
      return;
    }

    const rows = usdaFoundationFoodsData as Record<string, string>[];

    if (rows.length === 0) {
      console.warn('No data found in USDA foundation foods JSON');
      return;
    }

    console.log(`Seeding ${rows.length} foods from USDA foundation foods data`);

    // Ensure the 100g portion exists (should exist after createCommonPortions, but create if missing)
    let portion100g = await FoodPortionService.get100gPortion();
    if (!portion100g) {
      // Create 100g portion if it doesn't exist (fallback)
      console.log('100g portion not found, creating it...');
      portion100g = await FoodPortionService.getOrCreatePortion(
        i18n.t('food.portions.100g'),
        100,
        'scale',
        'basic',
        { kind: 'mass', scope: 'global' }
      );
    }

    // Create foods in batches
    const batchSize = 50;
    let createdCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);

      await database.write(async () => {
        const now = Date.now();

        for (const row of batch) {
          const externalId = String(row.external_id || '');

          // Skip if already exists
          if (existingFoodsByExternalId.has(externalId)) {
            skippedCount++;
            continue;
          }

          try {
            // One definition of what a seed row means, shared with the Game Boy day-share
            // receiver, which rebuilds this same record for a food a cartridge referenced by
            // index. Carbs arrive already total (fiber included) — see utils/foundationFoodSeed.ts.
            // Name and description are written in the language of this first boot, like exercises.
            const seed = localizeFoundationFood(parseFoundationFoodSeed(row));

            // Create food directly in the write transaction (avoid nested writes)
            const food = await database.get<Food>('foods').create((food) => {
              food.isAiGenerated = false;
              food.name = seed.name;
              food.description = seed.description;
              food.brand = undefined;
              food.barcode = seed.barcode;
              food.externalId = externalId;

              food.calories = seed.calories;
              food.protein = seed.protein;
              food.carbs = seed.carbs;
              food.fat = seed.fat;
              food.fiber = seed.fiber;

              food.micros = seed.micros;

              food.isFavorite = false;
              food.source = 'foundation';
              food.createdAt = now;
              food.updatedAt = now;
            });

            // Link food to the 100g portion
            await database.get<FoodFoodPortion>('food_food_portions').create((ffp) => {
              ffp.foodId = food.id;
              ffp.foodPortionId = portion100g.id;
              ffp.isDefault = true;
              ffp.createdAt = now;
              ffp.updatedAt = now;
            });

            createdCount++;
            existingFoodsByExternalId.add(externalId); // Track created food
          } catch (error) {
            console.warn(`Failed to create food from row: ${row.name || row.description}`, error);
            skippedCount++;
          }
        }
      });
    }

    console.log(
      `USDA foundation foods seeding completed: ${createdCount} created, ${skippedCount} skipped`
    );
  } catch (error) {
    console.error('Error seeding USDA foundation foods:', error);
    // Don't throw - allow seeding to continue even if this fails
  }
}

/**
 * Everything a fresh database is seeded with, plus the 1.x migration from
 * `migrationService`. The caller owns the reset before it and the AsyncStorage flags after
 * it: first-run seeding (below) and the 1.x JSON import (`database/legacyV1Import.ts`)
 * differ only there.
 *
 * Returns the migration result, or `null` when the source holds no 1.x data.
 */
export async function seedDatabaseContents(
  migrationService: MigrationService,
  onProgress?: SeedProductionDataOptions['onProgress']
): Promise<MigrationResult | null> {
  // Ensure encryption key exists before any encrypted writes (seeding/migration)
  await getEncryptionKey();

  // 1. Seed common portions if none exist
  onProgress?.({ phase: 'seeding' });
  const existingPortions = await FoodPortionService.getAllPortions();

  if (existingPortions.length > 0) {
    console.log(`Skipping portion seeding: ${existingPortions.length} portions already exist`);
  } else {
    const createdPortions = await FoodPortionService.createCommonPortions();
    console.log(`Seeded ${createdPortions.length} common food portions`);
  }

  // 2. Seed muscles catalogue
  const muscleNameToId = await MuscleService.seedMuscles();
  console.log(`Muscle catalogue ready (${muscleNameToId.size} muscles)`);

  // 3. Reconcile catalogue rows and their exact muscle-link sets as one invariant.
  const catalogueReport = await AppExerciseCatalogueService.sync(muscleNameToId);
  console.log(`Seeded ${catalogueReport.exercisesCreated} catalogue exercises`);
  console.log('Exercise-muscle links ready');

  // 4. Seed initial chat messages with welcome messages for each context using i18n
  const existingMessages = await ChatService.getAllMessages(1, 0);

  if (existingMessages.length === 0) {
    // Seeded as Loggy; a persona picked during onboarding rewrites these while they are untouched.
    for (const [context, key] of Object.entries(COACH_WELCOME_KEYS) as [
      ChatMessageContext,
      (typeof COACH_WELCOME_KEYS)[ChatMessageContext],
    ][]) {
      await ChatService.saveMessage({
        sender: 'coach',
        message: i18n.t(key, { name: 'Loggy' }),
        messageType: 'text',
        context,
        payloadJson: COACH_WELCOME_PAYLOAD_JSON,
      });
    }

    console.log('Seeded initial welcome messages for all contexts from Loggy');
  } else {
    console.log(`Skipping chat seeding: ${existingMessages.length} messages already exist`);
  }

  // 6. Migrate 1.x data if the source holds any (e.g. app upgrade, or a 1.x JSON backup)
  let migrationResult: MigrationResult | null = null;
  if (await migrationService.checkOldDatabaseExists()) {
    const result = await migrationService.migrateAll({
      onProgress: (info: MigrationProgressInfo) =>
        onProgress?.({
          phase: 'migrating',
          step: info.step,
          current: info.current,
          total: info.total,
        }),
    });
    migrationResult = result;

    if (result.success) {
      console.log(
        `Migration completed: ${result.exercises} exercises, ${result.workouts} workouts, ${result.workoutLogs} workout logs, ${result.templateSets} template sets, ${result.workoutLogSets} log sets`
      );
    } else {
      console.warn('Migration from old database failed:', result.error);
    }
  } else {
    console.log('Old database not present, skip migration...');
  }

  // Detect device language and save it into the settings for language
  const systemLocales = Localization.getLocales();
  const deviceLanguage =
    systemLocales.find((locale) => AVAILABLE_LANGUAGES.includes(locale.languageTag as any))
      ?.languageTag || EN_US;

  await SettingsService.setLanguage(deviceLanguage);
  console.log(`Set language to: ${deviceLanguage}`);

  // Detect device units preference and persist it explicitly so the DB always has
  // a unit_system row. Without this, importing a backup that lacks the row would
  // silently fall back to getDefaultUnits() — returning 'imperial' for US browsers
  // even when the user intended metric.
  const defaultUnits = getDefaultUnits();
  await SettingsService.setUnits(defaultUnits);
  await SettingsService.set(SETTINGS.workoutView, 'inline');

  // Default the manual-entry carbs convention from units: imperial users read US labels
  // (Total Carbohydrate includes fiber) → include fiber; metric users read EU labels
  // (available carbohydrate excludes fiber) → don't. The app always stores total carbs.
  await SettingsService.setIncludeFiberInCarbs(defaultUnits === 'imperial');
  console.log(`Set default include-fiber-in-carbs to ${defaultUnits === 'imperial'}`);

  // 7. Seed USDA foundation foods from CSV
  await seedUSDAFoundationFoods();

  // Set the anonymousBugReport setting to true by default
  await SettingsService.setAnonymousBugReport(true);
  console.log('Set anonymous bug report to true by default');

  // Set default notification settings to false
  await SettingsService.setNotifications(false);
  await SettingsService.setNotificationsWorkoutReminders(false);
  await SettingsService.setNotificationsActiveWorkout(false);
  await SettingsService.setNotificationsNutritionOverview(false);
  await SettingsService.setNotificationsMenstrualCycle(false);
  await SettingsService.setNotificationsRestTimer(false);
  await SettingsService.setNotificationsWorkoutDuration(false);
  console.log('Set default notification settings to false');

  await SettingsService.setCoachConversationContext('general');
  console.log('Set default coach conversation context to general');

  // Set default navigation bar slots (last slot opens Coach as a modal)
  await SettingsService.setNavSlot(1, 'workouts');
  await SettingsService.setNavSlot(2, 'food');
  await SettingsService.setNavSlot(3, 'coach');
  console.log('Set default navigation bar slots: workouts, food, coach');

  // Set default food search source to both (Open Food Facts + USDA)
  await SettingsService.setFoodSearchSource('both');
  console.log('Set default food search source to both');

  await SettingsService.setSendFoundationFoodsToLlm(true);
  console.log('Set default send foundation foods to LLM to true');

  await SettingsService.setMaxAiMemories(50);
  console.log('Set default max AI memories to 50');

  await SettingsService.set(SETTINGS.thinkingLevel, 'off');
  console.log('Set default AI thinking level to off');

  await SettingsService.setEnableGoogleGemini(false);
  await SettingsService.setEnableOpenAi(false);
  await SettingsService.set(SETTINGS.enableClaude, false);
  console.log('Set default Gemini, OpenAI and Claude enabled to false');

  await SettingsService.setUseMusclogFreeTier(false);
  console.log('Set default Musclog free tier to false');

  await SettingsService.setBleGenerateChartPayload(false);
  console.log(`Set default WitMotion chart payload generation to 'false'}`);

  await SettingsService.setEnableFastedDay(false);
  console.log("Set default fasting-day feature to 'false'");

  await SettingsService.setNutritionLogHistoryDays('none');
  console.log('Set default nutrition log history days sent to LLM to none');

  await SettingsService.setWorkoutHistoryDays('none');
  console.log('Set default workout history days sent to LLM to none');

  if (Platform.OS === 'ios') {
    await SettingsService.setUseOnDeviceAi(true);
    console.log('Set default use on-device AI (Apple Intelligence) to true on iOS');
  }

  // uncomment this when debugging Apple Intelligence
  // await SettingsService.setDumpLlmRequests(true);

  return migrationResult;
}

/**
 *
 * Re-entrancy guard: this function calls `unsafeResetDatabase()` (which swaps in an
 * ErrorAdapter) and only sets the SEEDING_COMPLETE_KEY flag at the very end. If a second
 * call starts while the first is still running, it would reset the database out from under
 * the first run, causing "Cannot call database.adapter.underlyingAdapter while the database
 * is being reset". This happens in practice because seeding writes the device language, which
 * flips `i18n.language` and re-runs the onboarding effect that called us. We dedupe concurrent
 * calls onto a single shared promise so the reset only ever happens once.
 */
let inFlightSeed: Promise<boolean> | null = null;

export function seedProductionData(options?: SeedProductionDataOptions): Promise<boolean> {
  if (inFlightSeed) {
    return inFlightSeed;
  }

  inFlightSeed = runSeedProductionData(options).finally(() => {
    inFlightSeed = null;
  });

  return inFlightSeed;
}

/**
 * Seed production data
 * This seeds only the common food portions and exercises that will be available in the production app
 * Foods are NOT seeded in production - users will add them as needed via the app
 *
 * Order: seed common portions and exercises first, then run migration from the old database.
 * Migration reuses existing exercises by name (only adds old exercises that are not already seeded).
 *
 */
async function runSeedProductionData(options?: SeedProductionDataOptions): Promise<boolean> {
  const onProgress = options?.onProgress;

  try {
    // Check if seeding has already been completed
    const seedingComplete = await AsyncStorage.getItem(SEEDING_COMPLETE_KEY);
    if (seedingComplete === 'true') {
      // Catalogue reconciliation belongs to the boot-migration chain, off this fast path.
      console.log('Production data seeding already completed, skipping');
      // Signal that the DB is ready for queries (fast-path: no reset was needed).
      markDbReady();
      return true;
    }

    // Seeding flag is not set: either first run or app was closed during a previous
    // migration. Reset the database so we always start a fresh seed + migration.
    // Note: unsafeResetDatabase() MUST be called inside a write transaction
    try {
      await database.write(async () => {
        await database.unsafeResetDatabase();
      });

      // TODO: super ugly hack, figure out a way to not do this
      // Longer delay to ensure IndexedDB connections are closed and database is ready.
      // On web, IndexedDB may log "blocked" warnings if connections are still open during
      // deletion. These warnings are harmless - the adapter handles them internally and
      // the reset completes successfully. This delay minimizes the chance of seeing them.
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Verify database is ready by attempting a simple query
      // This ensures the reset completed and the database is accessible
      let retries = 0;
      const maxRetries = 3;
      while (retries < maxRetries) {
        try {
          await database.get<Setting>('settings').query().fetchCount();
          break; // Success, exit retry loop
        } catch (verifyError) {
          retries++;
          if (retries >= maxRetries) {
            throw verifyError; // Re-throw if all retries failed
          }

          // Wait before retrying
          await new Promise((resolve) => setTimeout(resolve, 200));
        }
      }

      console.log('Database reset (clean slate for seeding/migration)');
    } catch (error) {
      console.error('Error resetting database:', error);
      throw error; // Re-throw to prevent continuing with a broken database state
    }

    // Clear async storage
    await clearAsyncStorage();

    // Seed all confetti interactions as pending (subtractive model: activities are removed as completed)
    await AsyncStorage.setItem(CONFETTI_INTERACTIONS_KEY, JSON.stringify(ALL_CONFETTI_ACTIVITIES));

    await seedDatabaseContents(new MigrationService(), onProgress);

    // Mark seeding as complete
    await AsyncStorage.setItem(SEEDING_COMPLETE_KEY, 'true');
    console.log('Production data seeding completed successfully');

    // Signal that the DB is ready for queries (full reset+seed path).
    markDbReady();
    return true;
  } catch (error) {
    console.error('Error seeding production data:', error);
    throw error;
  }
}
