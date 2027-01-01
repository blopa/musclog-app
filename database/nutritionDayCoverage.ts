import { SETTINGS } from '@/constants/settingDefinitions';
import { FastedDayRepository } from '@/database/repositories/FastedDayRepository';
import { SettingsService } from '@/database/services/SettingsService';
import type { DayKeyRange } from '@/utils/calendarDate';
import { foodDayKey } from '@/utils/foodDay';

type NutritionDayRecord = {
  date: number;
  timezone?: string | null;
};

export type NutritionDayCoverage = {
  effectiveDayKeys: Set<number>;
  fastedDaysEnabled: boolean;
  effectiveDayCount: number;
};

function loggedNutritionDayKeys(records: Iterable<NutritionDayRecord>): Set<number> {
  return new Set([...records].map((record) => foodDayKey(record.date, record.timezone)));
}

function fastedDayKeysFor(options: {
  range?: DayKeyRange;
  includeAllFastedDays?: boolean;
}): Promise<Set<number>> {
  if (options.includeAllFastedDays) {
    return FastedDayRepository.getAllFastedDayKeys();
  }

  if (options.range) {
    return FastedDayRepository.getFastedDayKeysForRange(options.range);
  }

  return Promise.resolve(new Set());
}

export async function getNutritionDayCoverage(
  records: Iterable<NutritionDayRecord>,
  options: { range?: DayKeyRange; includeAllFastedDays?: boolean } = {}
): Promise<NutritionDayCoverage> {
  const effectiveDayKeys = loggedNutritionDayKeys(records);
  const fastedDaysEnabled = await SettingsService.get(SETTINGS.enableFastedDay);
  const fastedDayKeys = fastedDaysEnabled ? await fastedDayKeysFor(options) : new Set<number>();
  for (const key of fastedDayKeys) {
    effectiveDayKeys.add(key);
  }

  return {
    effectiveDayKeys,
    fastedDaysEnabled,
    effectiveDayCount: effectiveDayKeys.size,
  };
}

export type NutritionDayStatus = 'tracked' | 'fasted';

export async function getNutritionDayStatuses(
  records: NutritionDayRecord[],
  range: DayKeyRange
): Promise<Map<number, NutritionDayStatus>> {
  const statuses = new Map<number, NutritionDayStatus>();
  const coverage = await getNutritionDayCoverage(records, { range });
  const loggedKeys = loggedNutritionDayKeys(records);
  for (const key of coverage.effectiveDayKeys) {
    statuses.set(key, loggedKeys.has(key) ? 'tracked' : 'fasted');
  }

  return statuses;
}

export async function loggedOrFastedDayKeys(
  records: Iterable<NutritionDayRecord>
): Promise<Set<number>> {
  const coverage = await getNutritionDayCoverage(records, { includeAllFastedDays: true });
  return coverage.effectiveDayKeys;
}

export async function withFastedZeroDays<T extends { date: number }>(
  days: T[],
  range: DayKeyRange,
  makeZeroDay: (dayKey: number) => T
): Promise<{ days: T[]; fastedDaysEnabled: boolean }> {
  if (!(await SettingsService.get(SETTINGS.enableFastedDay))) {
    return { days, fastedDaysEnabled: false };
  }

  const fastedDayKeys = await FastedDayRepository.getFastedDayKeysForRange(range);
  if (fastedDayKeys.size === 0) {
    return { days, fastedDaysEnabled: true };
  }

  const existingDayKeys = new Set(days.map((day) => day.date));
  const additions: T[] = [];
  for (const dayKey of fastedDayKeys) {
    if (!existingDayKeys.has(dayKey)) {
      additions.push(makeZeroDay(dayKey));
    }
  }

  return {
    days: additions.length > 0 ? [...days, ...additions].sort((a, b) => a.date - b.date) : days,
    fastedDaysEnabled: true,
  };
}

export async function addFastedZeroDaysToMap<T>(
  valuesByDay: Map<number, T>,
  range: DayKeyRange,
  zeroValue: T
): Promise<void> {
  if (!(await SettingsService.get(SETTINGS.enableFastedDay))) {
    return;
  }

  const fastedDayKeys = await FastedDayRepository.getFastedDayKeysForRange(range);
  for (const dayKey of fastedDayKeys) {
    if (!valuesByDay.has(dayKey)) {
      valuesByDay.set(dayKey, zeroValue);
    }
  }
}
