import { addDays, startOfDay, startOfWeek, subDays, subWeeks } from 'date-fns';

import { formatLocalCalendarDayIso, parseLocalCalendarDate } from '@/utils/calendarDate';
import { weekdayDates } from '@/utils/monthGrid';

export const ACTIVITY_HEATMAP_LEVELS = 4;

export const ACTIVITY_HEATMAP_MIN_WEEKS = 1;
export const ACTIVITY_HEATMAP_MAX_WEEKS = 53;

export const ACTIVITY_HEATMAP_MIN_MONTH_LABEL_SPAN = 3;

export type ActivityHeatmapLevel = 0 | 1 | 2 | 3 | 4;

export const ACTIVITY_LEVEL_OPACITY: Record<ActivityHeatmapLevel, number> = {
  0: 1,
  1: 0.32,
  2: 0.52,
  3: 0.76,
  4: 1,
};

export type ActivityHeatmapDay = {
  date: string;
  value: number;
};

export type ActivityHeatmapCell = {
  iso: string;
  date: Date;
  value: number;
  level: ActivityHeatmapLevel;
};

export type ActivityHeatmapMonthLabel = {
  column: number;
  date: Date;
};

export type ActivityHeatmapModel = {
  columns: (ActivityHeatmapCell | null)[][];
  monthLabels: ActivityHeatmapMonthLabel[];
  weekdays: Date[];
  max: number;
  total: number;
  activeDays: number;
};

export type BuildActivityHeatmapInput = {
  days: ActivityHeatmapDay[];
  endDate?: Date;
  weeks?: number;
  weekStartsOn?: 0 | 1;
  maxValue?: number;
};

function sanitizeValue(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function activityLevel(value: number, max: number): ActivityHeatmapLevel {
  const safeValue = sanitizeValue(value);
  if (safeValue === 0 || !Number.isFinite(max) || max <= 0) {
    return 0;
  }

  const level = Math.ceil((safeValue / max) * ACTIVITY_HEATMAP_LEVELS);

  return Math.min(ACTIVITY_HEATMAP_LEVELS, Math.max(1, level)) as ActivityHeatmapLevel;
}

function clampWeeks(weeks: number | undefined): number {
  if (weeks == null || !Number.isFinite(weeks)) {
    return 26;
  }

  return Math.min(
    ACTIVITY_HEATMAP_MAX_WEEKS,
    Math.max(ACTIVITY_HEATMAP_MIN_WEEKS, Math.floor(weeks))
  );
}

function valuesByDay(days: ActivityHeatmapDay[]): Map<string, number> {
  const byDay = new Map<string, number>();
  for (const day of days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day.date)) {
      continue;
    }

    const parsed = parseLocalCalendarDate(day.date);
    if (Number.isNaN(parsed.getTime())) {
      continue;
    }

    const iso = formatLocalCalendarDayIso(parsed);
    byDay.set(iso, (byDay.get(iso) ?? 0) + sanitizeValue(day.value));
  }

  return byDay;
}

export function buildActivityHeatmap({
  days,
  endDate,
  weeks: requestedWeeks,
  weekStartsOn = 0,
  maxValue,
}: BuildActivityHeatmapInput): ActivityHeatmapModel {
  const weeks = clampWeeks(requestedWeeks);
  const end = startOfDay(endDate ?? new Date());
  const firstWeekStart = subWeeks(startOfWeek(end, { weekStartsOn }), weeks - 1);
  const endIso = formatLocalCalendarDayIso(end);
  const byDay = valuesByDay(days);

  const grid: ({ iso: string; date: Date; value: number } | null)[][] = [];
  let largest = 0;
  let total = 0;
  let activeDays = 0;
  for (let column = 0; column < weeks; column++) {
    const cells: ({ iso: string; date: Date; value: number } | null)[] = [];
    for (let row = 0; row < 7; row++) {
      const date = addDays(firstWeekStart, column * 7 + row);
      const iso = formatLocalCalendarDayIso(date);
      if (iso > endIso) {
        cells.push(null);
        continue;
      }

      const value = byDay.get(iso) ?? 0;
      largest = Math.max(largest, value);
      total += value;
      if (value > 0) {
        activeDays += 1;
      }

      cells.push({ iso, date, value });
    }

    grid.push(cells);
  }

  const max = maxValue != null && Number.isFinite(maxValue) && maxValue > 0 ? maxValue : largest;
  const columns = grid.map((cells) =>
    cells.map((cell) => (cell ? { ...cell, level: activityLevel(cell.value, max) } : null))
  );

  return {
    columns,
    monthLabels: monthLabelsFor(columns),
    weekdays: weekdayDates(end, weekStartsOn),
    max,
    total,
    activeDays,
  };
}

function monthLabelsFor(columns: (ActivityHeatmapCell | null)[][]): ActivityHeatmapMonthLabel[] {
  const labels: ActivityHeatmapMonthLabel[] = [];
  let previousMonth = -1;
  columns.forEach((cells, column) => {
    const first = cells.find((cell): cell is ActivityHeatmapCell => cell != null);
    if (!first) {
      return;
    }

    const month = first.date.getMonth();
    if (month !== previousMonth) {
      labels.push({ column, date: first.date });
      previousMonth = month;
    }
  });

  if (
    labels.length > 1 &&
    labels[1].column - labels[0].column < ACTIVITY_HEATMAP_MIN_MONTH_LABEL_SPAN
  ) {
    labels.shift();
  }

  return labels;
}

export type ActivityStripCell = ActivityHeatmapCell;

export type BuildActivityStripInput = {
  days: ActivityHeatmapDay[];
  endDate?: Date;
  dayCount?: number;
  maxValue?: number;
};

export const ACTIVITY_STRIP_MAX_DAYS = 366;

export function buildActivityStrip({
  days,
  endDate,
  dayCount = 30,
  maxValue,
}: BuildActivityStripInput): { cells: ActivityStripCell[]; max: number } {
  const count = Number.isFinite(dayCount)
    ? Math.min(ACTIVITY_STRIP_MAX_DAYS, Math.max(1, Math.floor(dayCount)))
    : 30;
  const end = startOfDay(endDate ?? new Date());
  const byDay = valuesByDay(days);

  const raw = Array.from({ length: count }, (_, index) => {
    const date = subDays(end, count - 1 - index);
    const iso = formatLocalCalendarDayIso(date);

    return { iso, date, value: byDay.get(iso) ?? 0 };
  });
  const largest = raw.reduce((best, cell) => Math.max(best, cell.value), 0);
  const max = maxValue != null && Number.isFinite(maxValue) && maxValue > 0 ? maxValue : largest;

  return {
    cells: raw.map((cell) => ({ ...cell, level: activityLevel(cell.value, max) })),
    max,
  };
}
