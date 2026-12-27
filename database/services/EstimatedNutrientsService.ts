import { Q } from '@nozbe/watermelondb';

import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import { decryptJson, encryptJson } from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import type { MicrosData } from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { fetchByIds } from '@/database/queryByIds';
import { FoodService } from '@/database/services/FoodService';
import { plausibleMicrosPer100g } from '@/utils/aiMicros';
import { getEncryptionKey } from '@/utils/encryption';
import { normalizeFoodName } from '@/utils/foodName';
import {
  type FoodToEstimate,
  lacksNutrients,
  withEstimatedNutrients,
} from '@/utils/nutrientEstimate';

export type PendingFood = FoodToEstimate & { foodId: string };

export type FoodNutrientEstimate = { foodId: string; name: string; microsPer100g: MicrosData };

const isEstimatedPer100g = (food: Food): boolean =>
  food.isAiGenerated && food.resolvedNutritionBasis === 'per_100g';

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
    if (estimates.length === 0) {
      return;
    }

    await getEncryptionKey();
    await database.write(async () => {
      const foods = await FoodService.getLiveFoodsByIds(estimates.map(({ foodId }) => foodId));
      const accepted = new Map(
        estimates.flatMap(({ foodId, name, microsPer100g }) => {
          const food = foods.get(foodId);
          const micros =
            food &&
            isEstimatedPer100g(food) &&
            normalizeFoodName(food.name) === normalizeFoodName(name)
              ? plausibleMicrosPer100g(microsPer100g, {
                  fat: food.fat ?? 0,
                  carbs: food.carbs ?? 0,
                })
              : undefined;

          return food && micros ? [[foodId, { food, micros }] as const] : [];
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
          ...filled.map(({ food, micros }) =>
            food.prepareUpdate((record) => {
              record.micros = withEstimatedNutrients(food.micros, micros);
              record.updatedAt = now;
            })
          ),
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
