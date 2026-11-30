import type { MealType } from '@/database/models/NutritionLog';

import {
  MEAL_TYPES,
  type MealGroup,
  type NutrientTotals,
  type ResolvedLogEntry,
  sumNutrients,
} from './foodTypes';

export type DiarySelectionKey = string;

export function diaryLogKey(logId: string): DiarySelectionKey {
  return `log:${logId}`;
}

export function diaryGroupKey(mealType: MealType, groupId: string): DiarySelectionKey {
  return `group:${mealType}:${groupId}`;
}

export function cardKeysOfMeal(
  mealType: MealType,
  ungroupedByType: Record<MealType, ResolvedLogEntry[]>,
  mealGroupsByType: Record<MealType, MealGroup[]>
): Set<DiarySelectionKey> {
  return new Set([
    ...(mealGroupsByType[mealType] ?? []).map((group) => diaryGroupKey(mealType, group.groupId)),
    ...(ungroupedByType[mealType] ?? []).map((entry) => diaryLogKey(entry.log.id)),
  ]);
}

export function toggleSelectionKey(
  keys: ReadonlySet<DiarySelectionKey>,
  key: DiarySelectionKey
): ReadonlySet<DiarySelectionKey> {
  const next = new Set(keys);
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }

  return next;
}

export type DiarySelection = {
  entries: ResolvedLogEntry[];
  groups: MealGroup[];
  itemCount: number;
  mealTypes: MealType[];
  commonMealType: MealType | null;
  totalGrams: number;
  totalNutrients: NutrientTotals;
};

export function resolveDiarySelection(
  keys: ReadonlySet<DiarySelectionKey>,
  ungroupedByType: Record<MealType, ResolvedLogEntry[]>,
  mealGroupsByType: Record<MealType, MealGroup[]>
): DiarySelection {
  const entries: ResolvedLogEntry[] = [];
  const groups: MealGroup[] = [];
  const mealTypes: MealType[] = [];
  let itemCount = 0;

  if (keys.size > 0) {
    for (const { type } of MEAL_TYPES) {
      const before = itemCount;

      for (const group of mealGroupsByType[type] ?? []) {
        if (keys.has(diaryGroupKey(type, group.groupId))) {
          groups.push(group);
          entries.push(...group.entries);
          itemCount++;
        }
      }

      for (const entry of ungroupedByType[type] ?? []) {
        if (keys.has(diaryLogKey(entry.log.id))) {
          entries.push(entry);
          itemCount++;
        }
      }

      if (itemCount > before) {
        mealTypes.push(type);
      }
    }
  }

  return {
    entries,
    groups,
    itemCount,
    mealTypes,
    commonMealType: mealTypes.length === 1 ? mealTypes[0] : null,
    totalGrams: entries.reduce((sum, entry) => sum + entry.gramWeight, 0),
    totalNutrients: sumNutrients(entries),
  };
}
