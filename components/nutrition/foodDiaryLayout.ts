import type { MealType } from '@/database/models/NutritionLog';
import { formatTimeInTimezone, timeOfDayMsInTimezone } from '@/utils/calendarDate';
import { getDayStartMinutes } from '@/utils/dayStart';

import type { MacroTotals, MealGroup, ResolvedLogEntry } from './foodTypes';

const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

function sinceDayStartMs(timeOfDayMs: number): number {
  return (timeOfDayMs - getDayStartMinutes() * 60_000 + MS_PER_DAY) % MS_PER_DAY;
}

export type DiaryItem =
  | { kind: 'log'; mealType: MealType; entry: ResolvedLogEntry }
  | { kind: 'group'; mealType: MealType; group: MealGroup };

export type TimeSection = {
  key: string;
  hour: number | null;
  items: DiaryItem[];
  totals: MacroTotals;
};

export function usableTimeOfDayMs(log: { date: number; timezone?: string | null }): number | null {
  const timeOfDay = timeOfDayMsInTimezone(log.date, log.timezone);
  return timeOfDay === 0 ? null : timeOfDay;
}

type TimedItem = {
  item: DiaryItem;
  timeOfDayMs: number | null;
  createdAt: number;
  id: string;
};

export function earliestTimedLog<T extends { date: number; timezone?: string | null }>(
  logs: readonly T[]
): T | undefined {
  if (logs.length === 0) {
    return undefined;
  }

  let earliest = logs[0];
  let earliestTime = usableTimeOfDayMs(earliest);

  for (const candidate of logs.slice(1)) {
    const candidateTime = usableTimeOfDayMs(candidate);
    if (
      candidateTime !== null &&
      (earliestTime === null || sinceDayStartMs(candidateTime) < sinceDayStartMs(earliestTime))
    ) {
      earliest = candidate;
      earliestTime = candidateTime;
    }
  }

  return earliest;
}

function representativeTime(item: DiaryItem) {
  const log = earliestTimedLog(
    item.kind === 'log' ? [item.entry.log] : item.group.entries.map((entry) => entry.log)
  );

  return { log, timeOfDayMs: log ? usableTimeOfDayMs(log) : null };
}

function timedItem(item: DiaryItem): TimedItem {
  const { log, timeOfDayMs } = representativeTime(item);

  return {
    item,
    timeOfDayMs,
    createdAt: log?.createdAt ?? 0,
    id: log?.id ?? '',
  };
}

function itemMacros(item: DiaryItem): MacroTotals {
  if (item.kind === 'group') {
    return item.group.totalNutrients;
  }

  const { calories, protein, carbs, fat } = item.entry.nutrients;
  return { calories, protein, carbs, fat };
}

export function buildTimeSections(
  ungroupedByType: Record<MealType, ResolvedLogEntry[]>,
  mealGroupsByType: Record<MealType, MealGroup[]>
): TimeSection[] {
  const timed: TimedItem[] = [];

  (Object.keys(mealGroupsByType) as MealType[]).forEach((mealType) => {
    mealGroupsByType[mealType].forEach((group) => {
      timed.push(timedItem({ kind: 'group', mealType, group }));
    });
  });
  (Object.keys(ungroupedByType) as MealType[]).forEach((mealType) => {
    ungroupedByType[mealType].forEach((entry) => {
      timed.push(timedItem({ kind: 'log', mealType, entry }));
    });
  });

  timed.sort((a, b) => {
    if (a.timeOfDayMs !== b.timeOfDayMs) {
      if (a.timeOfDayMs === null) {
        return 1;
      }

      return b.timeOfDayMs === null
        ? -1
        : sinceDayStartMs(a.timeOfDayMs) - sinceDayStartMs(b.timeOfDayMs);
    }

    return a.createdAt - b.createdAt || a.id.localeCompare(b.id);
  });

  const sections = new Map<string, TimeSection>();
  for (const { item, timeOfDayMs } of timed) {
    const hour = timeOfDayMs === null ? null : Math.min(23, Math.floor(timeOfDayMs / MS_PER_HOUR));
    const isAfterMidnight = timeOfDayMs !== null && timeOfDayMs < getDayStartMinutes() * 60_000;
    const key = hour === null ? 'no-time' : `hour-${hour}${isAfterMidnight ? '-night' : ''}`;
    const section = sections.get(key) ?? {
      key,
      hour,
      items: [],
      totals: { calories: 0, protein: 0, carbs: 0, fat: 0 },
    };
    sections.set(key, section);

    const macros = itemMacros(item);
    section.items.push(item);
    section.totals = {
      calories: section.totals.calories + macros.calories,
      protein: section.totals.protein + macros.protein,
      carbs: section.totals.carbs + macros.carbs,
      fat: section.totals.fat + macros.fat,
    };
  }

  return [...sections.values()];
}

export function formatHourLabel(hour: number, localeTag: string): string {
  return new Intl.DateTimeFormat(localeTag, { hour: 'numeric', timeZone: 'UTC' }).format(
    Date.UTC(1970, 0, 1, hour)
  );
}

export function formatItemTime(item: DiaryItem, localeTag: string): string | undefined {
  const { log, timeOfDayMs } = representativeTime(item);
  if (!log || timeOfDayMs === null) {
    return undefined;
  }

  return formatTimeInTimezone(log.date, log.timezone, localeTag);
}
