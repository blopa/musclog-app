import { Q } from '@nozbe/watermelondb';
import { differenceInCalendarDays } from 'date-fns';

import { REPAIR_DESCRIPTORS } from '@/constants/database';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import {
  decryptNumber,
  encryptNumber,
  encryptNutritionLogSnapshot,
  encryptNutritionLogSnapshotPatch,
  type NutritionLogSnapshotRawPatch,
} from '@/database/encryptionHelpers';
import Food from '@/database/models/Food';
import { KEEP_MEAL_TYPES, type MealTypeTarget } from '@/database/models/mealTypeTarget';
import NutritionLog, { MealType } from '@/database/models/NutritionLog';
import { getNutritionDayCoverage, loggedOrFastedDayKeys } from '@/database/nutritionDayCoverage';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { planFoodDensityUpdate } from '@/database/services/foodDensityUpdate';
import { FoodService } from '@/database/services/FoodService';
import { MealService } from '@/database/services/MealService';
import i18n from '@/lang/lang';
import {
  exportLogsToHealthPlatform,
  removeLogsFromHealthPlatform,
} from '@/services/nutritionHealthExport';
import type { EditedFoodOverrides } from '@/types/foodEditing';
import {
  combineLocalDateAndTime,
  consumedDateTimeFromDate,
  consumedDateTimeOnDay,
  dayKeyRange,
  dayKeyRangeForLocalDate,
  MS_PER_SOLAR_DAY,
  utcDayKeyFromLocalDate,
  utcNormalizedDayKey,
  wallClockDateInTimezone,
} from '@/utils/calendarDate';
import { aiIngredientMacrosPer100g, totalCarbsForFoodSource } from '@/utils/carbsConvention';
import { getEncryptionKey } from '@/utils/encryption';
import { sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { type FoodLogFoodPatch, planFoodLogEdits } from '@/utils/foodLogEdits';
import type { VolumeEntry } from '@/utils/foodVolume';
import { handleError } from '@/utils/handleError';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';
import { widgetEvents } from '@/utils/widgetEvents';

import { DatabaseRepairService, retryAfterRepair } from './DatabaseRepairService';

function triggerWidgetUpdate(): void {
  widgetEvents.emitNutritionWidgetUpdate();
}

function publishNutritionChanges(
  label: string,
  {
    updated = [],
    deleted = [],
  }: { updated?: readonly NutritionLog[]; deleted?: readonly NutritionLog[] }
): void {
  triggerWidgetUpdate();
  if (updated.length > 0) {
    void exportLogsToHealthPlatform(updated, label);
  }

  if (deleted.length > 0) {
    void removeLogsFromHealthPlatform(deleted, label);
  }
}

function reanchoredOnDay(log: NutritionLog, targetDate: Date) {
  return consumedDateTimeFromDate(
    combineLocalDateAndTime(targetDate, wallClockDateInTimezone(log.date, log.timezone))
  );
}

async function retryOnResetError<T>(
  queryFn: () => Promise<T>,
  maxRetries: number = 3,
  initialDelay: number = 100
): Promise<T> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await queryFn();
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      const isResetError =
        message.includes('database is being reset') || message.includes('underlyingAdapter');

      if (isResetError && attempt < maxRetries - 1) {
        const delay = initialDelay * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }

      throw error;
    }
  }

  throw new Error('Max retries exceeded');
}

export async function scaleMealNutritionLogsToTotalGrams(
  entries: { log: NutritionLog; gramWeight: number }[],
  newTotalGrams: number
): Promise<void> {
  const totalGrams = entries.reduce((sum, e) => sum + e.gramWeight, 0);
  if (totalGrams <= 0) {
    throw new Error('Meal has no weight');
  }

  if (newTotalGrams <= 0) {
    throw new Error('Invalid target weight');
  }

  const ratio = newTotalGrams / totalGrams;

  const prepared = await Promise.all(
    entries.map(async ({ log, gramWeight }) => {
      if (gramWeight <= 0) {
        return {
          log,
          newAmount: roundToDecimalPlaces(log.amount * ratio, 6),
          portionId: log.portionId,
        };
      }

      const newGramWeight = gramWeight * ratio;
      let newAmount = newGramWeight;
      let portionId: string | undefined = log.portionId;

      if (log.portionId) {
        try {
          const portion = await log.portion;
          const pg = portion?.gramWeight;
          if (pg && pg > 0) {
            newAmount = roundToDecimalPlaces(newGramWeight / pg, 6);
          } else {
            portionId = undefined;
            newAmount = roundToDecimalPlaces(newGramWeight, 6);
          }
        } catch {
          portionId = undefined;
          newAmount = roundToDecimalPlaces(newGramWeight, 6);
        }
      } else {
        newAmount = roundToDecimalPlaces(newGramWeight, 6);
      }

      return { log, newAmount, portionId };
    })
  );

  await database.write(async () => {
    const now = Date.now();
    await database.batch(
      ...prepared.map(({ log, newAmount, portionId }) =>
        log.prepareUpdate((record) => {
          record.amount = newAmount;
          record.portionId = portionId;
          record.updatedAt = now;
        })
      )
    );
  });

  publishNutritionChanges('NutritionService.scaleMealNutritionLogsToTotalGrams', {
    updated: entries.map(({ log }) => log),
  });
}

export type LogFoodEntry = {
  foodId: string;
  date: Date;
  mealType: MealType;
  amount: number;
  portionId?: string;
  externalId?: string;
  groupId?: string;
  loggedMealName?: string;
  volume?: VolumeEntry;
};

export class NutritionService {
  static async logFood(
    foodId: string,
    date: Date,
    mealType: MealType,
    amount: number,
    portionId?: string,
    externalId?: string,
    groupId?: string,
    loggedMealName?: string,
    volume?: VolumeEntry
  ): Promise<NutritionLog> {
    return this.logFoodInternal(
      foodId,
      date,
      mealType,
      amount,
      portionId,
      externalId,
      groupId,
      loggedMealName,
      volume
    );
  }

  private static async prepareLogCreation(
    food: Food,
    entry: LogFoodEntry,
    now: number
  ): Promise<NutritionLog> {
    const consumed = consumedDateTimeFromDate(entry.date);
    const volume = sanitizeVolumeEntry(entry.volume);

    let resolvedPortionId = entry.portionId;
    if (!resolvedPortionId && food.resolvedNutritionBasis === 'per_serving') {
      const defaultPortion = await food.getDefaultPortionAsync();
      resolvedPortionId = defaultPortion?.id;
    }

    const encrypted = await encryptNutritionLogSnapshot({
      loggedFoodName: food.name ?? undefined,
      loggedCalories: food.calories ?? 0,
      loggedProtein: food.protein ?? 0,
      loggedCarbs: food.carbs ?? 0,
      loggedFat: food.fat ?? 0,
      loggedFiber: food.fiber ?? 0,
      loggedMicros: food.micros,
    });

    return database.get<NutritionLog>('nutrition_logs').prepareCreate((record) => {
      record.foodId = entry.foodId;
      record.externalId = entry.externalId;
      record.date = consumed.timestamp;
      record.timezone = consumed.timezone;
      record.type = entry.mealType;
      record.amount = entry.amount;
      record.portionId = resolvedPortionId;
      record.enteredUnit = volume.enteredUnit;
      record.enteredAmount = volume.enteredAmount;
      record.loggedFoodNameRaw = encrypted.loggedFoodName;
      record.loggedCaloriesRaw = encrypted.loggedCalories;
      record.loggedProteinRaw = encrypted.loggedProtein;
      record.loggedCarbsRaw = encrypted.loggedCarbs;
      record.loggedFatRaw = encrypted.loggedFat;
      record.loggedFiberRaw = encrypted.loggedFiber;
      record.loggedMicrosRaw = encrypted.loggedMicrosJson;
      record.loggedNutriscore = food.nutriscore ?? undefined;
      record.loggedEcoscore = food.ecoscore ?? undefined;
      record.loggedNovaGroup = food.novaGroup ?? undefined;
      record.snapshotBasis = food.resolvedNutritionBasis;
      record.groupId = entry.groupId;
      record.loggedMealName = entry.loggedMealName;
      record.createdAt = now;
      record.updatedAt = now;
    });
  }

  static async logFoods(entries: readonly LogFoodEntry[]): Promise<NutritionLog[]> {
    if (entries.length === 0) {
      return [];
    }

    const createdLogs = await database.write(async () => {
      const foods = await fetchMapByIds<Food>('foods', 'id', [
        ...new Set(entries.map((entry) => entry.foodId)),
      ]);

      const resolvedEntries = entries.map((entry) => {
        const food = foods.get(entry.foodId);
        if (!food) {
          throw new Error(`Food ${entry.foodId} not found`);
        }

        return { entry, food };
      });

      const now = Date.now();
      const preparedLogs = await Promise.all(
        resolvedEntries.map(({ entry, food }) => this.prepareLogCreation(food, entry, now))
      );

      const densityByFoodId = new Map<string, number>();
      for (const entry of entries) {
        const gramsPerMl = sanitizeVolumeEntry(entry.volume).gramsPerMl;
        if (gramsPerMl !== undefined) {
          densityByFoodId.set(entry.foodId, gramsPerMl);
        }
      }

      const densityUpdates = [...densityByFoodId.entries()].flatMap(([foodId, gramsPerMl]) => {
        const update = planFoodDensityUpdate(foods.get(foodId), gramsPerMl, now);
        return update ? [update] : [];
      });

      await database.batch(...preparedLogs, ...densityUpdates);

      return preparedLogs;
    });

    publishNutritionChanges('NutritionService.logFoods', {
      updated: createdLogs.filter((_, index) => !entries[index].externalId),
    });

    return createdLogs;
  }

  private static async logFoodInternal(
    foodId: string,
    date: Date,
    mealType: MealType,
    amount: number,
    portionId?: string,
    externalId?: string,
    groupId?: string,
    loggedMealName?: string,
    volume?: VolumeEntry,
    repairAttempted = false
  ): Promise<NutritionLog> {
    try {
      const log = await database.write(async () => {
        const food = await database.get<Food>('foods').find(foodId);
        const now = Date.now();
        const created = await this.prepareLogCreation(
          food,
          {
            foodId,
            date,
            mealType,
            amount,
            portionId,
            externalId,
            groupId,
            loggedMealName,
            volume,
          },
          now
        );
        const densityUpdate = planFoodDensityUpdate(
          food,
          sanitizeVolumeEntry(volume).gramsPerMl,
          now
        );
        await database.batch(...(densityUpdate ? [created, densityUpdate] : [created]));

        return created;
      });

      publishNutritionChanges('NutritionService.logFood', {
        updated: externalId ? [] : [log],
      });

      return log;
    } catch (error) {
      if (!repairAttempted) {
        const [nutritionRepair, foodsRepair] = await Promise.all([
          DatabaseRepairService.repairIfNeeded(error, REPAIR_DESCRIPTORS.nutritionLogs),
          DatabaseRepairService.repairIfNeeded(error, REPAIR_DESCRIPTORS.foods),
        ]);
        const anyEffect =
          (nutritionRepair.attempted &&
            (nutritionRepair.reindexed || nutritionRepair.deletedRootIds.length > 0)) ||
          (foodsRepair.attempted &&
            (foodsRepair.reindexed || foodsRepair.deletedRootIds.length > 0));
        if (anyEffect) {
          return this.logFoodInternal(
            foodId,
            date,
            mealType,
            amount,
            portionId,
            externalId,
            groupId,
            loggedMealName,
            volume,
            true
          );
        }
      }

      throw error;
    }
  }

  static async getNutritionLogsForDate(date: Date): Promise<NutritionLog[]> {
    return this.getNutritionLogsForDateInternal(date);
  }

  private static async getNutritionLogsForDateInternal(
    date: Date,
    repairAttempted = false
  ): Promise<NutritionLog[]> {
    const range = dayKeyRangeForLocalDate(date);

    try {
      const raw = await retryOnResetError(() =>
        database
          .get<NutritionLog>('nutrition_logs')
          .query(Q.where('deleted_at', Q.eq(null)), ...dayRangeClauses(range))
          .fetch()
      );

      return range.filterRecords(raw);
    } catch (error) {
      if (!repairAttempted) {
        const repaired = await retryAfterRepair(error, REPAIR_DESCRIPTORS.nutritionLogs, () =>
          this.getNutritionLogsForDateInternal(date, true)
        );

        if (repaired) {
          return repaired;
        }
      }

      throw error;
    }
  }

  static async getNutritionLogsPaginated(limit: number, offset: number): Promise<NutritionLog[]> {
    let query = database
      .get<NutritionLog>('nutrition_logs')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('date', Q.desc),
        Q.sortBy('created_at', Q.desc)
      );

    if (limit > 0) {
      if (offset > 0) {
        query = query.extend(Q.skip(offset), Q.take(limit));
      } else {
        query = query.extend(Q.take(limit));
      }
    }

    return await query.fetch();
  }

  static async getLatestLogOnOrBefore(maxDate: number): Promise<NutritionLog | null> {
    const [latest] = await database
      .get<NutritionLog>('nutrition_logs')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        Q.where('date', Q.lte(maxDate)),
        Q.sortBy('date', Q.desc),
        Q.take(1)
      )
      .fetch();

    return latest ?? null;
  }

  static async getNutritionLogsForDateRange(
    startDate: Date,
    endDate: Date
  ): Promise<NutritionLog[]> {
    const range = dayKeyRange(utcDayKeyFromLocalDate(startDate), utcDayKeyFromLocalDate(endDate));

    const raw = await retryOnResetError(() =>
      database
        .get<NutritionLog>('nutrition_logs')
        .query(Q.where('deleted_at', Q.eq(null)), ...dayRangeClauses(range))
        .fetch()
    );

    return range.filterRecords(raw);
  }

  static async getNutritionLogsForMeal(date: Date, mealType: MealType): Promise<NutritionLog[]> {
    const range = dayKeyRangeForLocalDate(date);

    const raw = await database
      .get<NutritionLog>('nutrition_logs')
      .query(
        Q.where('deleted_at', Q.eq(null)),
        ...dayRangeClauses(range),
        Q.where('type', mealType)
      )
      .fetch();

    return range.filterRecords(raw);
  }

  static async getDailyNutrients(date: Date): Promise<{
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    alcohol: number;
    byMealType: Record<
      MealType,
      {
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
        fiber: number;
        alcohol: number;
      }
    >;
  }> {
    try {
      const logs = await this.getNutritionLogsForDate(date);

      const totals = {
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        fiber: 0,
        alcohol: 0,
        byMealType: {
          breakfast: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
          lunch: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
          dinner: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
          snack: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
          other: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
        },
      };

      for (const log of logs) {
        try {
          const nutrients = await log.getNutrients();
          const mealType = log.type ?? 'breakfast';

          totals.calories += nutrients.calories;
          totals.protein += nutrients.protein;
          totals.carbs += nutrients.carbs;
          totals.fat += nutrients.fat;
          totals.fiber += nutrients.fiber;
          totals.alcohol += nutrients.alcohol;

          totals.byMealType[mealType].calories += nutrients.calories;
          totals.byMealType[mealType].protein += nutrients.protein;
          totals.byMealType[mealType].carbs += nutrients.carbs;
          totals.byMealType[mealType].fat += nutrients.fat;
          totals.byMealType[mealType].fiber += nutrients.fiber;
          totals.byMealType[mealType].alcohol += nutrients.alcohol;
        } catch (error) {
          console.error('Error calculating nutrients for log:', error);
          // eslint-disable-next-line @typescript-eslint/no-floating-promises
          handleError(error, 'NutritionService.getDailyNutrients.logLoop');
          continue;
        }
      }

      return totals;
    } catch (error) {
      console.error('Error getting daily nutrients:', error);
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'NutritionService.getDailyNutrients');
      return {
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        fiber: 0,
        alcohol: 0,
        byMealType: {
          breakfast: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
          lunch: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
          dinner: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
          snack: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
          other: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, alcohol: 0 },
        },
      };
    }
  }

  static async getRangeNutrients(
    startDate: Date,
    endDate: Date
  ): Promise<{
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
    effectiveDayCount?: number;
    dailyAverages: { calories: number; protein: number; carbs: number; fat: number; fiber: number };
  }> {
    const logs = await this.getNutritionLogsForDateRange(startDate, endDate);

    let totalCalories = 0;
    let totalProtein = 0;
    let totalCarbs = 0;
    let totalFat = 0;
    let totalFiber = 0;

    for (const log of logs) {
      const nutrients = await log.getNutrients();
      totalCalories += nutrients.calories;
      totalProtein += nutrients.protein;
      totalCarbs += nutrients.carbs;
      totalFat += nutrients.fat;
      totalFiber += nutrients.fiber;
    }

    let days = differenceInCalendarDays(endDate, startDate) + 1;
    let effectiveDayCount: number | undefined;
    const range = dayKeyRange(utcDayKeyFromLocalDate(startDate), utcDayKeyFromLocalDate(endDate));
    const coverage = await getNutritionDayCoverage(logs, { range });
    if (coverage.fastedDaysEnabled) {
      effectiveDayCount = coverage.effectiveDayCount;
      days = Math.max(1, effectiveDayCount);
    }

    return {
      calories: totalCalories,
      protein: totalProtein,
      carbs: totalCarbs,
      fat: totalFat,
      fiber: totalFiber,
      effectiveDayCount,
      dailyAverages: {
        calories: totalCalories / days,
        protein: totalProtein / days,
        carbs: totalCarbs / days,
        fat: totalFat / days,
        fiber: totalFiber / days,
      },
    };
  }

  static async updateNutritionLog(
    id: string,
    updates: {
      amount?: number;
      mealType?: MealType;
      portionId?: string | null;
      timezone?: string;
      date?: number;
      foodEdits?: EditedFoodOverrides | null;
      volume?: VolumeEntry | null;
    }
  ): Promise<NutritionLog> {
    const { foodEdits } = updates;
    if (foodEdits) {
      await getEncryptionKey();
    }

    const updatedLog = await database.write(async () => {
      const log = await database.get<NutritionLog>('nutrition_logs').find(id);

      if (log.deletedAt) {
        throw new Error('Cannot update deleted nutrition log');
      }

      const edit = foodEdits ? await this.planFoodEdits(log, foodEdits) : null;
      const editedFood = edit && Object.keys(edit.foodPatch).length > 0 ? edit.food : null;
      const entry = updates.volume ? sanitizeVolumeEntry(updates.volume) : null;
      const targetFood =
        editedFood ??
        (entry?.gramsPerMl !== undefined
          ? await database
              .get<Food>('foods')
              .find(log.foodId)
              .catch(() => null)
          : null);
      const densityToSave =
        targetFood &&
        !targetFood.deletedAt &&
        entry?.gramsPerMl !== undefined &&
        targetFood.gramsPerMl !== entry.gramsPerMl
          ? entry.gramsPerMl
          : undefined;
      const shouldUpdateVolumeFields = updates.volume !== undefined || updates.amount !== undefined;
      const foodToUpdate =
        editedFood && edit ? editedFood : densityToSave !== undefined ? targetFood : null;
      const now = Date.now();

      await commitPrepared(database, foodToUpdate ? [log, foodToUpdate] : [log], () => {
        const logUpdate = log.prepareUpdate((record) => {
          if (edit) {
            Object.assign(record, edit.snapshotRaw);
          }

          if (updates.amount !== undefined) {
            record.amount = updates.amount;
          }

          if (updates.mealType !== undefined) {
            record.type = updates.mealType;
          }

          if (updates.portionId !== undefined) {
            record.portionId = updates.portionId ?? undefined;
          }

          if (updates.date !== undefined) {
            record.date = updates.date;
          }

          if (updates.timezone !== undefined) {
            record.timezone = updates.timezone;
          }

          if (shouldUpdateVolumeFields) {
            record.enteredUnit = entry?.enteredUnit;
            record.enteredAmount = entry?.enteredAmount;
          }

          record.updatedAt = now;
        });

        const foodUpdate =
          editedFood && edit
            ? editedFood.prepareUpdate((record) => {
                Object.assign(record, edit.foodPatch);
                if (densityToSave !== undefined) {
                  record.gramsPerMl = densityToSave;
                }

                record.updatedAt = now;
              })
            : planFoodDensityUpdate(targetFood, densityToSave, now);

        return foodUpdate ? [logUpdate, foodUpdate] : [logUpdate];
      });

      return log;
    });

    publishNutritionChanges('NutritionService.updateNutritionLog', { updated: [updatedLog] });

    return updatedLog;
  }

  private static async planFoodEdits(
    log: NutritionLog,
    foodEdits: EditedFoodOverrides
  ): Promise<{
    food: Food | null;
    foodPatch: FoodLogFoodPatch;
    snapshotRaw: NutritionLogSnapshotRawPatch;
  }> {
    const found = await database
      .get<Food>('foods')
      .find(log.foodId)
      .catch(() => null);
    const food = found && !found.deletedAt ? found : null;
    const plan = planFoodLogEdits(foodEdits, food, await log.getDecryptedSnapshot());

    return {
      food,
      foodPatch: plan.food,
      snapshotRaw: await encryptNutritionLogSnapshotPatch(plan.snapshot),
    };
  }

  static async deleteNutritionLog(id: string): Promise<void> {
    return this.deleteNutritionLogInternal(id);
  }

  private static async deleteNutritionLogInternal(
    id: string,
    repairAttempted = false
  ): Promise<void> {
    try {
      const log = await database.get<NutritionLog>('nutrition_logs').find(id);
      // markAsDeleted is a @writer method, so it already manages its own write transaction
      await log.markAsDeleted();
      publishNutritionChanges('NutritionService.deleteNutritionLog', { deleted: [log] });
    } catch (error) {
      if (!repairAttempted) {
        const repair = await DatabaseRepairService.repairIfNeeded(
          error,
          REPAIR_DESCRIPTORS.nutritionLogs
        );

        if (repair.attempted && (repair.reindexed || repair.deletedRootIds.length > 0)) {
          return this.deleteNutritionLogInternal(id, true);
        }
      }

      throw error;
    }
  }

  static async scaleNutritionLogsProportionalToTotalGrams(
    entries: { log: NutritionLog; gramWeight: number }[],
    newTotalGrams: number
  ): Promise<void> {
    return scaleMealNutritionLogsToTotalGrams(entries, newTotalGrams);
  }

  static async mergeDuplicateNutritionLogs(
    toUpdate: { log: NutritionLog; newAmount: number }[],
    toDelete: NutritionLog[]
  ): Promise<void> {
    const now = Date.now();
    await database.write(async () => {
      await database.batch(
        ...toUpdate.map(({ log, newAmount }) =>
          log.prepareUpdate((record) => {
            record.amount = newAmount;
            record.portionId = undefined;
            record.updatedAt = now;
          })
        ),
        ...toDelete.map((log) =>
          log.prepareUpdate((record) => {
            record.deletedAt = now;
            record.updatedAt = now;
          })
        )
      );
    });

    publishNutritionChanges('NutritionService.mergeDuplicateNutritionLogs', {
      updated: toUpdate.map(({ log }) => log),
      deleted: toDelete,
    });
  }

  static async deleteNutritionLogsBatch(logs: NutritionLog[]): Promise<void> {
    const now = Date.now();
    await database.write(async () => {
      await database.batch(
        ...logs.map((log) =>
          log.prepareUpdate((record) => {
            record.deletedAt = now;
            record.updatedAt = now;
          })
        )
      );
    });

    publishNutritionChanges('NutritionService.deleteNutritionLogsBatch', { deleted: logs });
  }

  static async restoreNutritionLogsBatch(logs: NutritionLog[]): Promise<void> {
    const now = Date.now();
    await database.write(async () => {
      await database.batch(
        ...logs.map((log) =>
          log.prepareUpdate((record) => {
            record.deletedAt = undefined;
            record.updatedAt = now;
          })
        )
      );
    });

    publishNutritionChanges('NutritionService.restoreNutritionLogsBatch', { updated: logs });
  }

  static async transferNutritionLogs(
    logs: NutritionLog[],
    mode: 'copy' | 'move',
    targetDate: Date,
    target: MealTypeTarget
  ): Promise<number> {
    if (logs.length === 0) {
      return 0;
    }

    const placementOf = (log: NutritionLog) => ({
      consumed: reanchoredOnDay(log, targetDate),
      type: target === KEEP_MEAL_TYPES ? log.type : target,
    });

    const copies: NutritionLog[] = [];
    await database.write(async () => {
      const now = Date.now();
      await database.batch(
        ...logs.map((log) => {
          const { consumed, type } = placementOf(log);

          if (mode === 'move') {
            return log.prepareUpdate((record) => {
              record.date = consumed.timestamp;
              record.timezone = consumed.timezone;
              record.type = type;
              record.updatedAt = now;
            });
          }

          const copy = database.get<NutritionLog>('nutrition_logs').prepareCreate((record) => {
            record.foodId = log.foodId;
            record.date = consumed.timestamp;
            record.timezone = consumed.timezone;
            record.type = type;
            record.amount = log.amount;
            record.portionId = log.portionId;
            record.loggedFoodNameRaw = log.loggedFoodNameRaw;
            record.loggedCaloriesRaw = log.loggedCaloriesRaw;
            record.loggedProteinRaw = log.loggedProteinRaw;
            record.loggedCarbsRaw = log.loggedCarbsRaw;
            record.loggedFatRaw = log.loggedFatRaw;
            record.loggedFiberRaw = log.loggedFiberRaw;
            record.loggedMicrosRaw = log.loggedMicrosRaw;
            record.loggedNutriscore = log.loggedNutriscore;
            record.loggedEcoscore = log.loggedEcoscore;
            record.loggedNovaGroup = log.loggedNovaGroup;
            record.snapshotBasis = log.snapshotBasis;
            record.groupId = log.groupId;
            record.loggedMealName = log.loggedMealName;
            record.createdAt = now;
            record.updatedAt = now;
          });
          copies.push(copy);

          return copy;
        })
      );
    });

    publishNutritionChanges('NutritionService.transferNutritionLogs', {
      updated: mode === 'move' ? logs : copies,
    });

    return logs.length;
  }

  static async getRecentLoggedDays(
    limit: number = 14,
    lookbackDays: number = 60,
    options?: { excludeDayKey?: number; mealType?: MealType }
  ): Promise<{ dayKey: number; itemCount: number; calories: number }[]> {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - lookbackDays * MS_PER_SOLAR_DAY);
    const logs = await this.getNutritionLogsForDateRange(startDate, endDate);

    const byDayKey = new Map<number, NutritionLog[]>();
    for (const log of logs) {
      if (options?.mealType !== undefined && log.type !== options.mealType) {
        continue;
      }

      const dayKey = utcNormalizedDayKey(log.date, log.timezone);
      if (options?.excludeDayKey !== undefined && dayKey === options.excludeDayKey) {
        continue;
      }

      const existing = byDayKey.get(dayKey);
      if (existing) {
        existing.push(log);
      } else {
        byDayKey.set(dayKey, [log]);
      }
    }

    const recentDayKeys = [...byDayKey.keys()].sort((a, b) => b - a).slice(0, limit);

    return await Promise.all(
      recentDayKeys.map(async (dayKey) => {
        const dayLogs = byDayKey.get(dayKey) ?? [];
        const nutrients = await Promise.all(dayLogs.map((log) => log.getNutrients()));

        return {
          dayKey,
          itemCount: dayLogs.length,
          calories: nutrients.reduce((sum, n) => sum + n.calories, 0),
        };
      })
    );
  }

  static async groupNutritionLogs(
    logs: NutritionLog[],
    group: { groupId: string; mealName?: string; mealType?: MealType }
  ): Promise<void> {
    if (logs.length === 0) {
      return;
    }

    await database.write(async () => {
      const now = Date.now();
      await database.batch(
        ...logs.map((log) =>
          log.prepareUpdate((record) => {
            record.groupId = group.groupId;
            if (group.mealName !== undefined) {
              record.loggedMealName = group.mealName;
            }

            if (group.mealType) {
              record.type = group.mealType;
            }

            record.updatedAt = now;
          })
        )
      );
    });

    publishNutritionChanges('NutritionService.groupNutritionLogs', {
      updated: group.mealType ? logs : [],
    });
  }

  static async ungroupNutritionLogs(logs: NutritionLog[]): Promise<void> {
    if (logs.length === 0) {
      return;
    }

    await database.write(async () => {
      const now = Date.now();
      await database.batch(
        ...logs.map((log) =>
          log.prepareUpdate((record) => {
            record.groupId = undefined;
            record.updatedAt = now;
          })
        )
      );
    });

    triggerWidgetUpdate();
  }

  static async splitNutritionLogsToDate(
    logs: NutritionLog[],
    targetDate: Date,
    targetMealType: MealType,
    splitPercentage: number
  ): Promise<void> {
    const splitRatio = splitPercentage / 100;
    const remainRatio = 1 - splitRatio;

    const splitOff: NutritionLog[] = [];
    await database.write(async () => {
      const now = Date.now();
      await database.batch(
        ...logs.map((log) => {
          const created = database.get<NutritionLog>('nutrition_logs').prepareCreate((record) => {
            const consumed = reanchoredOnDay(log, targetDate);
            record.foodId = log.foodId;
            record.date = consumed.timestamp;
            record.timezone = consumed.timezone;
            record.type = targetMealType;
            record.amount = log.amount * splitRatio;
            record.portionId = log.portionId;
            record.loggedFoodNameRaw = log.loggedFoodNameRaw;
            record.loggedCaloriesRaw = log.loggedCaloriesRaw;
            record.loggedProteinRaw = log.loggedProteinRaw;
            record.loggedCarbsRaw = log.loggedCarbsRaw;
            record.loggedFatRaw = log.loggedFatRaw;
            record.loggedFiberRaw = log.loggedFiberRaw;
            record.loggedMicrosRaw = log.loggedMicrosRaw;
            record.loggedNutriscore = log.loggedNutriscore;
            record.loggedEcoscore = log.loggedEcoscore;
            record.loggedNovaGroup = log.loggedNovaGroup;
            record.snapshotBasis = log.snapshotBasis;
            record.groupId = log.groupId;
            record.loggedMealName = log.loggedMealName;
            record.createdAt = now;
            record.updatedAt = now;
          });
          splitOff.push(created);

          return created;
        }),
        ...logs.map((log) =>
          log.prepareUpdate((record) => {
            record.amount = log.amount * remainRatio;
            record.updatedAt = now;
          })
        )
      );
    });

    publishNutritionChanges('NutritionService.splitNutritionLogsToDate', {
      updated: [...logs, ...splitOff],
    });
  }

  static async getRecentFoods(
    limit: number = 10,
    date?: Date,
    mealType?: MealType
  ): Promise<{ food: Food; lastGramWeight: number }[]> {
    const range = date ? dayKeyRangeForLocalDate(date) : null;
    let query = database
      .get<NutritionLog>('nutrition_logs')
      .query(Q.where('deleted_at', Q.eq(null)));

    if (range) {
      query = query.extend(...dayRangeClauses(range));
    }

    if (mealType) {
      query = query.extend(Q.where('type', mealType));
    }

    const sortedQuery = query.extend(Q.sortBy('created_at', Q.desc));
    let recentLogs = await (range ? sortedQuery : sortedQuery.extend(Q.take(limit * 5))).fetch();

    if (range) {
      recentLogs = range.filterRecords(recentLogs);
    }

    const mostRecentLogByFoodId = new Map<string, NutritionLog>();
    for (const log of recentLogs) {
      if (log.foodId && !mostRecentLogByFoodId.has(log.foodId)) {
        mostRecentLogByFoodId.set(log.foodId, log);
      }
    }

    const foodIds = [...mostRecentLogByFoodId.keys()].slice(0, limit);

    const foodMap = await FoodService.getLiveFoodsByIds(foodIds);

    const settled = await Promise.all(
      foodIds.map(async (foodId) => {
        const food = foodMap.get(foodId);
        if (!food) {
          return null;
        }

        const log = mostRecentLogByFoodId.get(foodId)!;
        const lastGramWeight = await log.getGramWeight();
        return { food, lastGramWeight };
      })
    );

    return settled.filter((item): item is { food: Food; lastGramWeight: number } => item !== null);
  }

  static async getRecentNutritionLogs(
    limit: number = 10,
    date?: Date
  ): Promise<
    {
      log: NutritionLog;
      food: Food | null;
      nutrients: {
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
        fiber: number;
        alcohol: number;
      };
      gramWeight: number;
      displayName: string;
    }[]
  > {
    const range = date ? dayKeyRangeForLocalDate(date) : null;
    let query = database
      .get<NutritionLog>('nutrition_logs')
      .query(Q.where('deleted_at', Q.eq(null)));

    if (range) {
      query = query.extend(...dayRangeClauses(range));
    }

    const sortedQuery = query.extend(Q.sortBy('created_at', Q.desc));
    let recentLogs = await (range ? sortedQuery : sortedQuery.extend(Q.take(limit))).fetch();

    if (range) {
      recentLogs = range.filterRecords(recentLogs).slice(0, limit);
    }

    const resolved = await Promise.all(
      recentLogs.map(async (log) => {
        let food: Food | null = null;
        try {
          food = await log.food;
        } catch {}

        const [nutrients, gramWeight, displayName] = await Promise.all([
          log.getNutrients(),
          log.getGramWeight(),
          log.getDisplayName(),
        ]);

        return { log, food, nutrients, gramWeight, displayName };
      })
    );

    return resolved;
  }

  static async getFavoriteFoods(limit: number = 10, offset: number = 0): Promise<Food[]> {
    if (!database) {
      return [];
    }

    let query = database
      .get<Food>('foods')
      .query(Q.where('deleted_at', Q.eq(null)), Q.where('is_favorite', true));

    if (limit > 0) {
      if (offset > 0) {
        query = query.extend(Q.skip(offset), Q.take(limit));
      } else {
        query = query.extend(Q.take(limit));
      }
    }

    return await query.fetch();
  }

  static async getFavoriteFoodsCount(): Promise<number> {
    if (!database) {
      return 0;
    }

    const favoriteFoods = await database
      .get<Food>('foods')
      .query(Q.where('deleted_at', Q.eq(null)), Q.where('is_favorite', true))
      .fetch();

    return favoriteFoods.length;
  }

  static async getMostEatenFoods(limit: number = 10): Promise<{ food: Food; count: number }[]> {
    // TODO: This is a simplified version - consider adding a counter table for accurate counts
    const logs = await database
      .get<NutritionLog>('nutrition_logs')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();

    const foodCounts = new Map<string, number>();

    for (const log of logs) {
      const count = foodCounts.get(log.foodId ?? '') || 0;
      foodCounts.set(log.foodId ?? '', count + 1);
    }

    const sortedFoods = Array.from(foodCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit);

    const foodsMap = await FoodService.getLiveFoodsByIds(sortedFoods.map(([foodId]) => foodId));

    const results: { food: Food; count: number }[] = [];
    for (const [foodId, count] of sortedFoods) {
      const food = foodsMap.get(foodId);
      if (food) {
        results.push({ food, count });
      }
    }

    return results;
  }

  static async getMostEatenFoodsByMealType(
    mealType: MealType,
    limit: number = 10
  ): Promise<{ food: Food; count: number }[]> {
    const logs = await database
      .get<NutritionLog>('nutrition_logs')
      .query(Q.where('deleted_at', Q.eq(null)), Q.where('type', mealType))
      .fetch();

    const foodCounts = new Map<string, number>();

    for (const log of logs) {
      const count = foodCounts.get(log.foodId ?? '') || 0;
      foodCounts.set(log.foodId ?? '', count + 1);
    }

    const sortedFoods = Array.from(foodCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit);

    const foodsMap = await FoodService.getLiveFoodsByIds(sortedFoods.map(([foodId]) => foodId));

    const results: { food: Food; count: number }[] = [];
    for (const [foodId, count] of sortedFoods) {
      const food = foodsMap.get(foodId);
      if (food) {
        results.push({ food, count });
      }
    }

    return results;
  }

  static async getNutritionStreak(): Promise<number> {
    const logs = await database
      .get<NutritionLog>('nutrition_logs')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('date', Q.desc))
      .fetch();

    const dayKeys = await loggedOrFastedDayKeys(logs);

    if (dayKeys.size === 0) {
      return 0;
    }

    const uniqueDayStarts = [...dayKeys].sort((a, b) => b - a);

    let streak = 0;
    const todayKey = utcDayKeyFromLocalDate(new Date());

    for (const dayKey of uniqueDayStarts) {
      const diff = Math.round((todayKey - dayKey) / MS_PER_SOLAR_DAY);
      if (diff === streak) {
        streak++;
      } else {
        break;
      }
    }

    return streak;
  }

  static async getMacroLoggingStreak(date: Date = new Date()): Promise<number> {
    const logs = await database
      .get<NutritionLog>('nutrition_logs')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();

    const loggedDayKeys = await loggedOrFastedDayKeys(logs);

    if (loggedDayKeys.size === 0) {
      return 0;
    }

    const todayKey = utcDayKeyFromLocalDate(date);
    let streak = 0;
    let cursor = todayKey - MS_PER_SOLAR_DAY;
    while (loggedDayKeys.has(cursor)) {
      streak++;
      cursor -= MS_PER_SOLAR_DAY;
    }

    return streak;
  }

  static async duplicateNutritionLog(id: string): Promise<NutritionLog> {
    const copy = await database.write(async () => {
      const originalLog = await database.get<NutritionLog>('nutrition_logs').find(id);

      if (originalLog.deletedAt) {
        throw new Error('Cannot duplicate deleted nutrition log');
      }

      const now = Date.now();

      return await database.get<NutritionLog>('nutrition_logs').create((log) => {
        log.foodId = originalLog.foodId;
        log.amount = originalLog.amount;
        log.portionId = originalLog.portionId;
        log.type = originalLog.type;
        log.date = originalLog.date;
        log.timezone = originalLog.timezone;
        log.loggedFoodNameRaw = originalLog.loggedFoodNameRaw;
        log.loggedCaloriesRaw = originalLog.loggedCaloriesRaw ?? '';
        log.loggedProteinRaw = originalLog.loggedProteinRaw ?? '';
        log.loggedCarbsRaw = originalLog.loggedCarbsRaw ?? '';
        log.loggedFatRaw = originalLog.loggedFatRaw ?? '';
        log.loggedFiberRaw = originalLog.loggedFiberRaw ?? '';
        log.loggedMicrosRaw = originalLog.loggedMicrosRaw;
        log.loggedNutriscore = originalLog.loggedNutriscore;
        log.loggedEcoscore = originalLog.loggedEcoscore;
        log.loggedNovaGroup = originalLog.loggedNovaGroup;
        log.snapshotBasis = originalLog.snapshotBasis;
        log.createdAt = now;
        log.updatedAt = now;
      });
    });

    publishNutritionChanges('NutritionService.duplicateNutritionLog', { updated: [copy] });
    return copy;
  }

  static async logCustomMeal(
    mealData: {
      name: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber?: number;
      foodId?: string;
      imageUrl?: string;
    },
    date: Date,
    mealType: MealType,
    amount: number = 100,
    options?: { groupId?: string; loggedMealName?: string; consumedTime?: Date }
  ): Promise<NutritionLog> {
    const consumed = consumedDateTimeOnDay(date, options?.consumedTime);

    if (mealData.foodId) {
      return await NutritionService.logFood(
        mealData.foodId,
        consumed.date,
        mealType,
        amount,
        undefined,
        undefined,
        options?.groupId,
        options?.loggedMealName
      );
    }

    const log = await database.write(async () => {
      const now = Date.now();

      const normalizedCalories = Math.max(0, (mealData.calories / amount) * 100);
      const normalizedProtein = Math.max(0, (mealData.protein / amount) * 100);
      const normalizedFat = Math.max(0, (mealData.fat / amount) * 100);
      const normalizedFiber = Math.max(0, ((mealData.fiber ?? 0) / amount) * 100);
      const normalizedCarbs = totalCarbsForFoodSource('ai', {
        carbs: (mealData.carbs / amount) * 100,
        fiber: normalizedFiber,
      });

      const tempFood = await database.get<Food>('foods').create((food) => {
        food.isAiGenerated = true;
        food.name = mealData.name;
        food.brand = undefined;
        food.barcode = undefined;
        food.calories = normalizedCalories;
        food.protein = normalizedProtein;
        food.carbs = normalizedCarbs;
        food.fat = normalizedFat;
        food.fiber = normalizedFiber;
        food.micros = {
          sugar: 0,
          sodium: 0,
        };
        food.isFavorite = false;
        food.imageUrl = mealData.imageUrl;
        food.createdAt = now;
        food.updatedAt = now;
      });

      const encrypted = await encryptNutritionLogSnapshot({
        loggedFoodName: mealData.name,
        loggedCalories: normalizedCalories,
        loggedProtein: normalizedProtein,
        loggedCarbs: normalizedCarbs,
        loggedFat: normalizedFat,
        loggedFiber: normalizedFiber,
        loggedMicros: {},
      });

      return await database.get<NutritionLog>('nutrition_logs').create((record) => {
        record.foodId = tempFood.id;
        record.date = consumed.timestamp;
        record.timezone = consumed.timezone;
        record.type = mealType;
        record.amount = amount;
        record.loggedFoodNameRaw = encrypted.loggedFoodName;
        record.loggedCaloriesRaw = encrypted.loggedCalories;
        record.loggedProteinRaw = encrypted.loggedProtein;
        record.loggedCarbsRaw = encrypted.loggedCarbs;
        record.loggedFatRaw = encrypted.loggedFat;
        record.loggedFiberRaw = encrypted.loggedFiber;
        record.loggedMicrosRaw = encrypted.loggedMicrosJson;
        record.snapshotBasis = 'per_100g';
        record.groupId = options?.groupId;
        record.loggedMealName = options?.loggedMealName;
        record.createdAt = now;
        record.updatedAt = now;
      });
    });

    publishNutritionChanges('NutritionService.logCustomMeal', { updated: [log] });

    return log;
  }

  static async getMostRecentlyLoggedFoodId(
    foodIds: readonly string[]
  ): Promise<string | undefined> {
    const logs = await fetchByIds<NutritionLog>(
      'nutrition_logs',
      'food_id',
      foodIds,
      Q.where('deleted_at', Q.eq(null)),
      Q.sortBy('date', Q.desc),
      Q.take(1)
    );

    return [...logs].sort((a, b) => b.date - a.date)[0]?.foodId;
  }

  static async normalizeAiMealIngredients<
    T extends {
      kcal: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber?: number;
      grams: number;
      foodId?: string;
    },
  >(ingredients: T[]): Promise<T[]> {
    const foodMap = await FoodService.getLiveFoodsByIds(
      ingredients.map((ingredient) => ingredient.foodId).filter((id): id is string => Boolean(id))
    );

    return ingredients.map((ingredient) => {
      if (!ingredient.foodId) {
        return ingredient;
      }

      const food = foodMap.get(ingredient.foodId);

      if (!food) {
        const { foodId: _, ...rest } = ingredient;
        return rest as T;
      }

      const scale = ingredient.grams / 100;
      return {
        ...ingredient,
        kcal: roundToDecimalPlaces((food.calories ?? 0) * scale),
        protein: roundToDecimalPlaces((food.protein ?? 0) * scale),
        carbs: roundToDecimalPlaces((food.carbs ?? 0) * scale),
        fat: roundToDecimalPlaces((food.fat ?? 0) * scale),
        fiber: roundToDecimalPlaces((food.fiber ?? 0) * scale),
      };
    });
  }

  static async logCustomMealsBatch(
    ingredients: {
      name: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber?: number;
      grams: number;
      foodId?: string;
    }[],
    date: Date,
    mealType: MealType,
    options?: {
      groupId?: string;
      loggedMealName?: string;
      imageUrl?: string;
      consumedTime?: Date;
    }
  ): Promise<NutritionLog[]> {
    const consumed = consumedDateTimeOnDay(date, options?.consumedTime);
    const now = Date.now();

    const logs = await database.write(async () => {
      const createdLogs: NutritionLog[] = [];

      const foodsMap = await FoodService.getLiveFoodsByIds(
        ingredients.map((ingredient) => ingredient.foodId).filter((id): id is string => Boolean(id))
      );

      for (const ingredient of ingredients) {
        const food = ingredient.foodId ? foodsMap.get(ingredient.foodId) : undefined;
        if (food) {
          const encrypted = await encryptNutritionLogSnapshot({
            loggedFoodName: food.name ?? ingredient.name,
            loggedCalories: food.calories ?? 0,
            loggedProtein: food.protein ?? 0,
            loggedCarbs: food.carbs ?? 0,
            loggedFat: food.fat ?? 0,
            loggedFiber: food.fiber ?? 0,
            loggedMicros: food.micros,
          });

          const log = await database.get<NutritionLog>('nutrition_logs').create((record) => {
            record.foodId = food.id;
            record.date = consumed.timestamp;
            record.timezone = consumed.timezone;
            record.type = mealType;
            record.amount = ingredient.grams;
            record.loggedFoodNameRaw = encrypted.loggedFoodName;
            record.loggedCaloriesRaw = encrypted.loggedCalories;
            record.loggedProteinRaw = encrypted.loggedProtein;
            record.loggedCarbsRaw = encrypted.loggedCarbs;
            record.loggedFatRaw = encrypted.loggedFat;
            record.loggedFiberRaw = encrypted.loggedFiber;
            record.loggedMicrosRaw = encrypted.loggedMicrosJson;
            record.snapshotBasis = food.resolvedNutritionBasis;
            record.groupId = options?.groupId;
            record.loggedMealName = options?.loggedMealName;
            record.createdAt = now;
            record.updatedAt = now;
          });
          createdLogs.push(log);
          continue;
        }

        const macros = aiIngredientMacrosPer100g(ingredient);

        const tempFood = await database.get<Food>('foods').create((food) => {
          food.isAiGenerated = true;
          food.name = ingredient.name;
          food.brand = undefined;
          food.barcode = undefined;
          food.calories = Math.max(0, macros.calories);
          food.protein = Math.max(0, macros.protein);
          food.carbs = macros.carbs;
          food.fat = Math.max(0, macros.fat);
          food.fiber = Math.max(0, macros.fiber);
          food.micros = {
            sugar: 0,
            sodium: 0,
          };
          food.imageUrl = options?.imageUrl;
          food.isFavorite = false;
          food.createdAt = now;
          food.updatedAt = now;
        });

        const encrypted = await encryptNutritionLogSnapshot({
          loggedFoodName: ingredient.name,
          loggedCalories: Math.max(0, macros.calories),
          loggedProtein: Math.max(0, macros.protein),
          loggedCarbs: macros.carbs,
          loggedFat: Math.max(0, macros.fat),
          loggedFiber: Math.max(0, macros.fiber),
          loggedMicros: {},
        });

        const log = await database.get<NutritionLog>('nutrition_logs').create((record) => {
          record.foodId = tempFood.id;
          record.date = consumed.timestamp;
          record.timezone = consumed.timezone;
          record.type = mealType;
          record.amount = ingredient.grams;
          record.loggedFoodNameRaw = encrypted.loggedFoodName;
          record.loggedCaloriesRaw = encrypted.loggedCalories;
          record.loggedProteinRaw = encrypted.loggedProtein;
          record.loggedCarbsRaw = encrypted.loggedCarbs;
          record.loggedFatRaw = encrypted.loggedFat;
          record.loggedFiberRaw = encrypted.loggedFiber;
          record.loggedMicrosRaw = encrypted.loggedMicrosJson;
          record.snapshotBasis = 'per_100g';
          record.groupId = options?.groupId;
          record.loggedMealName = options?.loggedMealName;
          record.createdAt = now;
          record.updatedAt = now;
        });

        createdLogs.push(log);
      }

      return createdLogs;
    });

    if (options?.imageUrl && logs.length > 0) {
      const foodItems = logs.map((log) => ({ foodId: log.foodId, amount: log.amount }));
      await MealService.createMealFromFoods(
        options.loggedMealName ?? i18n.t('food.generic'),
        foodItems,
        undefined,
        true,
        undefined,
        { imageUrl: options.imageUrl }
      ).catch((err) => {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        handleError(err, 'NutritionService.logCustomMealsBatch.createMeal');
      });
    }

    publishNutritionChanges('NutritionService.logCustomMealsBatch', { updated: logs });

    return logs;
  }

  static async fixNegativeFiber(): Promise<void> {
    const logs = await database
      .get<NutritionLog>('nutrition_logs')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();

    const negativeFiberLogs = (
      await Promise.all(
        logs.map(async (log) => {
          const fiber = await decryptNumber(log.loggedFiberRaw);
          return fiber < 0 ? log : null;
        })
      )
    ).filter((log): log is NutritionLog => log !== null);

    if (negativeFiberLogs.length === 0) {
      return;
    }

    const zeroFiber = await encryptNumber(0);
    const now = Date.now();
    await database.write(async () => {
      await database.batch(
        ...negativeFiberLogs.map((log) =>
          log.prepareUpdate((r) => {
            r.loggedFiberRaw = zeroFiber;
            r.updatedAt = now;
          })
        )
      );
    });
  }
}
