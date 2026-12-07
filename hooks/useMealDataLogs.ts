import type { Locale } from 'date-fns';
import { format, isThisWeek, isToday, isYesterday } from 'date-fns';
import type { TFunction } from 'i18next';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import Meal from '@/database/models/Meal';
import { resolveMeals } from '@/database/services/mealResolution';
import { MealService } from '@/database/services/MealService';
import { type MealNutrients, ZERO_MEAL_NUTRIENTS } from '@/utils/recipeGraph';

import { BATCH_SIZE } from './paginationConstants';
import { useDateFnsLocale } from './useDateFnsLocale';
import { useTheme } from './useTheme';

export type MealDataDisplayItem = {
  id: string;
  mealId: string;
  name: string;
  description?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  icon: 'restaurant' | 'local-dining' | 'fastfood' | 'lunch-dining' | 'dinner-dining';
  iconColor: string;
  iconBgColor: string;
  isFavorite: boolean;
  isAiGenerated: boolean;
};

export type MealDataDayGroup = {
  date: string;
  dateTimestamp: number;
  items: MealDataDisplayItem[];
};

function formatRelativeDate(timestamp: number, t: TFunction, locale: Locale): string {
  const date = new Date(timestamp);
  if (isToday(date)) {
    return t('common.today');
  }

  if (isYesterday(date)) {
    return t('common.yesterday');
  }

  if (isThisWeek(date)) {
    return format(date, 'EEEE', { locale });
  }

  return format(date, 'MMM d', { locale });
}

function pickIconForMeal(name: string, isAiGenerated: boolean): MealDataDisplayItem['icon'] {
  if (isAiGenerated) {
    return 'fastfood';
  }

  const lower = name.toLowerCase();
  if (lower.includes('breakfast') || lower.includes('morning')) {
    return 'local-dining';
  }

  if (lower.includes('lunch') || lower.includes('midday')) {
    return 'lunch-dining';
  }

  if (lower.includes('dinner') || lower.includes('evening')) {
    return 'dinner-dining';
  }

  if (lower.includes('snack') || lower.includes('quick')) {
    return 'fastfood';
  }

  return 'restaurant';
}

function mealToDisplayItem(
  meal: Meal,
  nutrients: MealNutrients,
  t: TFunction,
  iconColors: Record<string, { color: string; bg: string }>
): MealDataDisplayItem {
  const icon = pickIconForMeal(meal.name, meal.isAiGenerated);
  const colors = iconColors[icon] ?? iconColors.restaurant;

  return {
    id: meal.id,
    mealId: meal.id,
    name: meal.name || t('food.meals.manageMealData.unknownMeal'),
    description: meal.description,
    calories: Math.round(nutrients.calories),
    protein: Math.round(nutrients.protein),
    carbs: Math.round(nutrients.carbs),
    fat: Math.round(nutrients.fat),
    icon,
    iconColor: colors.color,
    iconBgColor: colors.bg,
    isFavorite: meal.isFavorite,
    isAiGenerated: meal.isAiGenerated,
  };
}

function groupMealsByDate(
  items: { item: MealDataDisplayItem; dateTimestamp: number }[],
  t: TFunction,
  locale: Locale
): MealDataDayGroup[] {
  const groupMap = new Map<number, MealDataDisplayItem[]>();

  items.forEach(({ item, dateTimestamp }) => {
    if (!groupMap.has(dateTimestamp)) {
      groupMap.set(dateTimestamp, []);
    }

    groupMap.get(dateTimestamp)!.push(item);
  });

  return Array.from(groupMap.entries())
    .map(([dateTimestamp, items]) => ({
      date: formatRelativeDate(dateTimestamp, t, locale),
      dateTimestamp,
      items,
    }))
    .sort((a, b) => b.dateTimestamp - a.dateTimestamp);
}

function mergeIntoDayGroups(
  existing: MealDataDayGroup[],
  newItemsWithDates: { item: MealDataDisplayItem; dateTimestamp: number }[],
  t: TFunction,
  locale: Locale
): MealDataDayGroup[] {
  const groupMap = new Map<number, MealDataDisplayItem[]>();
  const existingIds = new Set<string>();

  existing.forEach((g) => {
    groupMap.set(g.dateTimestamp, [...g.items]);
    g.items.forEach((i) => existingIds.add(i.id));
  });

  newItemsWithDates.forEach(({ item, dateTimestamp }) => {
    if (existingIds.has(item.id)) {
      return;
    }

    existingIds.add(item.id);

    if (!groupMap.has(dateTimestamp)) {
      groupMap.set(dateTimestamp, []);
    }

    groupMap.get(dateTimestamp)!.push(item);
  });

  return Array.from(groupMap.entries())
    .map(([dateTimestamp, items]) => ({
      date: formatRelativeDate(dateTimestamp, t, locale),
      dateTimestamp,
      items: items.sort((a, b) => a.id.localeCompare(b.id)),
    }))
    .sort((a, b) => b.dateTimestamp - a.dateTimestamp);
}

function filterDayGroupsBySearch(
  groups: MealDataDayGroup[],
  searchQuery: string
): MealDataDayGroup[] {
  if (!searchQuery.trim()) {
    return groups;
  }

  return groups
    .map((g) => ({
      ...g,
      items: g.items.filter((item) =>
        item.name.toLowerCase().includes(searchQuery.toLowerCase().trim())
      ),
    }))
    .filter((g) => g.items.length > 0);
}

export interface UseMealDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
}

export interface UseMealDataLogsResult {
  dayGroups: MealDataDayGroup[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
}

export function useMealDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
}: UseMealDataLogsParams = {}): UseMealDataLogsResult {
  const theme = useTheme();
  const { t } = useTranslation();
  const dateFnsLocale = useDateFnsLocale();
  const iconColors = useMemo(
    () => ({
      restaurant: {
        color: theme.colors.status.brandBright,
        bg: theme.colors.status.brandBright10,
      },
      'local-dining': { color: theme.colors.status.indigo, bg: theme.colors.status.indigo10 },
      fastfood: { color: theme.colors.status.warning, bg: theme.colors.status.warning10 },
      'lunch-dining': { color: theme.colors.status.info, bg: theme.colors.status.info10 },
      'dinner-dining': { color: theme.colors.status.purple, bg: theme.colors.status.purple10 },
    }),
    [theme]
  );
  const [dayGroups, setDayGroups] = useState<MealDataDayGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);

  const loadInitial = useCallback(async () => {
    if (!visible) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setOffset(0);

    try {
      const meals = await MealService.getMealsPaginated(batchSize, 0);
      const resolved = await resolveMeals(meals.map((meal) => meal.id));
      const results = meals.map((meal) => ({
        item: mealToDisplayItem(
          meal,
          resolved.get(meal.id)?.totalNutrients ?? ZERO_MEAL_NUTRIENTS,
          t,
          iconColors
        ),
        dateTimestamp: meal.createdAt,
      }));
      const groups = groupMealsByDate(results, t, dateFnsLocale);
      setDayGroups(groups);
      setHasMore(meals.length === batchSize);
      setOffset(meals.length);
    } catch (err) {
      console.error('Error loading meal data logs:', err);
      setDayGroups([]);
      setHasMore(false);
    } finally {
      setIsLoading(false);
    }
  }, [visible, batchSize, t, iconColors, dateFnsLocale]);

  const loadMore = useCallback(async () => {
    if (!visible || isLoadingMore || !hasMore) {
      return;
    }

    setIsLoadingMore(true);

    try {
      const meals = await MealService.getMealsPaginated(batchSize, offset);
      if (meals.length === 0) {
        setHasMore(false);
        setIsLoadingMore(false);
        return;
      }

      const resolved = await resolveMeals(meals.map((meal) => meal.id));
      const results = meals.map((meal) => ({
        item: mealToDisplayItem(
          meal,
          resolved.get(meal.id)?.totalNutrients ?? ZERO_MEAL_NUTRIENTS,
          t,
          iconColors
        ),
        dateTimestamp: meal.createdAt,
      }));

      setDayGroups((prev) => mergeIntoDayGroups(prev, results, t, dateFnsLocale));
      setHasMore(meals.length === batchSize);
      setOffset((prev) => prev + meals.length);
    } catch (err) {
      console.error('Error loading more meal data logs:', err);
      setHasMore(false);
    } finally {
      setIsLoadingMore(false);
    }
  }, [visible, isLoadingMore, hasMore, offset, batchSize, t, iconColors, dateFnsLocale]);

  const refresh = useCallback(async () => {
    if (isLoading) {
      return;
    }

    await loadInitial();
  }, [loadInitial, isLoading]);

  useEffect(() => {
    if (!visible) {
      return;
    }

    const run = () => {
      void loadInitial();
    };

    run();
  }, [visible, loadInitial]);

  const filteredGroups = useMemo(
    () => filterDayGroupsBySearch(dayGroups, searchQuery),
    [dayGroups, searchQuery]
  );

  return {
    dayGroups: filteredGroups,
    isLoading,
    isLoadingMore,
    hasMore,
    loadMore,
    refresh,
  };
}
