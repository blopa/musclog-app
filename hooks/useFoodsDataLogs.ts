import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import Food from '@/database/models/Food';
import { FoodService } from '@/database/services/FoodService';
import { type DataLogFiltersFor, EMPTY_FILTERS } from '@/utils/dataLogFilters';

import { BATCH_SIZE } from './paginationConstants';
import {
  type DataLogDayGroup,
  type DataLogEntry,
  type DataLogPageRequest,
  usePaginatedDataLog,
} from './usePaginatedDataLog';
import { useTheme } from './useTheme';

export type FoodLibraryDisplayItem = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  icon: string;
  iconColor: string;
  iconBgColor: string;
  isFavorite: boolean;
};

export type FoodLibraryDayGroup = DataLogDayGroup<FoodLibraryDisplayItem>;

type IconColors = Record<string, { color: string; bg: string }>;
type FoodFilters = DataLogFiltersFor<'food'>;
type FoodLibraryContext = { t: TFunction; iconColors: IconColors };

function pickIconForFoodName(name: string): string {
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

function foodToDisplayItem(
  food: Food,
  t: TFunction,
  iconColors: IconColors
): FoodLibraryDisplayItem {
  const icon = pickIconForFoodName(food.name);
  const colors = iconColors[icon] ?? iconColors.restaurant;

  return {
    id: food.id,
    name: food.name || t('food.manageFoodLibrary.unknownFood'),
    calories: Math.round(food.calories),
    protein: Math.round(food.protein),
    carbs: Math.round(food.carbs),
    fat: Math.round(food.fat),
    icon,
    iconColor: colors.color,
    iconBgColor: colors.bg,
    isFavorite: food.isFavorite,
  };
}

function toEntry(
  food: Food,
  { t, iconColors }: FoodLibraryContext
): Promise<DataLogEntry<FoodLibraryDisplayItem>> {
  return Promise.resolve({
    item: foodToDisplayItem(food, t, iconColors),
    dateTimestamp: food.createdAt,
  });
}

function fetchPage({ limit, offset, filters, search }: DataLogPageRequest<FoodFilters>) {
  return FoodService.getFoodsPaginated(limit, offset, {
    sources: filters.sources,
    favoritesOnly: filters.favoritesOnly,
    searchTerm: search,
  });
}

export interface UseFoodsDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
  filters?: FoodFilters;
}

export interface UseFoodsDataLogsResult {
  dayGroups: FoodLibraryDayGroup[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
}

/** The food library. Name search and every filter run in the query. */
export function useFoodsDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
  filters = EMPTY_FILTERS.food,
}: UseFoodsDataLogsParams = {}): UseFoodsDataLogsResult {
  const theme = useTheme();
  const { t } = useTranslation();
  const context = useMemo<FoodLibraryContext>(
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
    searchMode: 'query',
    context,
    fetchPage,
    toEntry,
  });
}
