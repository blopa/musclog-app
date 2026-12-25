import type { Model } from '@nozbe/watermelondb';

import { REPAIR_DESCRIPTORS } from '@/constants/database';
import { database } from '@/database/database-instance';
import { encryptNutritionLogSnapshot } from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import type { MealType } from '@/database/models/NutritionLog';
import { fetchMapByIds } from '@/database/queryByIds';
import { withRepair } from '@/database/services/DatabaseRepairService';
import { planFoodDensityUpdate } from '@/database/services/foodDensityUpdate';
import { FoodService } from '@/database/services/FoodService';
import { resolveMeals } from '@/database/services/mealResolution';
import { MealService } from '@/database/services/MealService';
import i18n from '@/lang/lang';
import { consumedDateTimeFromDate, consumedDateTimeOnDay } from '@/utils/calendarDate';
import { aiIngredientMacrosPer100g } from '@/utils/carbsConvention';
import { sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { collapseDensities } from '@/utils/foodDensity';
import type { VolumeEntry } from '@/utils/foodVolume';
import { handleError } from '@/utils/handleError';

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

export type TrackedLogFood = {
  microsPer100g?: Food['micros'];
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  grams: number;
  foodId?: string;
  volume?: VolumeEntry;
};

export type TrackedLogGroup =
  | { kind: 'meal'; mealId: string; grams: number }
  | {
      kind: 'foods';
      foods: readonly TrackedLogFood[];
      groupId?: string;
      loggedMealName?: string;
      imageUrl?: string;
    };

export type TrackedLogEntry = {
  groups: readonly TrackedLogGroup[];
  mealType: MealType;
  consumedTime?: Date;
};

type ConsumedInstant = ReturnType<typeof consumedDateTimeFromDate>;

type PhotographedMealGroup = {
  name?: string;
  imageUrl: string;
  foods: readonly TrackedLogFood[];
  logs: NutritionLog[];
};

export async function prepareLogCreation(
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
    record.enteredUnit = volume?.enteredUnit;
    record.enteredAmount = volume?.enteredAmount;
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

export function collectDensityUpdates(
  entries: readonly { foodId: string; gramsPerMl?: number }[],
  foodsById: ReadonlyMap<string, Food>,
  now: number
): Model[] {
  return collapseDensities(entries).flatMap(({ foodId, gramsPerMl }) => {
    const update = planFoodDensityUpdate(foodsById.get(foodId), gramsPerMl, now);
    return update ? [update] : [];
  });
}

async function prepareEstimatedLog(
  ingredient: TrackedLogFood,
  entry: {
    consumed: ConsumedInstant;
    mealType: MealType;
    groupId?: string;
    loggedMealName?: string;
    imageUrl?: string;
  },
  now: number
): Promise<[Food, NutritionLog]> {
  const macros = aiIngredientMacrosPer100g(ingredient);
  const per100g = {
    calories: Math.max(0, macros.calories),
    protein: Math.max(0, macros.protein),
    carbs: macros.carbs,
    fat: Math.max(0, macros.fat),
    fiber: Math.max(0, macros.fiber),
  };
  const volume = sanitizeVolumeEntry(ingredient.volume);
  const encrypted = await encryptNutritionLogSnapshot({
    loggedFoodName: ingredient.name,
    loggedCalories: per100g.calories,
    loggedProtein: per100g.protein,
    loggedCarbs: per100g.carbs,
    loggedFat: per100g.fat,
    loggedFiber: per100g.fiber,
    loggedMicros: ingredient.microsPer100g ?? {},
  });

  const food = database.get<Food>('foods').prepareCreate((record) => {
    record.isAiGenerated = true;
    record.name = ingredient.name;
    record.brand = undefined;
    record.barcode = undefined;
    record.calories = per100g.calories;
    record.protein = per100g.protein;
    record.carbs = per100g.carbs;
    record.fat = per100g.fat;
    record.fiber = per100g.fiber;
    record.micros = ingredient.microsPer100g ?? { sugar: 0, sodium: 0 };
    record.imageUrl = entry.imageUrl;
    record.gramsPerMl = volume?.gramsPerMl;
    record.isFavorite = false;
    record.createdAt = now;
    record.updatedAt = now;
  });

  const log = database.get<NutritionLog>('nutrition_logs').prepareCreate((record) => {
    record.foodId = food.id;
    record.date = entry.consumed.timestamp;
    record.timezone = entry.consumed.timezone;
    record.type = entry.mealType;
    record.amount = ingredient.grams;
    record.enteredUnit = volume?.enteredUnit;
    record.enteredAmount = volume?.enteredAmount;
    record.loggedFoodNameRaw = encrypted.loggedFoodName;
    record.loggedCaloriesRaw = encrypted.loggedCalories;
    record.loggedProteinRaw = encrypted.loggedProtein;
    record.loggedCarbsRaw = encrypted.loggedCarbs;
    record.loggedFatRaw = encrypted.loggedFat;
    record.loggedFiberRaw = encrypted.loggedFiber;
    record.loggedMicrosRaw = encrypted.loggedMicrosJson;
    record.snapshotBasis = 'per_100g';
    record.groupId = entry.groupId;
    record.loggedMealName = entry.loggedMealName;
    record.createdAt = now;
    record.updatedAt = now;
  });

  return [food, log];
}

async function savePhotographedMeals(
  photographed: readonly PhotographedMealGroup[]
): Promise<void> {
  if (photographed.length === 0) {
    return;
  }

  await Promise.allSettled(
    photographed.map(async (meal) => {
      try {
        await MealService.createMealFromFoods(
          meal.name ?? i18n.t('food.generic'),
          meal.logs.map((log, index) => ({
            foodId: log.foodId,
            amount: log.amount,
            volume: meal.foods[index]?.volume,
          })),
          undefined,
          true,
          undefined,
          { imageUrl: meal.imageUrl }
        );
      } catch (err) {
        handleError(err, 'NutritionService.logTrackedGroups.createMeal');
      }
    })
  );
}

export class TrackedGroupLogService {
  static async logTrackedGroups(
    groups: readonly TrackedLogGroup[],
    date: Date,
    mealType: MealType,
    options?: { consumedTime?: Date }
  ): Promise<NutritionLog[]> {
    return TrackedGroupLogService.logTrackedEntries(date, [
      { groups, mealType, consumedTime: options?.consumedTime },
    ]);
  }

  static async logTrackedEntries(
    date: Date,
    entries: readonly TrackedLogEntry[]
  ): Promise<NutritionLog[]> {
    if (entries.length === 0) {
      return [];
    }

    const groups = entries.flatMap((entry) => entry.groups);

    return withRepair([REPAIR_DESCRIPTORS.nutritionLogs, REPAIR_DESCRIPTORS.foods], async () => {
      const written = await database.write(async () => {
        const now = Date.now();
        const meals = await resolveMeals(
          groups.flatMap((group) => (group.kind === 'meal' ? [group.mealId] : []))
        );
        const lineFoods = await fetchMapByIds<Food>(
          'foods',
          'id',
          [...meals.values()].flatMap((meal) => meal.lines.map((line) => line.foodId))
        );
        const ownFoods = await FoodService.getLiveFoodsByIds(
          groups.flatMap((group) =>
            group.kind === 'foods'
              ? group.foods.flatMap((food) => (food.foodId ? [food.foodId] : []))
              : []
          )
        );

        const records: (Food | NutritionLog)[] = [];
        const createdLogs: NutritionLog[] = [];
        const densityEntries: { foodId: string; gramsPerMl?: number }[] = [];
        const photographed: PhotographedMealGroup[] = [];
        const add = (log: NutritionLog) => {
          createdLogs.push(log);
          records.push(log);
        };

        for (const { groups: entryGroups, mealType, consumedTime } of entries) {
          const consumed = consumedDateTimeOnDay(date, consumedTime);
          const logDate = consumed.date;

          for (const group of entryGroups) {
            if (group.kind === 'meal') {
              const resolved = meals.get(group.mealId);
              if (!resolved || resolved.meal.deletedAt || !(resolved.referenceGrams > 0)) {
                throw new Error(`Meal ${group.mealId} cannot be logged`);
              }

              const scale = group.grams / resolved.referenceGrams;
              for (const line of resolved.lines) {
                const food = lineFoods.get(line.foodId);
                if (!food) {
                  throw new Error(`Food ${line.foodId} not found`);
                }

                add(
                  await prepareLogCreation(
                    food,
                    {
                      foodId: line.foodId,
                      date: logDate,
                      mealType,
                      amount: line.amount * scale,
                      portionId: line.portionId,
                      groupId: group.mealId,
                      loggedMealName: resolved.meal.name ?? undefined,
                    },
                    now
                  )
                );
              }

              continue;
            }

            const first = createdLogs.length;
            for (const ingredient of group.foods) {
              const food = ingredient.foodId ? ownFoods.get(ingredient.foodId) : undefined;
              if (food) {
                const volume = sanitizeVolumeEntry(ingredient.volume);
                if (volume?.gramsPerMl !== undefined) {
                  densityEntries.push({ foodId: food.id, gramsPerMl: volume?.gramsPerMl });
                }

                add(
                  await prepareLogCreation(
                    food,
                    {
                      foodId: food.id,
                      date: logDate,
                      mealType,
                      amount: ingredient.grams,
                      groupId: group.groupId,
                      loggedMealName: group.loggedMealName,
                      volume: ingredient.volume,
                    },
                    now
                  )
                );
                continue;
              }

              const [newFood, log] = await prepareEstimatedLog(
                ingredient,
                {
                  consumed,
                  mealType,
                  groupId: group.groupId,
                  loggedMealName: group.loggedMealName,
                  imageUrl: group.imageUrl,
                },
                now
              );
              records.push(newFood);
              add(log);
            }

            if (group.imageUrl && group.foods.length > 1) {
              photographed.push({
                name: group.loggedMealName,
                imageUrl: group.imageUrl,
                foods: group.foods,
                logs: createdLogs.slice(first),
              });
            }
          }
        }

        const densityUpdates = collectDensityUpdates(densityEntries, ownFoods, now);

        await database.batch(...records, ...densityUpdates);

        return { createdLogs, photographed };
      });

      await savePhotographedMeals(written.photographed);

      return written.createdLogs;
    });
  }
}
