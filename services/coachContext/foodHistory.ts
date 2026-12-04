import { getNutritionDayCoverage } from '@/database/nutritionDayCoverage';
import { NutritionService } from '@/database/services/NutritionService';
import { SettingsService } from '@/database/services/SettingsService';
import { type HistoryReach, historyReach } from '@/services/coachContext/sharedHistory';
import { attempt } from '@/utils/attempt';
import {
  calendarDateFromRecordDay,
  dayKeyRange,
  formatLocalCalendarDayIso,
  localCalendarDayPlusDays,
  utcDayKeyFromLocalDate,
} from '@/utils/calendarDate';
import { digestibleCarbs } from '@/utils/carbsConvention';
import { bothForms } from '@/utils/coachContext/contextSources';
import {
  type FoodHistoryDay,
  type FoodHistoryInput,
  type FoodHistoryItem,
  formatFoodHistory,
} from '@/utils/coachContext/formatFoodHistory';
import type { DateReference, Retriever } from '@/utils/coachContext/types';
import { coachRules } from '@/utils/rules/coach';

type Window = { scope: 'day' | 'range'; from: Date; to: Date };

function windowFor(date: DateReference | null, now: Date): Window {
  if (!date) {
    return {
      scope: 'range',
      from: localCalendarDayPlusDays(now, -(coachRules.retrieval.foodHistoryDefaultDays - 1)),
      to: now,
    };
  }

  if (date.kind === 'day') {
    return { scope: 'day', from: date.day, to: date.day };
  }

  return { scope: 'range', from: date.from, to: date.to };
}

function withinReach(window: Window, reach: HistoryReach): Window | null {
  if (reach.kind === 'all') {
    return window;
  }

  if (reach.kind === 'none' || window.to.getTime() < reach.earliest.getTime()) {
    return null;
  }

  return window.from.getTime() < reach.earliest.getTime()
    ? { ...window, from: reach.earliest }
    : window;
}

async function readWindow(
  window: Window
): Promise<Omit<FoodHistoryInput, 'scope' | 'from' | 'to'>> {
  const logs = await NutritionService.getNutritionLogsForDateRange(window.from, window.to);
  const rows = await Promise.all(
    logs.map(async (log) => ({ log, nutrients: await log.getNutrients() }))
  );

  const byDay = new Map<string, FoodHistoryDay>();
  for (const { log, nutrients } of rows) {
    const day = calendarDateFromRecordDay(log.date, log.timezone);
    const key = formatLocalCalendarDayIso(day);
    const current = byDay.get(key) ?? { day, calories: 0, protein: 0, carbs: 0 };
    current.calories += nutrients.calories;
    current.protein += nutrients.protein;
    current.carbs += digestibleCarbs(nutrients.carbs, nutrients.fiber);
    byDay.set(key, current);
  }

  const days = [...byDay.values()].sort((a, b) => a.day.getTime() - b.day.getTime());

  let averageDayCount = days.length;
  if (window.scope === 'range') {
    const coverage = await getNutritionDayCoverage(logs, {
      range: dayKeyRange(utcDayKeyFromLocalDate(window.from), utcDayKeyFromLocalDate(window.to)),
    });
    averageDayCount = coverage.effectiveDayCount;
  }

  const sorted = rows.sort((a, b) => a.log.date - b.log.date);
  const shown = window.scope === 'day' ? sorted.slice(-coachRules.retrieval.foodDayMaxItems) : [];
  const items: FoodHistoryItem[] = await Promise.all(
    shown.map(async ({ log, nutrients }) => ({
      mealType: log.type,
      name: await log.getDisplayName(),
      calories: nutrients.calories,
      protein: nutrients.protein,
      carbs: digestibleCarbs(nutrients.carbs, nutrients.fiber),
      fat: nutrients.fat,
    }))
  );

  return {
    days,
    averageDayCount,
    items,
    omittedItemCount: window.scope === 'day' ? sorted.length - shown.length : 0,
  };
}

export const retrieveFoodHistory: Retriever = async (request) => {
  const [reach, intuitive] = await Promise.all([
    historyReach(request, 'nutrition'),
    attempt('foodHistory.intuitive', () => SettingsService.getIntuitiveEatingMode(), true),
  ]);
  if (intuitive) {
    return null;
  }

  const window = withinReach(windowFor(request.date, request.now), reach);
  if (!window) {
    return null;
  }

  const data = await readWindow(window);

  const text = formatFoodHistory({
    scope: window.scope,
    from: window.from,
    to: window.to,
    ...data,
  });

  if (window.scope === 'day') {
    const day = formatLocalCalendarDayIso(window.from);

    return {
      ...text,
      sources: {
        short: { kind: 'foodDay', day, itemized: false },
        long: { kind: 'foodDay', day, itemized: data.items.length > 0 },
      },
    };
  }

  return {
    ...text,
    sources: bothForms({
      kind: 'foodDays',
      from: formatLocalCalendarDayIso(window.from),
      to: formatLocalCalendarDayIso(window.to),
      days: data.averageDayCount > 0 ? data.averageDayCount : null,
    }),
  };
};
