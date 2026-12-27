import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import { Platform } from 'react-native';

import { COACH_WELCOME_KEYS, COACH_WELCOME_PAYLOAD_JSON } from '@/constants/coachWelcome';
import { ENCRYPTION_KEY, SEEDING_COMPLETE_KEY } from '@/constants/database';
import { INSTALL_THEME_KEY, SUPPORTER_DEVICE_STATE } from '@/constants/misc';
import { SETTINGS } from '@/constants/settingDefinitions';
import { defaultFoodSearchSourceForRegion } from '@/constants/settings';
import {
  ALL_CONFETTI_ACTIVITIES,
  CONFETTI_INTERACTIONS_KEY,
} from '@/context/ConfettiInteractionsContext';
import { localizeFoundationFood } from '@/data/foundationFoodCatalogue';
import usdaFoundationFoodsData from '@/data/usda_foundation_foods.json';
import { clearAppAsyncStorage } from '@/database/asyncStorageReset';
import { database } from '@/database/database-instance';
import { markDbReady } from '@/database/dbReady';
import { waitForWebDatabaseIdle } from '@/database/flushWebDatabase';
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
import { persistInstallTheme } from '@/services/installTheme';
import { getEncryptionKey } from '@/utils/encryption';
import { foundationFoodDensity } from '@/utils/foodDensity';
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
    await clearAppAsyncStorage([ENCRYPTION_KEY, SUPPORTER_DEVICE_STATE, INSTALL_THEME_KEY]);
    console.log('AsyncStorage has been cleared successfully.');
  } catch (error) {
    console.error('Error clearing AsyncStorage:', error);
  }
};

async function seedUSDAFoundationFoods(): Promise<void> {
  try {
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

    let portion100g = await FoodPortionService.get100gPortion();
    if (!portion100g) {
      console.log('100g portion not found, creating it...');
      portion100g = await FoodPortionService.getOrCreatePortion(
        i18n.t('food.portions.100g'),
        100,
        'scale',
        'basic',
        { kind: 'mass', scope: 'global' }
      );
    }

    const batchSize = 50;
    let createdCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);

      await database.write(async () => {
        const now = Date.now();

        for (const row of batch) {
          const externalId = String(row.external_id || '');

          if (existingFoodsByExternalId.has(externalId)) {
            skippedCount++;
            continue;
          }

          try {
            const seed = localizeFoundationFood(parseFoundationFoodSeed(row, 'usda'));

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
              food.gramsPerMl = foundationFoodDensity(externalId);

              food.isFavorite = false;
              food.source = 'foundation';
              food.createdAt = now;
              food.updatedAt = now;
            });

            await database.get<FoodFoodPortion>('food_food_portions').create((ffp) => {
              ffp.foodId = food.id;
              ffp.foodPortionId = portion100g.id;
              ffp.isDefault = true;
              ffp.createdAt = now;
              ffp.updatedAt = now;
            });

            createdCount++;
            existingFoodsByExternalId.add(externalId);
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
  await getEncryptionKey();

  onProgress?.({ phase: 'seeding' });
  const existingPortions = await FoodPortionService.getAllPortions();

  if (existingPortions.length > 0) {
    console.log(`Skipping portion seeding: ${existingPortions.length} portions already exist`);
  } else {
    const createdPortions = await FoodPortionService.createCommonPortions();
    console.log(`Seeded ${createdPortions.length} common food portions`);
  }

  const muscleNameToId = await MuscleService.seedMuscles();
  console.log(`Muscle catalogue ready (${muscleNameToId.size} muscles)`);

  const catalogueReport = await AppExerciseCatalogueService.sync(muscleNameToId);
  console.log(`Seeded ${catalogueReport.exercisesCreated} catalogue exercises`);
  console.log('Exercise-muscle links ready');

  const existingMessages = await ChatService.getAllMessages(1, 0);

  if (existingMessages.length === 0) {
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

  const systemLocales = Localization.getLocales();
  const deviceLanguage =
    systemLocales.find((locale) => AVAILABLE_LANGUAGES.includes(locale.languageTag as any))
      ?.languageTag || EN_US;

  await SettingsService.setLanguage(deviceLanguage);
  console.log(`Set language to: ${deviceLanguage}`);

  const defaultUnits = getDefaultUnits();
  await SettingsService.setUnits(defaultUnits);
  await SettingsService.set(SETTINGS.workoutView, 'inline');

  await SettingsService.set(SETTINGS.includeFiberInCarbs, defaultUnits === 'imperial');
  console.log(`Set default include-fiber-in-carbs to ${defaultUnits === 'imperial'}`);

  await seedUSDAFoundationFoods();

  await SettingsService.setAnonymousBugReport(true);
  console.log('Set anonymous bug report to true by default');

  await SettingsService.setNotifications(false);
  await SettingsService.set(SETTINGS.notificationsWorkoutReminders, false);
  await SettingsService.set(SETTINGS.notificationsActiveWorkout, false);
  await SettingsService.set(SETTINGS.notificationsNutritionOverview, false);
  await SettingsService.set(SETTINGS.notificationsMenstrualCycle, false);
  await SettingsService.set(SETTINGS.notificationsRestTimer, false);
  await SettingsService.set(SETTINGS.notificationsWorkoutDuration, false);
  console.log('Set default notification settings to false');

  await SettingsService.setCoachConversationContext('general');
  console.log('Set default coach conversation context to general');

  await SettingsService.setNavSlot(1, 'workouts');
  await SettingsService.setNavSlot(2, 'food');
  await SettingsService.setNavSlot(3, 'coach');
  console.log('Set default navigation bar slots: workouts, food, coach');

  await SettingsService.setFoodSearchSource(
    defaultFoodSearchSourceForRegion(Localization.getLocales()[0]?.regionCode)
  );
  console.log('Set default food search sources');

  await SettingsService.set(SETTINGS.sendFoundationFoodsToLlm, true);
  console.log('Set default send foundation foods to LLM to true');

  await SettingsService.setMaxAiMemories(50);
  console.log('Set default max AI memories to 50');

  await SettingsService.set(SETTINGS.thinkingLevel, 'off');
  console.log('Set default AI thinking level to off');

  await SettingsService.set(SETTINGS.enableGoogleGemini, false);
  await SettingsService.set(SETTINGS.enableOpenAi, false);
  await SettingsService.set(SETTINGS.enableClaude, false);
  console.log('Set default Gemini, OpenAI and Claude enabled to false');

  await SettingsService.set(SETTINGS.useMusclogFreeTier, false);
  console.log('Set default Musclog free tier to false');

  await SettingsService.set(SETTINGS.bleGenerateChartPayload, false);
  console.log(`Set default WitMotion chart payload generation to 'false'}`);

  await SettingsService.set(SETTINGS.enableFastedDay, false);
  console.log("Set default fasting-day feature to 'false'");

  await SettingsService.setNutritionLogHistoryDays('none');
  console.log('Set default nutrition log history days sent to LLM to none');

  await SettingsService.setWorkoutHistoryDays('none');
  console.log('Set default workout history days sent to LLM to none');

  if (!migrationResult) {
    await SettingsService.set(SETTINGS.allInOneCamera, true);
    console.log('Set default all-in-one camera to true for a new install');
  }

  if (Platform.OS === 'ios') {
    await SettingsService.setUseOnDeviceAi(true);
    console.log('Set default use on-device AI (Apple Intelligence) to true on iOS');
  }

  return migrationResult;
}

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

async function runSeedProductionData(options?: SeedProductionDataOptions): Promise<boolean> {
  const onProgress = options?.onProgress;

  try {
    const seedingComplete = await AsyncStorage.getItem(SEEDING_COMPLETE_KEY);
    if (seedingComplete === 'true') {
      console.log('Production data seeding already completed, skipping');
      await persistInstallTheme({ freshInstall: false });
      markDbReady();
      return true;
    }

    try {
      await waitForWebDatabaseIdle();
      await database.write(async () => {
        await database.unsafeResetDatabase();
      });

      // TODO: super ugly hack, figure out a way to not do this
      // Longer delay to ensure IndexedDB connections are closed and database is ready.
      // On web, IndexedDB may log "blocked" warnings if connections are still open during
      // deletion. These warnings are harmless - the adapter handles them internally and
      // the reset completes successfully. This delay minimizes the chance of seeing them.
      await new Promise((resolve) => setTimeout(resolve, 500));

      let retries = 0;
      const maxRetries = 3;
      while (retries < maxRetries) {
        try {
          await database.get<Setting>('settings').query().fetchCount();
          break;
        } catch (verifyError) {
          retries++;
          if (retries >= maxRetries) {
            throw verifyError;
          }

          await new Promise((resolve) => setTimeout(resolve, 200));
        }
      }

      console.log('Database reset (clean slate for seeding/migration)');
    } catch (error) {
      console.error('Error resetting database:', error);
      throw error;
    }

    await clearAsyncStorage();

    await AsyncStorage.setItem(CONFETTI_INTERACTIONS_KEY, JSON.stringify(ALL_CONFETTI_ACTIVITIES));

    const migration = await seedDatabaseContents(new MigrationService(), onProgress);
    await persistInstallTheme({ freshInstall: !migration });

    await AsyncStorage.setItem(SEEDING_COMPLETE_KEY, 'true');
    console.log('Production data seeding completed successfully');

    markDbReady();
    return true;
  } catch (error) {
    console.error('Error seeding production data:', error);
    throw error;
  }
}
