import { MEAL_TYPES, type ResolvedLogEntry } from '@/components/nutrition/foodTypes';
import type { MealType } from '@/database/models/NutritionLog';

export type CopyDayItemKind = 'group' | 'single';

export type CopyDayItem = {
  id: string;
  kind: CopyDayItemKind;
  label: string;
  logIds: string[];
  calories: number;
};

export type CopyDaySection = {
  mealType: MealType;
  titleKey: string;
  items: CopyDayItem[];
};

export type CopyDaySelectionSummary = {
  itemCount: number;
  logCount: number;
  calories: number;
};

export function buildCopyDaySections(entries: ResolvedLogEntry[]): CopyDaySection[] {
  return MEAL_TYPES.map(({ type, titleKey }) => ({
    mealType: type,
    titleKey,
    items: buildItemsForMealType(entries, type),
  })).filter((section) => section.items.length > 0);
}

function buildItemsForMealType(entries: ResolvedLogEntry[], mealType: MealType): CopyDayItem[] {
  const mealEntries = entries.filter((entry) => entry.log.type === mealType);
  const items: CopyDayItem[] = [];
  const groups = new Map<string, ResolvedLogEntry[]>();

  for (const entry of mealEntries) {
    const groupId = entry.log.groupId;

    if (!groupId) {
      items.push({
        id: entry.log.id,
        kind: 'single',
        label: entry.displayName,
        logIds: [entry.log.id],
        calories: entry.nutrients.calories,
      });
      continue;
    }

    const existing = groups.get(groupId);
    if (existing) {
      existing.push(entry);
    } else {
      groups.set(groupId, [entry]);
      items.push({ id: groupId, kind: 'group', label: '', logIds: [], calories: 0 });
    }
  }

  return items.map((item) => {
    if (item.kind === 'single') {
      return item;
    }

    const groupEntries = groups.get(item.id) ?? [];
    return {
      ...item,
      label: groupEntries[0]?.log.loggedMealName || groupEntries[0]?.displayName || '',
      logIds: groupEntries.map((entry) => entry.log.id),
      calories: groupEntries.reduce((sum, entry) => sum + entry.nutrients.calories, 0),
    };
  });
}

export function selectedItems(
  sections: CopyDaySection[],
  deselectedItemIds: ReadonlySet<string>
): CopyDayItem[] {
  return sections.flatMap((section) =>
    section.items.filter((item) => !deselectedItemIds.has(item.id))
  );
}

export function selectedLogIds(
  sections: CopyDaySection[],
  deselectedItemIds: ReadonlySet<string>
): string[] {
  return selectedItems(sections, deselectedItemIds).flatMap((item) => item.logIds);
}

export function copyDaySelectionSummary(
  sections: CopyDaySection[],
  deselectedItemIds: ReadonlySet<string>
): CopyDaySelectionSummary {
  const items = selectedItems(sections, deselectedItemIds);

  return {
    itemCount: items.length,
    logCount: items.reduce((sum, item) => sum + item.logIds.length, 0),
    calories: items.reduce((sum, item) => sum + item.calories, 0),
  };
}

export function allCopyDayItemIds(sections: CopyDaySection[]): string[] {
  return sections.flatMap((section) => section.items.map((item) => item.id));
}
