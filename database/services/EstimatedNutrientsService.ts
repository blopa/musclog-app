import { Q } from '@nozbe/watermelondb';

import { getEnglishFoodTableName } from '@/data/foundationFoodCatalogue';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import { decryptJson, encryptJson } from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { fetchByIds } from '@/database/queryByIds';
import { FoodService } from '@/database/services/FoodService';
import { plausibleMicrosPer100g } from '@/utils/aiMicros';
import { isUntouched } from '@/utils/bundledText';
import { getEncryptionKey } from '@/utils/encryption';
import { normalizeFoodName } from '@/utils/foodName';
import { findFoodInTable } from '@/utils/foodTable/cnfFoodTable';
import {
  type FoodToEstimate,
  lacksNutrients,
  withEstimatedNutrients,
} from '@/utils/nutrientEstimate';
import { nutritionRules } from '@/utils/rules/nutrition';

export type PendingFood = FoodToEstimate & { foodId: string };

export type FoodNutrientEstimate = { foodId: string; name: string; microsPer100g: MicrosData };

const isEstimatedPer100g = (food: Food): boolean =>
  food.isAiGenerated && food.resolvedNutritionBasis === 'per_100g';

const NOT_FILLED_FROM_TABLE: ReadonlySet<string> = new Set(['saturatedFat', 'sugar']);

const mayFillFromTable = (food: Food): boolean =>
  food.resolvedNutritionBasis === 'per_100g' && food.source !== 'cnf';

function hasSimilarCalories(kcal: number, tableKcal: number): boolean {
  const { differenceShare, slackKcal } = nutritionRules.foodTable.sameFoodCalories;

  return (
    Math.abs(kcal - tableKcal) <= Math.max(slackKcal, differenceShare * Math.max(kcal, tableKcal))
  );
}

function missingFromTable(food: Food): MicrosData | undefined {
  const match = findFoodInTable(getEnglishFoodTableName(food));
  if (!match || !hasSimilarCalories(food.calories ?? 0, match.per100g.kcal)) {
    return undefined;
  }

  const missing = Object.entries(match.microsPer100g).filter(
    ([key]) => !NOT_FILLED_FROM_TABLE.has(key) && food.micros?.[key] === undefined
  );

  return missing.length > 0 ? Object.fromEntries(missing) : undefined;
}

export class EstimatedNutrientsService {
  static async findFoodsToEstimate(foodIds: readonly string[]): Promise<PendingFood[]> {
    const foods = await FoodService.getLiveFoodsByIds([...new Set(foodIds)]);

    return [...foods.values()]
      .filter((food) => isEstimatedPer100g(food) && lacksNutrients(food.micros))
      .map((food) => ({
        foodId: food.id,
        name: food.name,
        calories: food.calories ?? 0,
        protein: food.protein ?? 0,
        carbs: food.carbs ?? 0,
        fat: food.fat ?? 0,
        fiber: food.fiber ?? 0,
      }));
  }

  static async save(
    estimates: readonly FoodNutrientEstimate[],
    logIds: readonly string[]
  ): Promise<void> {
    const byFoodId = new Map(estimates.map((estimate) => [estimate.foodId, estimate]));

    await EstimatedNutrientsService.fillGaps([...byFoodId.keys()], logIds, (food) => {
      const estimate = byFoodId.get(food.id);

      return estimate &&
        isEstimatedPer100g(food) &&
        normalizeFoodName(food.name) === normalizeFoodName(estimate.name)
        ? estimate.microsPer100g
        : undefined;
    });
  }

  static async fillGapsFromFoodTable(
    foodIds: readonly string[],
    logIds: readonly string[]
  ): Promise<void> {
    await EstimatedNutrientsService.fillGaps([...new Set(foodIds)], logIds, (food) =>
      mayFillFromTable(food) ? missingFromTable(food) : undefined
    );
  }

  private static async fillGaps(
    foodIds: readonly string[],
    logIds: readonly string[],
    microsFor: (food: Food) => MicrosData | undefined
  ): Promise<void> {
    if (foodIds.length === 0) {
      return;
    }

    await getEncryptionKey();
    await database.write(async () => {
      const foods = await FoodService.getLiveFoodsByIds([...foodIds]);
      const accepted = new Map(
        [...foods.values()].flatMap((food) => {
          const offered = microsFor(food);
          const micros =
            offered &&
            plausibleMicrosPer100g(offered, { fat: food.fat ?? 0, carbs: food.carbs ?? 0 });

          return micros ? [[food.id, { food, micros }] as const] : [];
        })
      );
      if (accepted.size === 0) {
        return;
      }

      const logs = await fetchByIds<NutritionLog>(
        'nutrition_logs',
        'id',
        logIds,
        Q.where('deleted_at', Q.eq(null))
      );
      const snapshots = await Promise.all(
        logs.flatMap((log) => {
          const estimate = accepted.get(log.foodId);

          return estimate && log.snapshotBasis !== 'per_serving'
            ? [
                (async () => ({
                  log,
                  micros: await encryptJson(
                    withEstimatedNutrients(await decryptJson(log.loggedMicrosRaw), estimate.micros)
                  ),
                }))(),
              ]
            : [];
        })
      );

      const now = Date.now();
      const filled = [...accepted.values()];
      await commitPrepared(
        database,
        [...filled.map(({ food }) => food), ...snapshots.map(({ log }) => log)],
        () => [
          ...filled.map(({ food, micros }) => {
            const updatedAt =
              food.source === 'foundation' && isUntouched(food) ? food.updatedAt : now;

            return food.prepareUpdate((record) => {
              record.micros = withEstimatedNutrients(food.micros, micros);
              record.updatedAt = updatedAt;
            });
          }),
          ...snapshots.map(({ log, micros }) =>
            log.prepareUpdate((record) => {
              record.loggedMicrosRaw = micros;
              record.updatedAt = now;
            })
          ),
        ]
      );
    });
  }
}
