import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import NutritionLog from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { calendarDateFromRecordDay } from '@/utils/calendarDate';
import {
  type DataLogFilterState,
  EMPTY_FILTERS,
  nutritionLogListFilters,
} from '@/utils/dataLogFilters';
import { type FoodLogIcon, pickFoodLogIcon } from '@/utils/foodLogIcon';
import { handleError } from '@/utils/handleError';

import { BATCH_SIZE } from './paginationConstants';
import { type FoodIconColors, useFoodIconColors } from './useFoodIconColors';
import {
  type DataLogDayGroup,
  type DataLogEntry,
  type DataLogPageRequest,
  usePaginatedDataLog,
  type UsePaginatedDataLogResult,
} from './usePaginatedDataLog';

export type FoodDataDisplayItem = {
  id: string;
  logId: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  icon: FoodLogIcon;
  iconColor: string;
  iconBgColor: string;
};

export type FoodDataDayGroup = DataLogDayGroup<FoodDataDisplayItem>;

type FoodDataSource = {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

type FoodDataContext = { t: TFunction; iconColors: FoodIconColors };

async function readLog(log: NutritionLog): Promise<DataLogEntry<FoodDataSource> | null> {
  try {
    const [nutrients, displayName, food] = await Promise.all([
      log.getNutrients(),
      log.getDisplayName(),
      log.food,
    ]);

    return {
      source: {
        id: log.id,
        name: displayName || food?.name || '',
        calories: Math.round(nutrients.calories),
        protein: Math.round(nutrients.protein),
        carbs: Math.round(nutrients.carbs),
        fat: Math.round(nutrients.fat),
      },
      dateTimestamp: calendarDateFromRecordDay(log.date, log.timezone).getTime(),
    };
  } catch (error) {
    handleError(error, 'useFoodDataLogs.read', { showSnackbar: false });
    return null;
  }
}

function presentLog(
  source: FoodDataSource,
  { t, iconColors }: FoodDataContext
): FoodDataDisplayItem {
  const icon = pickFoodLogIcon(source.name);
  const colors = iconColors[icon];

  return {
    id: source.id,
    logId: source.id,
    name: source.name || t('food.manageFoodData.unknownFood'),
    calories: source.calories,
    protein: source.protein,
    carbs: source.carbs,
    fat: source.fat,
    icon,
    iconColor: colors.color,
    iconBgColor: colors.bg,
  };
}

function fetchLogPage({ limit, offset, query }: DataLogPageRequest<DataLogFilterState>) {
  return NutritionService.getNutritionLogsPaginated(limit, offset, nutritionLogListFilters(query));
}

export interface UseFoodDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
  filters?: DataLogFilterState;
}

export type UseFoodDataLogsResult = UsePaginatedDataLogResult<FoodDataDisplayItem>;

export function useFoodDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
  filters = EMPTY_FILTERS.nutrition_log,
}: UseFoodDataLogsParams = {}): UseFoodDataLogsResult {
  const { t } = useTranslation();
  const iconColors = useFoodIconColors();
  const context = useMemo<FoodDataContext>(() => ({ t, iconColors }), [t, iconColors]);

  return usePaginatedDataLog({
    visible,
    batchSize,
    query: filters,
    searchQuery,
    searchMode: 'client',
    context,
    fetchPage: fetchLogPage,
    read: readLog,
    present: presentLog,
  });
}
