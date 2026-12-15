import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import Food from '@/database/models/Food';
import { FoodService } from '@/database/services/FoodService';
import { localDayStartFromUtcMs } from '@/utils/calendarDate';
import { type DataLogFilterState, EMPTY_FILTERS, foodListFilters } from '@/utils/dataLogFilters';
import { type FoodLogIcon, pickFoodLogIcon } from '@/utils/foodLogIcon';

import { BATCH_SIZE } from './paginationConstants';
import { type FoodIconColors, useFoodIconColors } from './useFoodIconColors';
import {
  type DataLogDayGroup,
  type DataLogEntry,
  type DataLogPageRequest,
  usePaginatedDataLog,
  type UsePaginatedDataLogResult,
} from './usePaginatedDataLog';

export type FoodLibraryDisplayItem = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  icon: FoodLogIcon;
  iconColor: string;
  iconBgColor: string;
  isFavorite: boolean;
};

export type FoodLibraryDayGroup = DataLogDayGroup<FoodLibraryDisplayItem>;

type FoodLibraryContext = { t: TFunction; iconColors: FoodIconColors };

function readFood(food: Food): DataLogEntry<Food> {
  return { source: food, dateTimestamp: localDayStartFromUtcMs(food.createdAt) };
}

function presentFood(food: Food, { t, iconColors }: FoodLibraryContext): FoodLibraryDisplayItem {
  const icon = pickFoodLogIcon(food.name);
  const colors = iconColors[icon];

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

function fetchFoodPage({ limit, offset, query, search }: DataLogPageRequest<DataLogFilterState>) {
  return FoodService.getFoodsPaginated(limit, offset, {
    ...foodListFilters(query),
    searchTerm: search,
  });
}

export interface UseFoodsDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
  filters?: DataLogFilterState;
}

export type UseFoodsDataLogsResult = UsePaginatedDataLogResult<FoodLibraryDisplayItem>;

export function useFoodsDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
  filters = EMPTY_FILTERS.food,
}: UseFoodsDataLogsParams = {}): UseFoodsDataLogsResult {
  const { t } = useTranslation();
  const iconColors = useFoodIconColors();
  const context = useMemo<FoodLibraryContext>(() => ({ t, iconColors }), [t, iconColors]);

  return usePaginatedDataLog({
    visible,
    batchSize,
    query: filters,
    searchQuery,
    searchMode: 'query',
    context,
    fetchPage: fetchFoodPage,
    read: readFood,
    present: presentFood,
  });
}
