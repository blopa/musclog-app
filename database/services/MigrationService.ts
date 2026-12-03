import { Q } from '@nozbe/watermelondb';
import AsyncStorage from '@react-native-async-storage/async-storage';
import convert from 'convert';
import { randomUUID } from 'expo-crypto';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import { ENCRYPTION_KEY } from '@/constants/database';
import {
  CALORIES_FOR_CARBS,
  CALORIES_FOR_FAT,
  CALORIES_FOR_FIBER,
  CALORIES_FOR_PROTEIN,
} from '@/constants/nutrition';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import { encryptNutritionLogSnapshot, encryptUserMetricFields } from '@/database/encryptionHelpers';
import {
  ChatMessage,
  type EquipmentType,
  Exercise,
  Food,
  FoodFoodPortion,
  MealFood,
  NutritionGoal,
  NutritionLog,
  User,
  UserMetric,
  WorkoutLog,
  WorkoutLogExercise,
  WorkoutLogSet,
  WorkoutTemplate,
  WorkoutTemplateExercise,
  WorkoutTemplateSet,
} from '@/database/models';
import { chunked, fetchByIds, MAX_BATCH_OPERATIONS } from '@/database/queryByIds';
import { loadWorkoutEnergyProfile } from '@/database/services/workoutEnergyProfile';
import { WorkoutService } from '@/database/services/WorkoutService';
import i18n from '@/lang/lang';
import { asBirthday } from '@/utils/ageGate';
import { isProduction } from '@/utils/app';
import { legacyConsumedDateTime, localDayStartFromUtcMs } from '@/utils/calendarDate';
import { digestibleCarbs } from '@/utils/carbsConvention';
import { decryptDatabaseValue } from '@/utils/encryption';
import { handleError } from '@/utils/handleError';
import { getCurrentTimezone } from '@/utils/timezone';
import { parseWorkoutInsightsType } from '@/utils/workoutInsightsType';

export type MigrationStepKey =
  | 'fitness_goals'
  | 'user_metrics'
  | 'users'
  | 'foods'
  | 'nutrition_logs'
  | 'exercises'
  | 'workouts'
  | 'workout_logs'
  | 'workout_template_sets'
  | 'workout_log_sets'
  | 'validating';

export interface MigrationProgressInfo {
  step: MigrationStepKey;
  current?: number;
  total?: number;
}

export interface MigrateAllOptions {
  onProgress?: (info: MigrationProgressInfo) => void;
}

export interface MigrationResult {
  success: boolean;
  error?: string;
  fitnessGoals: number;
  userMetrics: number;
  users: number;
  foods: number;
  nutritionLogs: number;
  exercises: number;
  workouts: number;
  workoutLogs: number;
  templateSets: number;
  workoutLogSets: number;
  details: {
    fitnessGoalsMigrated: number;
    userMetricsMigrated: number;
    usersMigrated: number;
    foodsMigrated: number;
    nutritionLogsMigrated: number;
    exercisesMigrated: number;
    workoutsMigrated: number;
    workoutLogsMigrated: number;
    templateSetsMigrated: number;
    logSetsMigrated: number;
    errors: string[];
  };
}

const getOldEncryptionKey = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(ENCRYPTION_KEY);
  } catch (error) {
    console.warn('Could not retrieve encryption key:', error);
    return null;
  }
};

export interface MigrationSource {
  database: SQLiteDatabase;
  valuesEncrypted: boolean;
}

export class MigrationService {
  private oldDB: SQLiteDatabase | null = null;
  private valuesEncrypted = true;

  private exerciseIdMap: Map<number, string> = new Map();
  private workoutIdToTemplateId: Map<number, string> = new Map();
  private workoutEventIdToLogId: Map<number, string> = new Map();
  private unmatchedLogFoodIds: Map<string, string> = new Map();
  private foodIdMap: Map<number, string> = new Map();

  constructor(source?: MigrationSource) {
    if (source) {
      this.oldDB = source.database;
      this.valuesEncrypted = source.valuesEncrypted;
      return;
    }

    try {
      console.log('Opening old database...');

      // EXEMPT from the "never open expo-sqlite on musclog.db" rule: this is the
      // LEGACY pre-WatermelonDB database (a different file WatermelonDB never
      // touches), so there is no shared-file WAL/lock conflict. Never point this
      // at musclog.db. See docs/FIXES.md.
      this.oldDB = openDatabaseSync('workoutLoggerDatabase.db', {
        enableChangeListener: true,
        useNewConnection: true,
      });
    } catch (error) {
      console.log('Old database not found or not accessible:', error);
    }
  }

  private async readProtectedValue(value: unknown): Promise<string> {
    if (this.valuesEncrypted) {
      return decryptDatabaseValue(value as string | undefined);
    }

    return value == null ? '' : String(value);
  }

  private createProgressReporter(
    step: MigrationStepKey,
    onProgress: ((info: MigrationProgressInfo) => void) | undefined
  ): (current: number, total: number) => void {
    if (!onProgress) {
      return () => {};
    }

    let lastPercent = -1;
    return (current: number, total: number) => {
      if (total <= 0) {
        onProgress({ step, current: 0, total: 0 });
        return;
      }

      const percent = Math.floor((current / total) * 100);
      if (current === 0 || current === total || percent !== lastPercent) {
        lastPercent = percent;
        onProgress({ step, current, total });
      }
    };
  }

  async checkOldDatabaseExists(): Promise<boolean> {
    if (!this.oldDB) {
      return false;
    }

    try {
      // openDatabaseSync creates an empty DB if none exists, so querying sqlite_master always
      // succeeds. Instead, verify that at least one of the expected old-app tables is present.
      const expectedTables = [
        'FitnessGoals',
        'UserMetrics',
        'User',
        'Food',
        'UserNutrition',
        'Exercise',
        'Workout',
        'WorkoutEvent',
        'Set',
      ];

      const placeholders = expectedTables.map(() => '?').join(',');
      const result = (await this.oldDB.getAllAsync(
        `SELECT COUNT(*) as count FROM sqlite_master WHERE type='table' AND name IN (${placeholders})`,
        expectedTables
      )) as { count: number }[];
      return (result[0]?.count ?? 0) > 0;
    } catch (error) {
      console.error('Error accessing old database:', error);
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'MigrationService.hasOldDatabaseData');
      return false;
    }
  }

  async getOldDatabaseTables(): Promise<string[]> {
    if (!this.oldDB) {
      throw new Error('Old database not available');
    }

    const result = await this.oldDB.getAllAsync(`
      SELECT name FROM sqlite_master 
      WHERE type='table' AND name NOT LIKE 'sqlite_%'
      ORDER BY name
    `);

    return result.map((row: any) => row.name);
  }

  private async tableExists(tableName: string): Promise<boolean> {
    if (!this.oldDB) {
      return false;
    }

    try {
      const result = await this.oldDB.getAllAsync(
        `
        SELECT name FROM sqlite_master 
        WHERE type='table' AND name = ?
      `,
        [tableName]
      );

      return result.length > 0;
    } catch (error) {
      console.error(`Error checking if table ${tableName} exists:`, error);
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'MigrationService.checkTableExists');
      return false;
    }
  }

  async getTableSchema(
    tableName: string
  ): Promise<{ name: string; type: string; notnull: boolean; pk: boolean }[]> {
    if (!this.oldDB) {
      throw new Error('Old database not available');
    }

    const pragmaResult = await this.oldDB.getAllAsync(`PRAGMA table_info(${tableName})`);
    return pragmaResult.map((row: any) => ({
      name: row.name,
      type: row.type,
      notnull: Boolean(row.notnull),
      pk: Boolean(row.pk),
    }));
  }

  private convertTimestamp(textTimestamp: string | null): number {
    if (!textTimestamp) {
      return Date.now();
    }

    try {
      const date = new Date(textTimestamp);
      if (isNaN(date.getTime())) {
        return Date.now();
      }

      return date.getTime();
    } catch (error) {
      console.warn('Failed to parse timestamp:', textTimestamp);
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'MigrationService.parseTimestamp');
      return Date.now();
    }
  }

  private async migrateFitnessGoals(
    reportProgress?: (current: number, total: number) => void
  ): Promise<number> {
    if (!this.oldDB) {
      throw new Error('Old database not available');
    }

    const tableExists = await this.tableExists('FitnessGoals');
    if (!tableExists) {
      console.log('FitnessGoals table does not exist - skipping migration');
      reportProgress?.(0, 0);
      return 0;
    }

    const oldGoals = (await this.oldDB.getAllAsync(`
      SELECT * FROM FitnessGoals 
      WHERE deletedAt IS NULL OR deletedAt = ''
    `)) as Record<string, any>[];

    const total = oldGoals.length;
    reportProgress?.(0, total);
    let migratedCount = 0;

    for (const oldGoal of oldGoals) {
      try {
        await database.write(async () => {
          await database.get<NutritionGoal>('nutrition_goals').create((newGoal) => {
            newGoal.totalCalories = Number(oldGoal.calories) || 0;
            newGoal.protein = Number(oldGoal.protein) || 0;
            newGoal.carbs = Number(oldGoal.totalCarbohydrate) || 0;
            newGoal.fats = Number(oldGoal.totalFat) || 0;
            newGoal.fiber = Number(oldGoal.fiber) || 0;
            newGoal.targetWeight = Number(oldGoal.weight) || 0;
            newGoal.targetBodyFat = Number(oldGoal.bodyFat) || 0;
            newGoal.targetBmi = Number(oldGoal.bmi) || 0;
            newGoal.targetFfmi = Number(oldGoal.ffmi) || 0;
            newGoal.eatingPhase = 'maintain';
            newGoal.targetDate = null;
            newGoal.effectiveUntil = null;
            newGoal.createdAt = this.convertTimestamp(oldGoal.createdAt);
            newGoal.updatedAt = this.convertTimestamp(oldGoal.createdAt);
            newGoal.deletedAt = oldGoal.deletedAt
              ? this.convertTimestamp(oldGoal.deletedAt)
              : undefined;
          });
        });
        migratedCount++;
        reportProgress?.(migratedCount, total);
      } catch (error) {
        console.error('Error migrating fitness goal:', error, 'Data:', oldGoal);
        throw new Error(
          `Failed to migrate fitness goal: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    return migratedCount;
  }

  private async migrateUserMetrics(
    reportProgress?: (current: number, total: number) => void
  ): Promise<number> {
    if (!this.oldDB) {
      throw new Error('Old database not available');
    }

    const tableExists = await this.tableExists('UserMetrics');
    if (!tableExists) {
      console.log('UserMetrics table does not exist - skipping migration');
      reportProgress?.(0, 0);
      return 0;
    }

    const encKey = await getOldEncryptionKey();
    if (encKey) {
      console.log('MUSCLOG: The encryption key is ', encKey);
    }

    const oldMetrics = (await this.oldDB.getAllAsync(`
      SELECT * FROM UserMetrics 
      WHERE deletedAt IS NULL OR deletedAt = ''
    `)) as Record<string, any>[];

    const total = oldMetrics.length;
    reportProgress?.(0, total);
    let migratedCount = 0;
    let processedRows = 0;

    for (const oldMetric of oldMetrics) {
      const baseTimestamp = this.convertTimestamp(oldMetric.createdAt);
      const dateTimestamp = localDayStartFromUtcMs(this.convertTimestamp(oldMetric.date));

      const metricTypes = [
        { field: 'weight', type: 'weight' as const, unit: 'kg', convert: (value: number) => value },
        {
          field: 'height',
          type: 'height' as const,
          unit: 'cm',
          convert: (value: number) =>
            value < 3 ? (convert(value, 'm').to('cm') as number) : value,
        },
        {
          field: 'fatPercentage',
          type: 'body_fat' as const,
          unit: '%',
          convert: (value: number) => value,
        },
      ];

      for (const metricType of metricTypes) {
        const encryptedValue = oldMetric[metricType.field];
        if (encryptedValue && encryptedValue !== '' && encryptedValue !== null) {
          try {
            const decryptedValue = await this.readProtectedValue(encryptedValue);
            const numericValue = parseFloat(decryptedValue);

            if (!isNaN(numericValue)) {
              const finalValue = metricType.convert(numericValue);
              const encrypted = await encryptUserMetricFields({
                value: finalValue,
                unit: metricType.unit,
                date: dateTimestamp,
              });
              await database.write(async () => {
                await database.get<UserMetric>('user_metrics').create((newMetric) => {
                  newMetric.type = metricType.type;
                  newMetric.valueRaw = encrypted.value;
                  newMetric.unitRaw = encrypted.unit;
                  newMetric.date = dateTimestamp;
                  newMetric.timezone = getCurrentTimezone();
                  newMetric.createdAt = baseTimestamp;
                  newMetric.updatedAt = baseTimestamp;
                  newMetric.deletedAt = oldMetric.deletedAt
                    ? this.convertTimestamp(oldMetric.deletedAt)
                    : undefined;
                });
              });
              migratedCount++;
            } else {
              console.warn(`Could not parse ${metricType.type} value: ${decryptedValue}`);
            }
          } catch (error) {
            console.error(
              `Error decrypting/migrating user metric ${metricType.type}:`,
              error,
              'Encrypted value:',
              encryptedValue
            );
            // eslint-disable-next-line @typescript-eslint/no-floating-promises
            handleError(error, 'MigrationService.migrateUserMetricsEntry');
          }
        }
      }

      processedRows++;
      reportProgress?.(processedRows, total);
    }

    return migratedCount;
  }

  private async migrateUsers(
    reportProgress?: (current: number, total: number) => void
  ): Promise<number> {
    if (!this.oldDB) {
      throw new Error('Old database not available');
    }

    const tableExists = await this.tableExists('User');
    if (!tableExists) {
      console.log('User table does not exist - skipping migration');
      reportProgress?.(0, 0);
      return 0;
    }

    const oldUsers = (await this.oldDB.getAllAsync(`
      SELECT * FROM User 
      WHERE deletedAt IS NULL OR deletedAt = ''
    `)) as Record<string, any>[];

    const total = oldUsers.length;
    reportProgress?.(0, total);
    let migratedCount = 0;

    for (const oldUser of oldUsers) {
      try {
        await database.write(async () => {
          await database.get<User>('users').create((newUser) => {
            newUser.fullName = oldUser.name || '';
            newUser.email = undefined;
            newUser.dateOfBirth = asBirthday(this.convertTimestamp(oldUser.birthday));
            newUser.gender = this.mapGender(oldUser.gender);
            newUser.fitnessGoal = this.mapFitnessGoal(oldUser.fitnessGoals);
            newUser.weightGoal = this.mapFitnessGoalToWeightGoal(oldUser.fitnessGoals);
            newUser.activityLevel = this.mapActivityLevel(oldUser.activityLevel);
            newUser.liftingExperience = this.mapLiftingExperience(oldUser.liftingExperience);
            newUser.avatarIcon = undefined;
            newUser.avatarColor = undefined;
            newUser.syncId = randomUUID();
            newUser.externalAccountId = undefined;
            newUser.externalAccountProvider = undefined;
            newUser.createdAt = this.convertTimestamp(oldUser.createdAt);
            newUser.updatedAt = this.convertTimestamp(oldUser.createdAt);
            newUser.deletedAt = oldUser.deletedAt
              ? this.convertTimestamp(oldUser.deletedAt)
              : undefined;
          });
        });
        migratedCount++;
        reportProgress?.(migratedCount, total);
      } catch (error) {
        console.error('Error migrating user:', error, 'Data:', oldUser);
        throw new Error(
          `Failed to migrate user: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    return migratedCount;
  }

  private async migrateFoods(
    reportProgress?: (current: number, total: number) => void
  ): Promise<number> {
    if (!this.oldDB) {
      throw new Error('Old database not available');
    }

    const tableExists = await this.tableExists('Food');
    if (!tableExists) {
      console.log('Food table does not exist - skipping migration');
      reportProgress?.(0, 0);
      return 0;
    }

    const oldFoods = (await this.oldDB.getAllAsync(`
      SELECT * FROM Food 
      WHERE deletedAt IS NULL OR deletedAt = ''
    `)) as Record<string, any>[];

    const total = oldFoods.length;
    reportProgress?.(0, total);
    let migratedCount = 0;

    for (const oldFood of oldFoods) {
      try {
        const micros: Record<string, number> = {};

        const microFields = [
          'zinc',
          'vitaminK',
          'vitaminC',
          'vitaminB12',
          'vitaminA',
          'vitaminE',
          'thiamin',
          'selenium',
          'vitaminB6',
          'pantothenicAcid',
          'niacin',
          'calcium',
          'iodine',
          'molybdenum',
          'vitaminD',
          'manganese',
          'magnesium',
          'folicAcid',
          'copper',
          'iron',
          'chromium',
          'caffeine',
          'cholesterol',
          'phosphorus',
          'chloride',
          'folate',
          'biotin',
          'sodium',
          'riboflavin',
          'potassium',
        ];

        for (const field of microFields) {
          if (oldFood[field] !== null && oldFood[field] !== undefined) {
            micros[field] = oldFood[field];
          }
        }

        const newFood = await database.write(async () =>
          database.get<Food>('foods').create((newFoodRecord) => {
            newFoodRecord.isAiGenerated = false;
            newFoodRecord.name = oldFood.name || '';
            newFoodRecord.brand = oldFood.brand || null;
            newFoodRecord.barcode = oldFood.productCode || null;
            newFoodRecord.calories = Number(oldFood.calories) || 0;
            newFoodRecord.protein = Number(oldFood.protein) || 0;
            newFoodRecord.carbs = Number(oldFood.totalCarbohydrate) || 0;
            newFoodRecord.fat = Number(oldFood.totalFat) || 0;
            newFoodRecord.fiber = Number(oldFood.fiber) || 0;
            newFoodRecord.micros = Object.keys(micros).length > 0 ? micros : undefined;
            newFoodRecord.isFavorite = Boolean(oldFood.isFavorite) || false;
            newFoodRecord.source = oldFood.source || 'user';
            newFoodRecord.imageUrl = undefined;
            newFoodRecord.createdAt = this.convertTimestamp(oldFood.createdAt);
            newFoodRecord.updatedAt = this.convertTimestamp(oldFood.createdAt);
            newFoodRecord.deletedAt = oldFood.deletedAt
              ? this.convertTimestamp(oldFood.deletedAt)
              : undefined;
          })
        );
        this.foodIdMap.set(Number(oldFood.id), newFood.id);
        migratedCount++;
        reportProgress?.(migratedCount, total);
      } catch (error) {
        console.error('Error migrating food:', error, 'Data:', oldFood);
        throw new Error(
          `Failed to migrate food: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    return migratedCount;
  }

  private async findFoodByNutritionalProfile(
    calories: number,
    protein: number,
    carbs: number,
    fat: number
  ): Promise<string | null> {
    try {
      if (calories <= 0) {
        return null;
      }

      const allFoods = await database
        .get<Food>('foods')
        .query(Q.where('deleted_at', Q.eq(null)))
        .fetch();

      const logCalFromProtein = protein * CALORIES_FOR_PROTEIN;
      const logCalFromCarbs = digestibleCarbs(carbs, 0) * CALORIES_FOR_CARBS;
      const logCalFromFat = fat * CALORIES_FOR_FAT;
      const logPctProtein = calories > 0 ? logCalFromProtein / calories : 0;
      const logPctCarbs = calories > 0 ? logCalFromCarbs / calories : 0;
      const logPctFat = calories > 0 ? logCalFromFat / calories : 0;

      let bestMatch: Food | null = null;
      let bestScore = Infinity;

      for (const food of allFoods) {
        if (food.calories <= 0) {
          continue;
        }

        const foodCalFromProtein = food.protein * CALORIES_FOR_PROTEIN;
        const foodCalFromCarbs =
          digestibleCarbs(food.carbs, food.fiber) * CALORIES_FOR_CARBS +
          food.fiber * CALORIES_FOR_FIBER;
        const foodCalFromFat = food.fat * CALORIES_FOR_FAT;
        const foodPctProtein = foodCalFromProtein / food.calories;
        const foodPctCarbs = foodCalFromCarbs / food.calories;
        const foodPctFat = foodCalFromFat / food.calories;

        const score =
          Math.abs(foodPctProtein - logPctProtein) +
          Math.abs(foodPctCarbs - logPctCarbs) +
          Math.abs(foodPctFat - logPctFat);

        if (score < bestScore) {
          bestScore = score;
          bestMatch = food;
        }
      }

      return bestMatch?.id || null;
    } catch (error) {
      console.error('Error finding food by nutritional profile:', error);
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'MigrationService.findFoodByNutritionalProfile');
      return null;
    }
  }

  private async migrateNutritionLogs(
    reportProgress?: (current: number, total: number) => void
  ): Promise<number> {
    if (!this.oldDB) {
      throw new Error('Old database not available');
    }

    const tableExists = await this.tableExists('UserNutrition');
    if (!tableExists) {
      console.log('UserNutrition table does not exist - skipping migration');
      reportProgress?.(0, 0);
      return 0;
    }

    const oldNutritionLogs = (await this.oldDB.getAllAsync(`
      SELECT * FROM UserNutrition 
      WHERE deletedAt IS NULL OR deletedAt = ''
    `)) as Record<string, any>[];

    const total = oldNutritionLogs.length;
    reportProgress?.(0, total);
    let migratedCount = 0;
    let processedRows = 0;

    for (const oldLog of oldNutritionLogs) {
      try {
        const name = await this.readProtectedValue(oldLog.name);
        const calories = await this.readProtectedValue(oldLog.calories);
        const protein = await this.readProtectedValue(oldLog.protein);
        const carbohydrate = await this.readProtectedValue(oldLog.carbohydrate);
        const sugar = await this.readProtectedValue(oldLog.sugar);
        const fiber = await this.readProtectedValue(oldLog.fiber);
        const fat = await this.readProtectedValue(oldLog.fat);
        const monounsaturatedFat = await this.readProtectedValue(oldLog.monounsaturatedFat);
        const polyunsaturatedFat = await this.readProtectedValue(oldLog.polyunsaturatedFat);
        const saturatedFat = await this.readProtectedValue(oldLog.saturatedFat);
        const transFat = await this.readProtectedValue(oldLog.transFat);
        const unsaturatedFat = await this.readProtectedValue(oldLog.unsaturatedFat);
        const alcohol = await this.readProtectedValue(oldLog.alcohol);
        const grams = await this.readProtectedValue(oldLog.grams);
        const mealType = await this.readProtectedValue(oldLog.mealType);

        const micros: Record<string, number> = {};

        const microFields = [
          { field: 'alcohol', value: alcohol },
          { field: 'sugar', value: sugar },
          { field: 'monounsaturatedFat', value: monounsaturatedFat },
          { field: 'polyunsaturatedFat', value: polyunsaturatedFat },
          { field: 'saturatedFat', value: saturatedFat },
          { field: 'transFat', value: transFat },
          { field: 'unsaturatedFat', value: unsaturatedFat },
        ];

        for (const { field, value } of microFields) {
          if (value !== null && value !== undefined && value !== '') {
            micros[field] = parseFloat(value) || 0;
          }
        }

        let newFoodId = '';
        let foodMatchMethod = '';

        if (name) {
          try {
            const matchingFoods = await database
              .get<Food>('foods')
              .query(Q.where('name', name.trim()), Q.where('deleted_at', Q.eq(null)))
              .fetch();

            if (matchingFoods.length > 0) {
              newFoodId = matchingFoods[0].id;
              foodMatchMethod = 'name';
            } else {
              const caloriesNum = parseFloat(calories) || 0;
              const proteinNum = parseFloat(protein) || 0;
              const carbsNum = parseFloat(carbohydrate) || 0;
              const fatNum = parseFloat(fat) || 0;

              newFoodId =
                (await this.findFoodByNutritionalProfile(
                  caloriesNum,
                  proteinNum,
                  carbsNum,
                  fatNum
                )) || '';
              foodMatchMethod = newFoodId ? 'nutritional_profile' : 'none';
            }
          } catch (error) {
            const caloriesNum = parseFloat(calories) || 0;
            const proteinNum = parseFloat(protein) || 0;
            const carbsNum = parseFloat(carbohydrate) || 0;
            const fatNum = parseFloat(fat) || 0;

            newFoodId =
              (await this.findFoodByNutritionalProfile(
                caloriesNum,
                proteinNum,
                carbsNum,
                fatNum
              )) || '';
            foodMatchMethod = newFoodId ? 'nutritional_profile' : 'none';
          }
        } else {
          const caloriesNum = parseFloat(calories) || 0;
          const proteinNum = parseFloat(protein) || 0;
          const carbsNum = parseFloat(carbohydrate) || 0;
          const fatNum = parseFloat(fat) || 0;

          newFoodId =
            (await this.findFoodByNutritionalProfile(caloriesNum, proteinNum, carbsNum, fatNum)) ||
            '';
          foodMatchMethod = newFoodId ? 'nutritional_profile' : 'none';
        }

        if (!newFoodId && name?.trim()) {
          const fallbackName = name.trim();
          const cachedFoodId = this.unmatchedLogFoodIds.get(fallbackName.toLowerCase());
          if (cachedFoodId) {
            newFoodId = cachedFoodId;
          } else {
            const createdFood = await database.write(async () =>
              database.get<Food>('foods').create((newFoodRecord) => {
                newFoodRecord.isAiGenerated = false;
                newFoodRecord.name = fallbackName;
                newFoodRecord.brand = undefined;
                newFoodRecord.barcode = undefined;
                newFoodRecord.calories = parseFloat(calories) || 0;
                newFoodRecord.protein = parseFloat(protein) || 0;
                newFoodRecord.carbs = parseFloat(carbohydrate) || 0;
                newFoodRecord.fat = parseFloat(fat) || 0;
                newFoodRecord.fiber = parseFloat(fiber) || 0;
                newFoodRecord.isFavorite = false;
                newFoodRecord.source = 'user';
                newFoodRecord.imageUrl = undefined;
                const foodCreatedAt = this.convertTimestamp(oldLog.createdAt);
                newFoodRecord.createdAt = foodCreatedAt;
                newFoodRecord.updatedAt = foodCreatedAt;
              })
            );
            newFoodId = createdFood.id;
            this.unmatchedLogFoodIds.set(fallbackName.toLowerCase(), newFoodId);
          }
        }

        if (!newFoodId) {
          processedRows++;
          reportProgress?.(processedRows, total);
          continue;
        }

        let gramsConsumed = parseFloat(grams) || 0;

        if (gramsConsumed === 0 && newFoodId) {
          const loggedCalories = parseFloat(calories) || 0;
          if (loggedCalories > 0) {
            try {
              const food = await database.get<Food>('foods').find(newFoodId);
              if (food?.calories > 0) {
                gramsConsumed = (loggedCalories * 100) / food.calories;
              }
            } catch {}
          }
        }

        const useUnknownGramsConvention = gramsConsumed === 0;
        const effectiveGrams = useUnknownGramsConvention ? 100 : gramsConsumed;

        const caloriesPer100g =
          effectiveGrams > 0 ? ((parseFloat(calories) || 0) * 100) / effectiveGrams : 0;
        const proteinPer100g =
          effectiveGrams > 0 ? ((parseFloat(protein) || 0) * 100) / effectiveGrams : 0;
        const carbsPer100g =
          effectiveGrams > 0 ? ((parseFloat(carbohydrate) || 0) * 100) / effectiveGrams : 0;
        const fatPer100g = effectiveGrams > 0 ? ((parseFloat(fat) || 0) * 100) / effectiveGrams : 0;
        const fiberPer100g =
          effectiveGrams > 0 ? ((parseFloat(fiber) || 0) * 100) / effectiveGrams : 0;

        const encrypted = await encryptNutritionLogSnapshot({
          loggedFoodName: name || undefined,
          loggedCalories: caloriesPer100g,
          loggedProtein: proteinPer100g,
          loggedCarbs: carbsPer100g,
          loggedFat: fatPer100g,
          loggedFiber: fiberPer100g,
          loggedMicros: Object.keys(micros).length > 0 ? micros : undefined,
        });

        let amountToStore = 1;
        if (gramsConsumed > 0) {
          amountToStore = gramsConsumed;
        } else if (useUnknownGramsConvention) {
          amountToStore = 100;
        }

        await database.write(async () => {
          await database.get<NutritionLog>('nutrition_logs').create((newLog) => {
            const createdAt = this.convertTimestamp(oldLog.createdAt);
            const rawDate = new Date(this.convertTimestamp(oldLog.date));
            const consumed = legacyConsumedDateTime(rawDate, new Date(createdAt));
            newLog.foodId = newFoodId;
            newLog.date = consumed.timestamp;
            newLog.timezone = consumed.timezone;
            newLog.type = this.mapMealType(mealType, createdAt);
            newLog.amount = amountToStore;
            newLog.portionId = undefined;
            newLog.loggedFoodNameRaw = encrypted.loggedFoodName;
            newLog.loggedCaloriesRaw = encrypted.loggedCalories;
            newLog.loggedProteinRaw = encrypted.loggedProtein;
            newLog.loggedCarbsRaw = encrypted.loggedCarbs;
            newLog.loggedFatRaw = encrypted.loggedFat;
            newLog.loggedFiberRaw = encrypted.loggedFiber;
            newLog.loggedMicrosRaw = encrypted.loggedMicrosJson;
            newLog.createdAt = createdAt;
            newLog.updatedAt = createdAt;
            newLog.deletedAt = oldLog.deletedAt
              ? this.convertTimestamp(oldLog.deletedAt)
              : undefined;
          });
        });
        migratedCount++;
      } catch (error) {
        console.error('Error migrating nutrition log:', error, 'Data:', oldLog);
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        handleError(error, 'MigrationService.migrateNutritionLog');
      }

      processedRows++;
      reportProgress?.(processedRows, total);
    }

    console.log('Migrated', migratedCount, ' out of', oldNutritionLogs.length, 'nutrition logs');
    return migratedCount;
  }

  private async migrateExercises(
    reportProgress?: (current: number, total: number) => void
  ): Promise<number> {
    if (!this.oldDB) {
      throw new Error('Old database not available');
    }

    const tableExists = await this.tableExists('Exercise');
    if (!tableExists) {
      console.log('Exercise table does not exist - skipping migration');
      reportProgress?.(0, 0);
      return 0;
    }

    const oldExercises = (await this.oldDB.getAllAsync(`
      SELECT * FROM Exercise 
      WHERE deletedAt IS NULL OR deletedAt = ''
    `)) as Record<string, any>[];

    const total = oldExercises.length;
    reportProgress?.(0, total);
    let migratedCount = 0;

    for (const oldExercise of oldExercises) {
      const name = (oldExercise.name || '').trim();
      try {
        const existing = await database
          .get<Exercise>('exercises')
          .query(Q.where('name', name), Q.where('deleted_at', Q.eq(null)))
          .fetch();

        if (existing.length > 0) {
          this.exerciseIdMap.set(Number(oldExercise.id), existing[0].id);
          migratedCount++;
          reportProgress?.(migratedCount, total);
          continue;
        }

        const newEx = await database.write(async () =>
          database.get<Exercise>('exercises').create((newExercise) => {
            newExercise.name = name || '';
            newExercise.description = oldExercise.description || '';
            newExercise.imageUrl = undefined;
            newExercise.muscleGroup = oldExercise.muscleGroup || 'other';
            newExercise.equipmentType = this.mapExerciseType(oldExercise.type);
            newExercise.mechanicType = this.determineMechanicType(
              oldExercise.type,
              oldExercise.muscleGroup
            );
            newExercise.loadMultiplier = this.determineLoadMultiplier(
              oldExercise.type,
              oldExercise.muscleGroup
            );
            newExercise.source = 'user';
            newExercise.createdAt = this.convertTimestamp(oldExercise.createdAt);
            newExercise.updatedAt = this.convertTimestamp(oldExercise.createdAt);
            newExercise.deletedAt = oldExercise.deletedAt
              ? this.convertTimestamp(oldExercise.deletedAt)
              : undefined;
          })
        );
        this.exerciseIdMap.set(Number(oldExercise.id), newEx.id);
        migratedCount++;
        reportProgress?.(migratedCount, total);
      } catch (error) {
        console.error('Error migrating exercise:', error, 'Data:', oldExercise);
        throw new Error(
          `Failed to migrate exercise: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    return migratedCount;
  }

  private mapExerciseType(type: string): EquipmentType {
    if (!type) {
      return 'bodyweight';
    }

    const lowerType = type.toLowerCase();
    if (lowerType.includes('dumbbell') || lowerType.includes('dumbell')) {
      return 'dumbbell';
    }

    if (lowerType.includes('barbell') || lowerType.includes('bar')) {
      return 'barbell';
    }

    if (lowerType.includes('machine')) {
      return 'plate_machine';
    }

    if (lowerType.includes('cable')) {
      return 'cable';
    }

    if (lowerType.includes('kettlebell') || lowerType.includes('kettle')) {
      return 'kettlebell';
    }

    if (lowerType.includes('band') || lowerType.includes('resistance')) {
      return 'resistance_band';
    }

    if (lowerType.includes('bodyweight') || lowerType.includes('body')) {
      return 'bodyweight';
    }

    return 'other';
  }

  /**
   * TODO: Deprecate this function
   */
  private determineMechanicType(type: string, muscleGroup: string): 'compound' | 'isolation' {
    if (!type || !muscleGroup) {
      return 'isolation';
    }

    const lowerType = type.toLowerCase();
    const lowerMuscleGroup = muscleGroup.toLowerCase();

    const compoundKeywords = [
      'squat',
      'deadlift',
      'bench',
      'press',
      'row',
      'pull',
      'clean',
      'snatch',
    ];
    const compoundMuscleGroups = ['legs', 'chest', 'back', 'shoulders'];

    const isCompoundType = compoundKeywords.some((keyword) => lowerType.includes(keyword));
    const isCompoundMuscle = compoundMuscleGroups.some((group) => lowerMuscleGroup.includes(group));

    return isCompoundType || isCompoundMuscle ? 'compound' : 'isolation';
  }

  private determineLoadMultiplier(type: string, muscleGroup: string): number {
    if (!type || !muscleGroup) {
      return 1.0;
    }

    const lowerType = type.toLowerCase();
    const lowerMuscleGroup = muscleGroup.toLowerCase();

    if (lowerType.includes('squat') || lowerType.includes('deadlift')) {
      return 1.5;
    }

    if (lowerType.includes('bench') || lowerType.includes('press')) {
      return 1.3;
    }

    if (lowerType.includes('row') || lowerType.includes('pull')) {
      return 1.2;
    }

    if (lowerMuscleGroup.includes('biceps') || lowerMuscleGroup.includes('triceps')) {
      return 0.8;
    }

    if (lowerMuscleGroup.includes('abs') || lowerMuscleGroup.includes('core')) {
      return 0.7;
    }

    if (lowerMuscleGroup.includes('calves') || lowerMuscleGroup.includes('forearms')) {
      return 0.6;
    }

    return 1.0;
  }

  private mapMealType(
    mealType: string | number,
    createdAt?: number
  ): 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'other' {
    if (!mealType) {
      if (createdAt != null) {
        const hour = new Date(createdAt).getHours();
        if (hour >= 5 && hour < 11) {
          return 'breakfast';
        }

        if (hour >= 11 && hour < 14) {
          return 'lunch';
        }

        if (hour >= 14 && hour < 21) {
          return 'dinner';
        }

        if (hour >= 21 || hour < 5) {
          return 'snack';
        }
      }

      return 'other';
    }

    const numericMealType = typeof mealType === 'string' ? parseInt(mealType, 10) : mealType;

    if (!isNaN(numericMealType)) {
      switch (numericMealType) {
        case 1:
          return 'breakfast';
        case 2:
          return 'lunch';
        case 3:
          return 'dinner';
        case 4:
          return 'snack';
        case 0:
        default:
          return 'other';
      }
    }

    const lowerMealType = mealType.toString().toLowerCase();

    if (lowerMealType.includes('breakfast')) {
      return 'breakfast';
    }

    if (lowerMealType.includes('lunch')) {
      return 'lunch';
    }

    if (lowerMealType.includes('dinner')) {
      return 'dinner';
    }

    if (lowerMealType.includes('snack')) {
      return 'snack';
    }

    return 'other';
  }

  private async migrateWorkouts(
    reportProgress?: (current: number, total: number) => void
  ): Promise<number> {
    if (!this.oldDB) {
      throw new Error('Old database not available');
    }

    const tableExists = await this.tableExists('Workout');
    if (!tableExists) {
      console.log('Workout table does not exist - skipping migration');
      reportProgress?.(0, 0);
      return 0;
    }

    const oldWorkouts = (await this.oldDB.getAllAsync(`
      SELECT * FROM Workout 
      WHERE deletedAt IS NULL OR deletedAt = ''
    `)) as Record<string, any>[];

    const total = oldWorkouts.length;
    reportProgress?.(0, total);
    let migratedCount = 0;

    for (const oldWorkout of oldWorkouts) {
      try {
        const newTemplate = await database.write(async () =>
          database.get<WorkoutTemplate>('workout_templates').create((newWorkout) => {
            newWorkout.name = oldWorkout.title || '';
            newWorkout.description = oldWorkout.description || '';
            newWorkout.workoutInsightsType = parseWorkoutInsightsType(
              oldWorkout.volumeCalculationType
            );
            newWorkout.weekDaysJson = this.mapRecurringOnWeek(oldWorkout.recurringOnWeek);
            newWorkout.isArchived = false;
            newWorkout.createdAt = this.convertTimestamp(oldWorkout.createdAt);
            newWorkout.updatedAt = this.convertTimestamp(oldWorkout.createdAt);
            newWorkout.deletedAt = oldWorkout.deletedAt
              ? this.convertTimestamp(oldWorkout.deletedAt)
              : undefined;
          })
        );
        this.workoutIdToTemplateId.set(Number(oldWorkout.id), newTemplate.id);
        migratedCount++;
        reportProgress?.(migratedCount, total);
      } catch (error) {
        console.error('Error migrating workout:', error, 'Data:', oldWorkout);
        throw new Error(
          `Failed to migrate workout: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    return migratedCount;
  }

  private mapRecurringOnWeek(recurringOnWeek: string): number[] {
    if (!recurringOnWeek) {
      return [];
    }

    const dayMap: Record<string, number> = {
      monday: 0,
      tuesday: 1,
      wednesday: 2,
      thursday: 3,
      friday: 4,
      saturday: 5,
      sunday: 6,
    };

    const lowerDay = recurringOnWeek.toLowerCase().trim();
    const dayIndex = dayMap[lowerDay];

    return dayIndex !== undefined ? [dayIndex] : [];
  }

  private async migrateWorkoutLogs(
    reportProgress?: (current: number, total: number) => void
  ): Promise<number> {
    if (!this.oldDB) {
      throw new Error('Old database not available');
    }

    const tableExists = await this.tableExists('WorkoutEvent');
    if (!tableExists) {
      console.log('WorkoutEvent table does not exist - skipping migration');
      reportProgress?.(0, 0);
      return 0;
    }

    const oldWorkoutLogs = (
      (await this.oldDB.getAllAsync(`
      SELECT * FROM WorkoutEvent 
      WHERE deletedAt IS NULL OR deletedAt = ''
    `)) as Record<string, any>[]
    ).filter((event) => this.isPerformedWorkoutEvent(event));

    const total = oldWorkoutLogs.length;
    reportProgress?.(0, total);
    let migratedCount = 0;

    for (const oldWorkoutLog of oldWorkoutLogs) {
      try {
        const startedAt = this.convertTimestamp(oldWorkoutLog.date);
        const durationMinutes = Number(oldWorkoutLog.duration);
        const completedAt =
          Number.isFinite(durationMinutes) && durationMinutes > 0
            ? startedAt + durationMinutes * 60_000
            : startedAt;
        const totalVolume =
          this.parseWorkoutVolume(oldWorkoutLog.workoutVolume) ||
          this.volumeOfEventBlocks(this.parseEventBlocks(oldWorkoutLog));
        const newLog = await database.write(async () =>
          database.get<WorkoutLog>('workout_logs').create((newWorkoutLog) => {
            newWorkoutLog.templateId =
              this.workoutIdToTemplateId.get(Number(oldWorkoutLog.workoutId)) ||
              oldWorkoutLog.workoutId?.toString() ||
              '';
            newWorkoutLog.workoutName = oldWorkoutLog.title || '';
            newWorkoutLog.startedAt = startedAt;
            newWorkoutLog.completedAt = completedAt;
            newWorkoutLog.totalVolume = totalVolume;
            newWorkoutLog.caloriesBurned = 0;
            newWorkoutLog.exhaustionLevel = oldWorkoutLog.exhaustionLevel || 0;
            newWorkoutLog.workoutScore = oldWorkoutLog.workoutScore || 0;
            newWorkoutLog.createdAt = this.convertTimestamp(oldWorkoutLog.createdAt);
            newWorkoutLog.updatedAt = this.convertTimestamp(oldWorkoutLog.createdAt);
            newWorkoutLog.deletedAt = oldWorkoutLog.deletedAt
              ? this.convertTimestamp(oldWorkoutLog.deletedAt)
              : undefined;
          })
        );
        this.workoutEventIdToLogId.set(Number(oldWorkoutLog.id), newLog.id);
        migratedCount++;
        reportProgress?.(migratedCount, total);
      } catch (error) {
        console.error('Error migrating workout log:', error, 'Data:', oldWorkoutLog);
        throw new Error(
          `Failed to migrate workout log: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    return migratedCount;
  }

  private async migrateWorkoutTemplateSets(
    totalForProgress: number,
    reportProgress?: (current: number, total: number) => void
  ): Promise<number> {
    if (!this.oldDB) {
      throw new Error('Old database not available');
    }

    const workoutTableExists = await this.tableExists('Workout');
    const setTableExists = await this.tableExists('Set');

    if (!workoutTableExists || !setTableExists) {
      console.log('Workout or Set table does not exist - skipping template sets migration');
      reportProgress?.(0, totalForProgress);
      return 0;
    }

    const oldWorkouts = (await this.oldDB.getAllAsync(`
      SELECT * FROM Workout 
      WHERE deletedAt IS NULL OR deletedAt = ''
    `)) as Record<string, any>[];

    reportProgress?.(0, totalForProgress);
    let migratedCount = 0;

    for (const oldWorkout of oldWorkouts) {
      const newTemplateId = this.workoutIdToTemplateId.get(Number(oldWorkout.id));
      if (!newTemplateId) {
        continue;
      }

      const oldSets = (await this.oldDB.getAllAsync(
        `SELECT * FROM "Set" WHERE workoutId = ? AND (deletedAt IS NULL OR deletedAt = '') ORDER BY setOrder, id`,
        [oldWorkout.id]
      )) as Record<string, any>[];

      const setsByExercise = new Map<string, Record<string, any>[]>();
      const exerciseOrder: string[] = [];

      for (const oldSet of oldSets) {
        const newExerciseId = this.exerciseIdMap.get(Number(oldSet.exerciseId));
        if (!newExerciseId) {
          continue;
        }

        if (!setsByExercise.has(newExerciseId)) {
          setsByExercise.set(newExerciseId, []);
          exerciseOrder.push(newExerciseId);
        }

        setsByExercise.get(newExerciseId)!.push(oldSet);
      }

      let exerciseIdx = 1;
      for (const exerciseId of exerciseOrder) {
        const exerciseSets = setsByExercise.get(exerciseId)!;
        const firstSet = exerciseSets[0];

        try {
          const templateExercise = await database.write(async () =>
            database.get<WorkoutTemplateExercise>('workout_template_exercises').create((te) => {
              te.templateId = newTemplateId;
              te.exerciseId = exerciseId;
              te.exerciseOrder = exerciseIdx++;
              te.groupId = firstSet.supersetName || undefined;
              const createdAt = this.convertTimestamp(firstSet.createdAt);
              te.createdAt = createdAt;
              te.updatedAt = createdAt;
            })
          );

          for (const oldSet of exerciseSets) {
            await database.write(async () => {
              await database.get<WorkoutTemplateSet>('workout_template_sets').create((ts) => {
                ts.templateExerciseId = templateExercise.id;
                ts.targetReps = Number(oldSet.reps) || 0;
                ts.targetWeight = Number(oldSet.weight) || 0;
                ts.restTimeAfter =
                  oldSet.restTime != null && oldSet.restTime !== ''
                    ? Number(oldSet.restTime)
                    : undefined;
                ts.setOrder = Number(oldSet.setOrder) || 0;
                ts.setType = oldSet.isDropSet ? 'drop_set' : 'normal';
                const createdAt = this.convertTimestamp(oldSet.createdAt);
                ts.createdAt = createdAt;
                ts.updatedAt = createdAt;
                ts.deletedAt = oldSet.deletedAt
                  ? this.convertTimestamp(oldSet.deletedAt)
                  : undefined;
              });
            });
            migratedCount++;
            reportProgress?.(migratedCount, totalForProgress);
          }
        } catch (error) {
          console.error('Error migrating template exercise/set:', error, 'Data:', firstSet);
          throw new Error(
            `Failed to migrate template set: ${error instanceof Error ? error.message : String(error)}`
          );
        }
      }
    }

    return migratedCount;
  }

  private async estimateMigratedWorkoutCalories(): Promise<number> {
    const profile = await loadWorkoutEnergyProfile();
    if (!profile) {
      return 0;
    }

    const estimates = new Map<string, number>();
    for (const logId of this.workoutEventIdToLogId.values()) {
      try {
        const kcal = await WorkoutService.estimateWorkoutKcal(logId, profile);
        if (kcal > 0) {
          estimates.set(logId, kcal);
        }
      } catch (error) {
        console.warn(`Could not estimate calories for migrated workout ${logId}:`, error);
      }
    }

    if (estimates.size === 0) {
      return 0;
    }

    await database.write(async () => {
      const logs = await fetchByIds<WorkoutLog>('workout_logs', 'id', [...estimates.keys()]);
      for (const chunk of chunked(logs, MAX_BATCH_OPERATIONS)) {
        await commitPrepared(database, chunk, () =>
          chunk.map((log) =>
            log.prepareUpdate((record) => {
              record.caloriesBurned = estimates.get(log.id)!;
            })
          )
        );
      }
    });

    return estimates.size;
  }

  private async migrateWorkoutLogSets(
    totalForProgress: number,
    reportProgress?: (current: number, total: number) => void
  ): Promise<number> {
    if (!this.oldDB) {
      throw new Error('Old database not available');
    }

    if (!(await this.tableExists('WorkoutEvent'))) {
      console.log('WorkoutEvent table does not exist - skipping log sets migration');
      reportProgress?.(0, totalForProgress);
      return 0;
    }

    const oldWorkoutLogs = (await this.oldDB.getAllAsync(`
      SELECT * FROM WorkoutEvent 
      WHERE deletedAt IS NULL OR deletedAt = ''
    `)) as Record<string, any>[];

    reportProgress?.(0, totalForProgress);
    let migratedCount = 0;

    for (const oldEvent of oldWorkoutLogs) {
      const newLogId = this.workoutEventIdToLogId.get(Number(oldEvent.id));
      if (!newLogId) {
        continue;
      }

      let exerciseIdx = 1;
      for (const block of this.parseEventBlocks(oldEvent)) {
        const exerciseId = this.exerciseIdMap.get(Number(block.exerciseId));
        if (!exerciseId || block.sets.length === 0) {
          continue;
        }

        const exerciseSets = block.sets;
        const firstSet = exerciseSets[0];

        try {
          const logExercise = await database.write(async () =>
            database.get<WorkoutLogExercise>('workout_log_exercises').create((le) => {
              le.workoutLogId = newLogId;
              le.exerciseId = exerciseId;
              le.exerciseOrder = exerciseIdx++;
              le.groupId = firstSet.supersetName || undefined;
              const createdAt = this.convertTimestamp(firstSet.createdAt ?? oldEvent.date);
              le.createdAt = createdAt;
              le.updatedAt = createdAt;
            })
          );

          let setIdx = 0;
          for (const oldSet of exerciseSets) {
            setIdx++;
            const parsedDifficultyLevel = Number(oldSet.difficultyLevel);
            const difficultyLevel =
              Number.isFinite(parsedDifficultyLevel) && parsedDifficultyLevel >= 1
                ? Math.min(10, parsedDifficultyLevel)
                : undefined;

            await database.write(async () => {
              await database.get<WorkoutLogSet>('workout_log_sets').create((ls) => {
                ls.logExerciseId = logExercise.id;
                ls.reps = Number(oldSet.reps) || 0;
                ls.weight = this.setWeightKg(oldSet);
                ls.partials = undefined;
                ls.restTimeAfter = Number(oldSet.restTime) || 0;
                ls.repsInReserve = 0;
                ls.rirRecorded = false;
                ls.difficultyLevel = difficultyLevel;
                ls.completionStatus = 'performed';
                ls.setType = oldSet.isDropSet ? 'drop_set' : 'normal';
                ls.setOrder = setIdx;
                const createdAt = this.convertTimestamp(oldSet.createdAt ?? oldEvent.date);
                ls.createdAt = createdAt;
                ls.updatedAt = createdAt;
                ls.deletedAt = oldSet.deletedAt
                  ? this.convertTimestamp(oldSet.deletedAt)
                  : undefined;
                ls.legacyIsSkipped = undefined;
              });
            });
            migratedCount++;
            reportProgress?.(migratedCount, totalForProgress);
          }
        } catch (error) {
          console.error('Error migrating log exercise/set:', error, 'Data:', firstSet);
          throw new Error(
            `Failed to migrate log set: ${error instanceof Error ? error.message : String(error)}`
          );
        }
      }
    }

    return migratedCount;
  }

  private isPerformedWorkoutEvent(event: Record<string, any>): boolean {
    const status = typeof event.status === 'string' ? event.status.toLowerCase() : '';
    if (status !== 'scheduled' && status !== 'upcoming') {
      return true;
    }

    return this.parseEventBlocks(event).length > 0;
  }

  private parseEventBlocks(
    event: Record<string, any>
  ): { exerciseId: number; sets: Record<string, any>[] }[] {
    let parsed: unknown;
    try {
      parsed = typeof event.exerciseData === 'string' ? JSON.parse(event.exerciseData || '[]') : [];
    } catch {
      return [];
    }

    if (!Array.isArray(parsed)) {
      return [];
    }

    const blocks: { exerciseId: number; sets: Record<string, any>[] }[] = [];
    for (const block of parsed) {
      if (!block || typeof block !== 'object' || !Array.isArray(block.sets)) {
        continue;
      }

      const sets = block.sets.filter(
        (set: unknown): set is Record<string, any> => !!set && typeof set === 'object'
      );
      if (sets.length > 0) {
        blocks.push({ exerciseId: Number(block.exerciseId ?? sets[0].exerciseId), sets });
      }
    }

    return blocks;
  }

  private setWeightKg(set: Record<string, any>): number {
    const weight = Number(set.weight);
    if (!Number.isFinite(weight)) {
      return 0;
    }

    return set.unitSystem === 'imperial' ? (convert(weight, 'lb').to('kg') as number) : weight;
  }

  private volumeOfEventBlocks(blocks: { sets: Record<string, any>[] }[]): number {
    let volume = 0;
    for (const block of blocks) {
      for (const set of block.sets) {
        volume += (Number(set.reps) || 0) * this.setWeightKg(set);
      }
    }

    return Math.round(volume * 100) / 100;
  }

  private async migrateChatMessages(): Promise<number> {
    if (!this.oldDB || !(await this.tableExists('Chat'))) {
      return 0;
    }

    const oldMessages = (await this.oldDB.getAllAsync(`
      SELECT * FROM Chat 
      WHERE (deletedAt IS NULL OR deletedAt = '') AND (type IS NULL OR type = 'text')
      ORDER BY id
    `)) as Record<string, any>[];

    let migratedCount = 0;
    for (const oldMessage of oldMessages) {
      const message = typeof oldMessage.message === 'string' ? oldMessage.message.trim() : '';
      if (!message) {
        continue;
      }

      const createdAt = this.convertTimestamp(oldMessage.createdAt);
      await database.write(async () =>
        database.get<ChatMessage>('chat_messages').create((chat) => {
          chat.sender = oldMessage.sender === 'user' ? 'user' : 'coach';
          chat.message = message;
          chat.messageType = 'text';
          chat.context = 'general';
          chat.createdAt = createdAt;
          chat.updatedAt = createdAt;
        })
      );
      migratedCount++;
    }

    return migratedCount;
  }

  private parseWorkoutVolume(workoutVolume: string): number {
    if (!workoutVolume) {
      return 0;
    }

    try {
      const parsed = JSON.parse(workoutVolume);
      if (typeof parsed === 'number') {
        return parsed;
      }

      if (typeof parsed === 'object' && parsed.total) {
        return parsed.total;
      }
    } catch {
      const num = parseFloat(workoutVolume);
      return isNaN(num) ? 0 : num;
    }

    return 0;
  }

  private mapFitnessGoalToWeightGoal(fitnessGoals: string): 'lose' | 'gain' | 'maintain' {
    if (!fitnessGoals) {
      return 'maintain';
    }

    const lowerGoals = fitnessGoals.toLowerCase();
    if (lowerGoals.includes('lose') || lowerGoals.includes('cut')) {
      return 'lose';
    } else if (lowerGoals.includes('gain') || lowerGoals.includes('bulk')) {
      return 'gain';
    }

    return 'maintain';
  }

  private mapFitnessGoal(
    fitnessGoals: string
  ): 'hypertrophy' | 'strength' | 'endurance' | 'weight_loss' | 'general' {
    if (!fitnessGoals) {
      return 'general';
    }

    const lowerGoals = fitnessGoals.toLowerCase();

    if (lowerGoals.includes('lose') && lowerGoals.includes('weight')) {
      return 'weight_loss';
    }

    if (lowerGoals.includes('cut') || lowerGoals.includes('shred') || lowerGoals.includes('lean')) {
      return 'weight_loss';
    }

    if (
      lowerGoals.includes('gain') &&
      (lowerGoals.includes('muscle') || lowerGoals.includes('mass'))
    ) {
      return 'hypertrophy';
    }

    if (
      lowerGoals.includes('bulk') ||
      lowerGoals.includes('hypertrophy') ||
      lowerGoals.includes('build')
    ) {
      return 'hypertrophy';
    }

    if (
      lowerGoals.includes('strength') ||
      lowerGoals.includes('power') ||
      lowerGoals.includes('strong')
    ) {
      return 'strength';
    }

    if (
      lowerGoals.includes('endurance') ||
      lowerGoals.includes('cardio') ||
      lowerGoals.includes('stamina')
    ) {
      return 'endurance';
    }

    if (lowerGoals.includes('maintain') && lowerGoals.includes('weight')) {
      return 'general';
    }

    if (
      lowerGoals.includes('fitness') ||
      lowerGoals.includes('health') ||
      lowerGoals.includes('active')
    ) {
      return 'general';
    }

    return 'general';
  }

  private genderReverseMap: Map<string, 'male' | 'female' | 'other'> | null = null;

  private getGenderReverseMap(): Map<string, 'male' | 'female' | 'other'> {
    if (this.genderReverseMap) {
      return this.genderReverseMap;
    }

    const map = new Map<string, 'male' | 'female' | 'other'>();
    const genderKeys: [string, 'male' | 'female' | 'other'][] = [
      ['onboarding.personalInfo.gender.male', 'male'],
      ['onboarding.personalInfo.gender.female', 'female'],
      ['onboarding.personalInfo.gender.other', 'other'],
      ['editPersonalInfo.male', 'male'],
      ['editPersonalInfo.female', 'female'],
      ['editPersonalInfo.other', 'other'],
    ];

    const locales = Object.keys(i18n.options.resources || {});
    for (const lng of locales) {
      for (const [key, canonical] of genderKeys) {
        try {
          const value = i18n.t(key, { lng });
          if (value && typeof value === 'string' && value !== key) {
            const normalized = value.trim().toLowerCase();
            if (normalized) {
              map.set(normalized, canonical);
            }
          }
        } catch {}
      }
    }

    this.genderReverseMap = map;
    return map;
  }

  private mapGender(gender: string): 'male' | 'female' | 'other' {
    if (!gender) {
      return 'other';
    }

    const normalized = gender.trim().toLowerCase();
    const canonical = this.getGenderReverseMap().get(normalized);
    if (canonical) {
      return canonical;
    }

    return 'other';
  }

  private mapActivityLevel(activityLevel: string): number {
    if (!activityLevel) {
      return 3;
    }

    const lowerLevel = activityLevel.toLowerCase().trim();
    if (lowerLevel === 'sedentary') {
      return 1;
    } else if (lowerLevel === 'lightly_active') {
      return 2;
    } else if (lowerLevel === 'moderately_active') {
      return 3;
    } else if (lowerLevel === 'very_active') {
      return 4;
    } else if (lowerLevel === 'super_active') {
      return 5;
    }

    const num = parseInt(activityLevel, 10);
    return isNaN(num) ? 3 : Math.min(5, Math.max(1, num));
  }

  private mapLiftingExperience(
    liftingExperience: string
  ): 'beginner' | 'intermediate' | 'advanced' {
    if (!liftingExperience) {
      return 'beginner';
    }

    const lowerExperience = liftingExperience.toLowerCase().trim();
    if (lowerExperience === 'beginner') {
      return 'beginner';
    } else if (lowerExperience === 'intermediate') {
      return 'intermediate';
    } else if (lowerExperience === 'advanced') {
      return 'advanced';
    }

    return 'beginner';
  }

  private async validateMigration(result: MigrationResult): Promise<void> {
    const nutritionGoalsCount = await database
      .get<NutritionGoal>('nutrition_goals')
      .query()
      .fetchCount();
    const userMetricsCount = await database.get<UserMetric>('user_metrics').query().fetchCount();
    const usersCount = await database.get<User>('users').query().fetchCount();
    const foodsCount = await database.get<Food>('foods').query().fetchCount();
    const nutritionLogsCount = await database
      .get<NutritionLog>('nutrition_logs')
      .query()
      .fetchCount();
    const exercisesCount = await database.get<Exercise>('exercises').query().fetchCount();
    const workoutsCount = await database
      .get<WorkoutTemplate>('workout_templates')
      .query()
      .fetchCount();
    const workoutLogsCount = await database.get<WorkoutLog>('workout_logs').query().fetchCount();
    const templateSetsCount = await database
      .get<WorkoutTemplateSet>('workout_template_sets')
      .query()
      .fetchCount();
    const logSetsCount = await database.get<WorkoutLogSet>('workout_log_sets').query().fetchCount();

    console.log(
      `Migration validation: ${nutritionGoalsCount} nutrition goals, ${userMetricsCount} user metrics, ${usersCount} users, ${foodsCount} foods, ${nutritionLogsCount} nutrition logs, ${exercisesCount} exercises, ${workoutsCount} workouts, ${workoutLogsCount} workout logs, ${templateSetsCount} template sets, ${logSetsCount} log sets`
    );

    if (result.details.fitnessGoalsMigrated > 0 && nutritionGoalsCount === 0) {
      throw new Error('Fitness goals migration validation failed');
    }

    if (result.details.userMetricsMigrated > 0 && userMetricsCount === 0) {
      throw new Error('User metrics migration validation failed');
    }

    if (result.details.usersMigrated > 0 && usersCount === 0) {
      throw new Error('Users migration validation failed');
    }

    if (result.details.foodsMigrated > 0 && foodsCount === 0) {
      throw new Error('Foods migration validation failed');
    }

    if (result.details.nutritionLogsMigrated > 0 && nutritionLogsCount === 0) {
      throw new Error('Nutrition logs migration validation failed');
    }

    if (result.details.exercisesMigrated > 0 && exercisesCount === 0) {
      throw new Error('Exercises migration validation failed');
    }

    if (result.details.workoutsMigrated > 0 && workoutsCount === 0) {
      throw new Error('Workouts migration validation failed');
    }

    if (result.details.workoutLogsMigrated > 0 && workoutLogsCount === 0) {
      throw new Error('Workout logs migration validation failed');
    }

    if (
      result.details.templateSetsMigrated > 0 &&
      templateSetsCount < result.details.templateSetsMigrated
    ) {
      throw new Error('Workout template sets migration validation failed');
    }

    if (result.details.logSetsMigrated > 0 && logSetsCount < result.details.logSetsMigrated) {
      throw new Error('Workout log sets migration validation failed');
    }
  }

  async migrateAll(options?: MigrateAllOptions): Promise<MigrationResult> {
    const onProgress = options?.onProgress;
    const result: MigrationResult = {
      success: false,
      fitnessGoals: 0,
      userMetrics: 0,
      users: 0,
      foods: 0,
      nutritionLogs: 0,
      exercises: 0,
      workouts: 0,
      workoutLogs: 0,
      templateSets: 0,
      workoutLogSets: 0,
      details: {
        fitnessGoalsMigrated: 0,
        userMetricsMigrated: 0,
        usersMigrated: 0,
        foodsMigrated: 0,
        nutritionLogsMigrated: 0,
        exercisesMigrated: 0,
        workoutsMigrated: 0,
        workoutLogsMigrated: 0,
        templateSetsMigrated: 0,
        logSetsMigrated: 0,
        errors: [],
      },
    };

    try {
      if (!(await this.checkOldDatabaseExists())) {
        throw new Error('Old database not found or not accessible');
      }

      console.log('Database exists... Starting migration from old database...');

      if (!isProduction()) {
        try {
          const tables = await this.getOldDatabaseTables();
          console.log('Old database tables:', tables);
        } catch (error) {
          console.log('Could not retrieve old database tables:', error);
        }
      }

      const summary = await this.getMigrationSummary();

      this.exerciseIdMap.clear();
      this.workoutIdToTemplateId.clear();
      this.workoutEventIdToLogId.clear();
      this.unmatchedLogFoodIds.clear();
      this.foodIdMap.clear();

      const report = (step: MigrationStepKey) => this.createProgressReporter(step, onProgress);

      console.log('Migrating fitness goals...');
      result.details.fitnessGoalsMigrated = await this.migrateFitnessGoals(report('fitness_goals'));
      result.fitnessGoals = result.details.fitnessGoalsMigrated;

      console.log('Migrating user metrics...');
      result.details.userMetricsMigrated = await this.migrateUserMetrics(report('user_metrics'));
      result.userMetrics = result.details.userMetricsMigrated;

      console.log('Migrating users...');
      result.details.usersMigrated = await this.migrateUsers(report('users'));
      result.users = result.details.usersMigrated;

      console.log('Migrating foods...');
      result.details.foodsMigrated = await this.migrateFoods(report('foods'));
      result.foods = result.details.foodsMigrated;

      console.log('Migrating nutrition logs...');
      result.details.nutritionLogsMigrated = await this.migrateNutritionLogs(
        report('nutrition_logs')
      );
      result.nutritionLogs = result.details.nutritionLogsMigrated;

      console.log('Migrating exercises...');
      result.details.exercisesMigrated = await this.migrateExercises(report('exercises'));
      result.exercises = result.details.exercisesMigrated;

      console.log('Migrating workouts...');
      result.details.workoutsMigrated = await this.migrateWorkouts(report('workouts'));
      result.workouts = result.details.workoutsMigrated;

      console.log('Migrating workout logs...');
      result.details.workoutLogsMigrated = await this.migrateWorkoutLogs(report('workout_logs'));
      result.workoutLogs = result.details.workoutLogsMigrated;

      console.log('Migrating workout template sets...');
      result.details.templateSetsMigrated = await this.migrateWorkoutTemplateSets(
        summary.templateSetsCount,
        report('workout_template_sets')
      );
      result.templateSets = result.details.templateSetsMigrated;

      console.log('Migrating workout log sets...');
      result.details.logSetsMigrated = await this.migrateWorkoutLogSets(
        summary.logSetsCount,
        report('workout_log_sets')
      );
      result.workoutLogSets = result.details.logSetsMigrated;

      try {
        console.log('Estimating calories burned for migrated workouts...');
        await this.estimateMigratedWorkoutCalories();
      } catch (error) {
        console.error('Error estimating migrated workout calories:', error);
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        handleError(error, 'MigrationService.estimateMigratedWorkoutCalories');
      }

      try {
        console.log('Migrating chat messages...');
        await this.migrateChatMessages();
      } catch (error) {
        console.error('Error migrating chat messages:', error);
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        handleError(error, 'MigrationService.migrateChatMessages');
      }

      console.log('Deduplicating food entries...');
      const deduplicationResult = await this.deduplicateFoods();
      console.log(`Deduplicated ${deduplicationResult.duplicatesRemoved} duplicate food entries`);

      onProgress?.({ step: 'validating' });
      console.log('Validating migration...');
      await this.validateMigration(result);

      result.success = true;
      console.log('Migration completed successfully!');
    } catch (error) {
      console.error('Migration failed:', error);
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'MigrationService.runMigration');
      result.error = error instanceof Error ? error.message : 'Unknown error';
      result.details.errors.push(result.error);
      result.success = false;
    }

    return result;
  }

  async getMigrationSummary(): Promise<{
    fitnessGoalsCount: number;
    userMetricsCount: number;
    usersCount: number;
    foodsCount: number;
    nutritionLogsCount: number;
    exercisesCount: number;
    workoutsCount: number;
    workoutLogsCount: number;
    templateSetsCount: number;
    logSetsCount: number;
    tables: string[];
  }> {
    if (!this.oldDB) {
      return {
        fitnessGoalsCount: 0,
        userMetricsCount: 0,
        usersCount: 0,
        foodsCount: 0,
        nutritionLogsCount: 0,
        exercisesCount: 0,
        workoutsCount: 0,
        workoutLogsCount: 0,
        templateSetsCount: 0,
        logSetsCount: 0,
        tables: [],
      };
    }

    const tables = await this.getOldDatabaseTables();

    let fitnessGoalsCount = 0;
    let userMetricsCount = 0;
    let usersCount = 0;
    let foodsCount = 0;
    let nutritionLogsCount = 0;
    let exercisesCount = 0;
    let workoutsCount = 0;
    let workoutLogsCount = 0;
    let templateSetsCount = 0;
    let logSetsCount = 0;

    try {
      if (tables.includes('FitnessGoals')) {
        const result = (await this.oldDB.getAllAsync(`
          SELECT COUNT(*) as count FROM FitnessGoals 
          WHERE deletedAt IS NULL OR deletedAt = ''
        `)) as { count: number }[];
        fitnessGoalsCount = result[0]?.count || 0;
      }

      if (tables.includes('UserMetrics')) {
        const result = (await this.oldDB.getAllAsync(`
          SELECT COUNT(*) as count FROM UserMetrics 
          WHERE deletedAt IS NULL OR deletedAt = ''
        `)) as { count: number }[];
        userMetricsCount = result[0]?.count || 0;
      }

      if (tables.includes('User')) {
        const result = (await this.oldDB.getAllAsync(`
          SELECT COUNT(*) as count FROM User 
          WHERE deletedAt IS NULL OR deletedAt = ''
        `)) as { count: number }[];
        usersCount = result[0]?.count || 0;
      }

      if (tables.includes('Food')) {
        const result = (await this.oldDB.getAllAsync(`
          SELECT COUNT(*) as count FROM Food 
          WHERE deletedAt IS NULL OR deletedAt = ''
        `)) as { count: number }[];
        foodsCount = result[0]?.count || 0;
      }

      if (tables.includes('UserNutrition')) {
        const result = (await this.oldDB.getAllAsync(`
          SELECT COUNT(*) as count FROM UserNutrition 
          WHERE deletedAt IS NULL OR deletedAt = ''
        `)) as { count: number }[];
        nutritionLogsCount = result[0]?.count || 0;
      }

      if (tables.includes('Exercise')) {
        const result = (await this.oldDB.getAllAsync(`
          SELECT COUNT(*) as count FROM Exercise 
          WHERE deletedAt IS NULL OR deletedAt = ''
        `)) as { count: number }[];
        exercisesCount = result[0]?.count || 0;
      }

      if (tables.includes('Workout')) {
        const result = (await this.oldDB.getAllAsync(`
          SELECT COUNT(*) as count FROM Workout 
          WHERE deletedAt IS NULL OR deletedAt = ''
        `)) as { count: number }[];
        workoutsCount = result[0]?.count || 0;
      }

      if (tables.includes('WorkoutEvent')) {
        const events = (await this.oldDB.getAllAsync(`
          SELECT * FROM WorkoutEvent 
          WHERE deletedAt IS NULL OR deletedAt = ''
        `)) as Record<string, any>[];
        for (const event of events) {
          if (!this.isPerformedWorkoutEvent(event)) {
            continue;
          }

          workoutLogsCount++;
          for (const block of this.parseEventBlocks(event)) {
            logSetsCount += block.sets.length;
          }
        }
      }

      if (tables.includes('Set')) {
        const templateResult = (await this.oldDB.getAllAsync(`
          SELECT COUNT(*) as count FROM "Set" s
          INNER JOIN Workout w ON s.workoutId = w.id
          WHERE (s.deletedAt IS NULL OR s.deletedAt = '') AND (w.deletedAt IS NULL OR w.deletedAt = '')
        `)) as { count: number }[];
        templateSetsCount = templateResult[0]?.count || 0;
      }
    } catch (error) {
      console.error('Error getting migration summary:', error);
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'MigrationService.getMigrationSummary');
    }

    return {
      fitnessGoalsCount,
      userMetricsCount,
      usersCount,
      foodsCount,
      nutritionLogsCount,
      exercisesCount,
      workoutsCount,
      workoutLogsCount,
      templateSetsCount,
      logSetsCount,
      tables,
    };
  }

  private async deduplicateFoods(): Promise<{ duplicatesRemoved: number }> {
    const allFoods = await database
      .get<Food>('foods')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();

    const processedGroups = new Set<string>();
    const foodIdMap = new Map<string, string>();

    const foodsByBarcode = new Map<string, Food[]>();
    for (const food of allFoods) {
      if (food.barcode) {
        if (!foodsByBarcode.has(food.barcode)) {
          foodsByBarcode.set(food.barcode, []);
        }

        foodsByBarcode.get(food.barcode)!.push(food);
      }
    }

    for (const [barcode, duplicateFoods] of foodsByBarcode) {
      if (duplicateFoods.length > 1) {
        const foodToKeep = this.selectBestFoodToKeep(duplicateFoods);
        const foodsToDelete = duplicateFoods.filter((f) => f.id !== foodToKeep.id);

        for (const foodToDelete of foodsToDelete) {
          foodIdMap.set(foodToDelete.id, foodToKeep.id);
        }

        processedGroups.add(`barcode:${barcode}`);
      }
    }

    const foodsByProfile = new Map<string, Food[]>();
    for (const food of allFoods) {
      if (food.barcode && processedGroups.has(`barcode:${food.barcode}`)) {
        continue;
      }

      const profileKey = this.createFoodProfileKey(food);
      if (!foodsByProfile.has(profileKey)) {
        foodsByProfile.set(profileKey, []);
      }

      foodsByProfile.get(profileKey)!.push(food);
    }

    for (const [profile, duplicateFoods] of foodsByProfile) {
      if (duplicateFoods.length > 1) {
        const foodToKeep = this.selectBestFoodToKeep(duplicateFoods);
        const foodsToDelete = duplicateFoods.filter((f) => f.id !== foodToKeep.id);

        for (const foodToDelete of foodsToDelete) {
          foodIdMap.set(foodToDelete.id, foodToKeep.id);
        }

        processedGroups.add(`profile:${profile}`);
      }
    }

    let totalRemoved = 0;
    for (const [oldFoodId, newFoodId] of foodIdMap) {
      await database.write(async (writer) => {
        const nutritionLogs = await database
          .get<NutritionLog>('nutrition_logs')
          .query(Q.where('food_id', oldFoodId))
          .fetch();

        for (const log of nutritionLogs) {
          await log.update((l) => {
            l.foodId = newFoodId;
          });
        }

        const mealFoods = await database
          .get<MealFood>('meal_foods')
          .query(Q.where('food_id', oldFoodId))
          .fetch();

        for (const mealFood of mealFoods) {
          await mealFood.update((mf) => {
            mf.foodId = newFoodId;
          });
        }

        const foodFoodPortions = await database
          .get<FoodFoodPortion>('food_food_portions')
          .query(Q.where('food_id', oldFoodId))
          .fetch();

        for (const foodFoodPortion of foodFoodPortions) {
          await foodFoodPortion.update((ffp) => {
            ffp.foodId = newFoodId;
          });
        }

        const foodToDelete = await database.get<Food>('foods').find(oldFoodId);
        await writer.callWriter(() => foodToDelete.markAsDeleted());
        totalRemoved++;
      });
    }

    return { duplicatesRemoved: totalRemoved };
  }

  private createFoodProfileKey(food: Food): string {
    const normalizedName = (food.name || '').toLowerCase().trim();
    const calories = Math.round(food.calories);
    const protein = Math.round(food.protein * 10) / 10;
    const carbs = Math.round(food.carbs * 10) / 10;
    const fat = Math.round(food.fat * 10) / 10;

    return `${normalizedName}|${calories}|${protein}|${carbs}|${fat}`;
  }

  private selectBestFoodToKeep(duplicateFoods: Food[]): Food {
    const sorted = [...duplicateFoods].sort((a, b) => {
      if (a.isAiGenerated && !b.isAiGenerated) {
        return -1;
      }

      if (!a.isAiGenerated && b.isAiGenerated) {
        return 1;
      }

      const aScore = this.calculateFoodCompletenessScore(a);
      const bScore = this.calculateFoodCompletenessScore(b);
      if (aScore !== bScore) {
        return bScore - aScore;
      }

      return a.createdAt - b.createdAt;
    });

    return sorted[0];
  }

  private calculateFoodCompletenessScore(food: Food): number {
    let score = 0;

    if (food.brand) {
      score += 2;
    }

    if (food.barcode) {
      score += 3;
    }

    if (food.micros && Object.keys(food.micros).length > 0) {
      score += 2;
    }

    if (food.fiber > 0) {
      score += 1;
    }

    if (food.source === 'user') {
      score += 1;
    }

    return score;
  }
}
