import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import NutritionLog from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { localDayStartFromUtcMs } from '@/utils/calendarDate';
import { type DataLogFiltersFor, EMPTY_FILTERS, resolveDateRange } from '@/utils/dataLogFilters';

import { BATCH_SIZE } from './paginationConstants';
import {
  type DataLogDayGroup,
  type DataLogEntry,
  type DataLogPageRequest,
  usePaginatedDataLog,
} from './usePaginatedDataLog';
import { useTheme } from './useTheme';

export type FoodDataDisplayItem = {
  id: string;
  logId: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  icon: 'restaurant' | 'egg' | 'local-pizza' | 'fitness-center' | 'restaurant-menu';
  iconColor: string;
  iconBgColor: string;
};

export type FoodDataDayGroup = DataLogDayGroup<FoodDataDisplayItem>;

type IconColors = Record<string, { color: string; bg: string }>;
type NutritionLogFilters = DataLogFiltersFor<'nutrition_log'>;
type FoodDataContext = { t: TFunction; iconColors: IconColors };

function pickIconForFood(name: string): FoodDataDisplayItem['icon'] {
  const lower = name.toLowerCase();
  if (lower.includes('egg')) {
    return 'egg';
  }

  if (lower.includes('pizza')) {
    return 'local-pizza';
  }

  if (lower.includes('protein') || lower.includes('shake') || lower.includes('whey')) {
    return 'fitness-center';
  }

  if (lower.includes('yogurt') || lower.includes('berry')) {
    return 'restaurant-menu';
  }

  return 'restaurant';
}

async function logToDisplayItemWithT(
  log: NutritionLog,
  t: TFunction,
  iconColors: IconColors
): Promise<FoodDataDisplayItem | null> {
  try {
    const [nutrients, displayName, food] = await Promise.all([
      log.getNutrients(),
      log.getDisplayName(),
      log.food,
    ]);
    const icon = pickIconForFood(displayName || food?.name);
    const colors = iconColors[icon] ?? iconColors.restaurant;

    return {
      id: log.id,
      logId: log.id,
      name: displayName || food?.name || t('food.manageFoodData.unknownFood'),
      calories: Math.round(nutrients.calories),
      protein: Math.round(nutrients.protein),
      carbs: Math.round(nutrients.carbs),
      fat: Math.round(nutrients.fat),
      icon,
      iconColor: colors.color,
      iconBgColor: colors.bg,
    };
  } catch (error) {
    console.error('Error converting log to display item:', error);
    return null;
  }
}

async function toEntry(
  log: NutritionLog,
  { t, iconColors }: FoodDataContext
): Promise<DataLogEntry<FoodDataDisplayItem> | null> {
  const item = await logToDisplayItemWithT(log, t, iconColors);

  return item ? { item, dateTimestamp: localDayStartFromUtcMs(log.date) } : null;
}

function fetchPage({ limit, offset, filters }: DataLogPageRequest<NutritionLogFilters>) {
  const range = resolveDateRange(filters.range);

  return NutritionService.getNutritionLogsPaginated(limit, offset, {
    mealTypes: filters.mealTypes,
    dayRange: range ? { startDayKey: range.startDayKey, endDayKey: range.endDayKey } : undefined,
  });
}

export interface UseFoodDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
  filters?: NutritionLogFilters;
}

export interface UseFoodDataLogsResult {
  dayGroups: FoodDataDayGroup[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
}

/**
 * The diary's logged foods. The name is encrypted, so the search filters the rows already loaded
 * (`searchMode: 'client'`); the meal type and date range run in the query.
 */
export function useFoodDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
  filters = EMPTY_FILTERS.nutrition_log,
}: UseFoodDataLogsParams = {}): UseFoodDataLogsResult {
  const theme = useTheme();
  const { t } = useTranslation();
  const context = useMemo<FoodDataContext>(
    () => ({
      t,
      iconColors: {
        restaurant: {
          color: theme.colors.status.brandBright,
          bg: theme.colors.status.brandBright10,
        },
        egg: { color: theme.colors.status.indigo, bg: theme.colors.status.indigo10 },
        'local-pizza': { color: theme.colors.status.warning, bg: theme.colors.status.warning10 },
        'fitness-center': {
          color: theme.colors.status.brandBright,
          bg: theme.colors.status.brandBright10,
        },
        'restaurant-menu': { color: theme.colors.status.info, bg: theme.colors.status.info10 },
      },
    }),
    [theme, t]
  );

  return usePaginatedDataLog({
    visible,
    batchSize,
    filters,
    searchQuery,
    searchMode: 'client',
    context,
    fetchPage,
    toEntry,
  });
}
