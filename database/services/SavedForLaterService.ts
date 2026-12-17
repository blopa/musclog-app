import { Q } from '@nozbe/watermelondb';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { REPAIR_DESCRIPTORS } from '@/constants/database';
import { MACRO_STREAK_STATE } from '@/constants/misc';
import { database } from '@/database';
import { encryptOptionalString } from '@/database/encryptionHelpers';
import Food from '@/database/models/Food';
import FoodPortion from '@/database/models/FoodPortion';
import NutritionLog, { MealType } from '@/database/models/NutritionLog';
import SavedForLaterGroup from '@/database/models/SavedForLaterGroup';
import SavedForLaterItem from '@/database/models/SavedForLaterItem';
import { fetchByIds } from '@/database/queryByIds';
import {
  exportLogsToHealthPlatform,
  removeLogsFromHealthPlatform,
} from '@/services/nutritionHealthExport';
import { consumedDateTimeOnDay } from '@/utils/calendarDate';
import { getCurrentTimezone } from '@/utils/timezone';
import { widgetEvents } from '@/utils/widgetEvents';

import { withRepair } from './DatabaseRepairService';

function triggerWidgetUpdate(): void {
  widgetEvents.emitNutritionWidgetUpdate();
}

async function invalidateMacroStreakCache(): Promise<void> {
  try {
    await AsyncStorage.removeItem(MACRO_STREAK_STATE);
  } catch {}
}

export class SavedForLaterService {
  static async saveGroupForLater(
    logs: NutritionLog[],
    name: string,
    originalMealType: MealType,
    originalDate: number,
    percentage: number = 100,
    note?: string
  ): Promise<SavedForLaterGroup> {
    const group = await withRepair(REPAIR_DESCRIPTORS.savedForLater, async () => {
      const encryptedNote = await encryptOptionalString(note);

      return await database.write(async () => {
        const now = Date.now();
        const saveFactor = Math.min(percentage, 100) / 100;
        const remainFactor = 1 - saveFactor;

        const group = database
          .get<SavedForLaterGroup>('saved_for_later_groups')
          .prepareCreate((record) => {
            record.name = name;
            record.noteRaw = encryptedNote || undefined;
            record.originalMealType = originalMealType;
            record.originalDate = originalDate;
            record.timezone = getCurrentTimezone();
            record.createdAt = now;
            record.updatedAt = now;
          });

        const itemsPrepared = logs.map((log) =>
          database.get<SavedForLaterItem>('saved_for_later_items').prepareCreate((item) => {
            item.groupId = group.id;
            item.foodId = log.foodId;
            item.amount = log.amount * saveFactor;
            item.portionId = log.portionId || undefined;
            item.loggedFoodNameRaw = log.loggedFoodNameRaw || undefined;
            item.loggedCaloriesRaw = log.loggedCaloriesRaw || '';
            item.loggedProteinRaw = log.loggedProteinRaw || '';
            item.loggedCarbsRaw = log.loggedCarbsRaw || '';
            item.loggedFatRaw = log.loggedFatRaw || '';
            item.loggedFiberRaw = log.loggedFiberRaw || '';
            item.loggedMicrosRaw = log.loggedMicrosRaw || undefined;
            item.loggedMealName = log.loggedMealName || undefined;
            item.originalGroupId = log.groupId || undefined;
            item.createdAt = now;
            item.updatedAt = now;
          })
        );

        const logsToProcess =
          remainFactor <= 0
            ? logs.map((log) =>
                log.prepareUpdate((record) => {
                  record.deletedAt = now;
                  record.updatedAt = now;
                })
              )
            : logs.map((log) =>
                log.prepareUpdate((record) => {
                  record.amount = log.amount * remainFactor;
                  if (
                    log.enteredUnit &&
                    typeof log.enteredAmount === 'number' &&
                    Number.isFinite(log.enteredAmount) &&
                    log.enteredAmount > 0
                  ) {
                    record.enteredAmount = log.enteredAmount * remainFactor;
                  } else {
                    record.enteredUnit = undefined;
                    record.enteredAmount = undefined;
                  }

                  record.updatedAt = now;
                })
              );

        await database.batch(group, ...itemsPrepared, ...logsToProcess);

        triggerWidgetUpdate();
        await invalidateMacroStreakCache();
        return group;
      });
    });

    if (percentage >= 100) {
      void removeLogsFromHealthPlatform(logs, 'SavedForLaterService.saveGroupForLater');
    } else {
      void exportLogsToHealthPlatform(logs, 'SavedForLaterService.saveGroupForLater');
    }

    return group;
  }

  static async getAllGroups(): Promise<SavedForLaterGroup[]> {
    return withRepair(REPAIR_DESCRIPTORS.savedForLater, async () => {
      return await database
        .get<SavedForLaterGroup>('saved_for_later_groups')
        .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('created_at', Q.desc))
        .fetch();
    });
  }

  static async getAllGroupsWithItems(): Promise<
    { group: SavedForLaterGroup; items: SavedForLaterItem[] }[]
  > {
    const groups = await this.getAllGroups();
    const items = await fetchByIds<SavedForLaterItem>(
      'saved_for_later_items',
      'group_id',
      groups.map((group) => group.id),
      Q.where('deleted_at', Q.eq(null))
    );

    const itemsByGroupId = new Map<string, SavedForLaterItem[]>();
    for (const item of items) {
      const groupItems = itemsByGroupId.get(item.groupId);
      if (groupItems) {
        groupItems.push(item);
      } else {
        itemsByGroupId.set(item.groupId, [item]);
      }
    }

    return groups.map((group) => ({ group, items: itemsByGroupId.get(group.id) ?? [] }));
  }

  private static async fetchGroupWithItems(groupId: string): Promise<{
    group: SavedForLaterGroup;
    items: SavedForLaterItem[];
  }> {
    const group = await database.get<SavedForLaterGroup>('saved_for_later_groups').find(groupId);
    const items = await database
      .get<SavedForLaterItem>('saved_for_later_items')
      .query(Q.where('group_id', groupId), Q.where('deleted_at', Q.eq(null)))
      .fetch();
    return { group, items };
  }

  static async getGroupWithItems(groupId: string): Promise<{
    group: SavedForLaterGroup;
    items: SavedForLaterItem[];
  }> {
    return withRepair(REPAIR_DESCRIPTORS.savedForLater, async () => {
      return await this.fetchGroupWithItems(groupId);
    });
  }

  static async hasAnyGroups(): Promise<boolean> {
    const groups = await database
      .get<SavedForLaterGroup>('saved_for_later_groups')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();
    return groups.length > 0;
  }

  static async trackGroup(
    groupId: string,
    targetDate: Date,
    targetMealType: MealType
  ): Promise<void> {
    const consumed = consumedDateTimeOnDay(targetDate);

    const trackedLogs = await withRepair(REPAIR_DESCRIPTORS.savedForLater, async () => {
      return await database.write(async () => {
        const { group, items } = await this.fetchGroupWithItems(groupId);
        if (group.deletedAt != null) {
          return null;
        }

        const foodIds = items.map((item) => item.foodId).filter((id): id is string => Boolean(id));
        const portionIds = items
          .map((item) => item.portionId)
          .filter((id): id is string => Boolean(id));

        const [foods, portions] = await Promise.all([
          foodIds.length > 0 ? fetchByIds<Food>('foods', 'id', foodIds) : Promise.resolve([]),
          portionIds.length > 0
            ? fetchByIds<FoodPortion>('food_portions', 'id', portionIds)
            : Promise.resolve([]),
        ]);
        const foodById = new Map((foods ?? []).map((food) => [food.id, food]));
        const portionById = new Map((portions ?? []).map((portion) => [portion.id, portion]));

        const now = Date.now();

        const logsPrepared = items.map((item) =>
          database.get<NutritionLog>('nutrition_logs').prepareCreate((log) => {
            const food = item.foodId ? foodById.get(item.foodId) : undefined;
            const portion = item.portionId ? portionById.get(item.portionId) : undefined;
            const isPerServing =
              food?.nutritionBasis === 'per_serving' ||
              (item.portionId != null && portion != null && portion.gramWeight == null);

            log.foodId = item.foodId!;
            log.date = consumed.timestamp;
            log.timezone = consumed.timezone;
            log.type = targetMealType;
            log.amount = item.amount;
            log.portionId = item.portionId;
            log.snapshotBasis = isPerServing ? 'per_serving' : 'per_100g';
            log.loggedFoodNameRaw = item.loggedFoodNameRaw;
            log.loggedCaloriesRaw = item.loggedCaloriesRaw;
            log.loggedProteinRaw = item.loggedProteinRaw;
            log.loggedCarbsRaw = item.loggedCarbsRaw;
            log.loggedFatRaw = item.loggedFatRaw;
            log.loggedFiberRaw = item.loggedFiberRaw;
            log.loggedMicrosRaw = item.loggedMicrosRaw;
            log.groupId = item.originalGroupId || undefined;
            log.loggedMealName = item.loggedMealName || undefined;
            log.createdAt = now;
            log.updatedAt = now;
          })
        );

        const groupToDelete = group.prepareUpdate((record) => {
          record.deletedAt = now;
          record.updatedAt = now;
        });

        const itemsToDelete = items.map((item) =>
          item.prepareUpdate((record) => {
            record.deletedAt = now;
            record.updatedAt = now;
          })
        );

        await database.batch(...logsPrepared, groupToDelete, ...itemsToDelete);
        return logsPrepared;
      });
    });

    if (!trackedLogs) {
      return;
    }

    triggerWidgetUpdate();
    await invalidateMacroStreakCache();
    void exportLogsToHealthPlatform(trackedLogs, 'SavedForLaterService.trackGroup');
  }

  static async deleteGroup(groupId: string): Promise<void> {
    const { group, items } = await this.getGroupWithItems(groupId);

    await database.write(async () => {
      const now = Date.now();

      const groupToDelete = group.prepareUpdate((record) => {
        record.deletedAt = now;
        record.updatedAt = now;
      });

      const itemsToDelete = items.map((item) =>
        item.prepareUpdate((record) => {
          record.deletedAt = now;
          record.updatedAt = now;
        })
      );

      await database.batch(groupToDelete, ...itemsToDelete);
    });
  }
}
