import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { Units } from '@/constants/settings';
import UserMetric, { type UserMetricType } from '@/database/models/UserMetric';
import { UserMetricService } from '@/database/services/UserMetricService';
import { type DataLogFiltersFor, EMPTY_FILTERS, resolveDateRange } from '@/utils/dataLogFilters';
import { metricDisplayUnit, metricValueToDisplay, storedWeightToKg } from '@/utils/unitConversion';

import { BATCH_SIZE } from './paginationConstants';
import {
  type DataLogDayGroup,
  type DataLogEntry,
  type DataLogPageRequest,
  usePaginatedDataLog,
} from './usePaginatedDataLog';
import { useSettings } from './useSettings';
import { useTheme } from './useTheme';

export type UserMetricDataDisplayItem = {
  id: string;
  name: string;
  icon: string;
  iconColor: string;
  iconBgColor: string;
  metricValue: number;
  metricUnit?: string;
};

export type UserMetricDataDayGroup = DataLogDayGroup<UserMetricDataDisplayItem>;

type IconColors = Record<string, { color: string; bg: string }>;
type UserMetricFilters = DataLogFiltersFor<'userMetric'>;
type UserMetricRequestFilters = UserMetricFilters & { metricType?: UserMetricType };
type UserMetricDataContext = { t: TFunction; iconColors: IconColors; units: Units };

const ICON_BY_TYPE: Partial<Record<UserMetricType, string>> = {
  weight: 'monitor-weight',
  daily_steps: 'directions-walk',
  body_fat: 'percent',
  height: 'straighten',
  bmi: 'trending-up',
  mood: 'mood',
  water: 'water-drop',
  supplement: 'medication',
  chest: 'straighten',
  waist: 'straighten',
  hips: 'straighten',
  arms: 'fitness-center',
  thighs: 'fitness-center',
  calves: 'fitness-center',
  neck: 'straighten',
  shoulders: 'fitness-center',
  muscle_mass: 'fitness-center',
  lean_body_mass: 'fitness-center',
  basal_metabolic_rate: 'local-fire-department',
  total_calories_burned: 'local-fire-department',
  active_calories_burned: 'local-fire-department',
  ffmi: 'trending-up',
};

function getMetricTypeLabel(type: string, t: TFunction): string {
  const key = `bodyMetrics.metrics.${type}`;
  const translated = t(key);
  if (translated === key) {
    return type.replace(/_/g, ' ');
  }

  return translated;
}

function metricToDisplayItem(
  metric: UserMetric,
  decrypted: { value: number; unit?: string },
  t: TFunction,
  iconColors: IconColors,
  units: Units
): UserMetricDataDisplayItem {
  const icon = ICON_BY_TYPE[metric.type as UserMetricType] ?? 'monitor-weight';
  const colors = iconColors[icon] ?? iconColors['monitor-weight'];

  const type = metric.type;
  let valueInMetric = decrypted.value;
  if (type === 'weight') {
    valueInMetric = storedWeightToKg(decrypted.value, decrypted.unit);
  }

  const displayValue = metricValueToDisplay(valueInMetric, type, units);
  const displayUnit = metricDisplayUnit(type, units, decrypted.unit);

  return {
    id: metric.id,
    name: getMetricTypeLabel(metric.type, t),
    icon,
    iconColor: colors.color,
    iconBgColor: colors.bg,
    metricValue: displayValue,
    metricUnit: displayUnit,
  };
}

async function toEntry(
  metric: UserMetric,
  { t, iconColors, units }: UserMetricDataContext
): Promise<DataLogEntry<UserMetricDataDisplayItem>> {
  const decrypted = await metric.getDecrypted();

  return {
    item: metricToDisplayItem(metric, decrypted, t, iconColors, units),
    dateTimestamp: decrypted.date,
  };
}

function fetchPage({ limit, offset, filters }: DataLogPageRequest<UserMetricRequestFilters>) {
  const range = resolveDateRange(filters.range);

  return UserMetricService.getMetricsHistory(
    filters.metricType,
    range ? { startDate: range.startDate, endDate: range.endDate } : undefined,
    limit,
    offset
  );
}

export interface UseUserMetricDataLogsParams {
  visible?: boolean;
  batchSize?: number;
  searchQuery?: string;
  metricType?: UserMetricType;
  filters?: UserMetricFilters;
}

export interface UseUserMetricDataLogsResult {
  dayGroups: UserMetricDataDayGroup[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
}

/**
 * Body metric entries, newest first. The metric type and date range run in the query; the search
 * matches the translated metric name, which the database does not hold, so it stays in memory.
 */
export function useUserMetricDataLogs({
  visible = true,
  batchSize = BATCH_SIZE,
  searchQuery = '',
  metricType,
  filters = EMPTY_FILTERS.userMetric,
}: UseUserMetricDataLogsParams = {}): UseUserMetricDataLogsResult {
  const theme = useTheme();
  const { t } = useTranslation();
  const { units } = useSettings();
  const context = useMemo<UserMetricDataContext>(
    () => ({
      t,
      units,
      iconColors: {
        'monitor-weight': { color: theme.colors.status.info, bg: theme.colors.status.info10 },
        percent: { color: theme.colors.status.purple, bg: theme.colors.status.purple10 },
        straighten: { color: theme.colors.accent.tertiary, bg: theme.colors.status.info10 },
        'trending-up': { color: theme.colors.accent.primary, bg: theme.colors.accent.primary10 },
        mood: { color: theme.colors.macros.fat.text, bg: theme.colors.status.amber10 },
        'water-drop': { color: theme.colors.status.info, bg: theme.colors.status.info10 },
        'fitness-center': {
          color: theme.colors.status.brandBright,
          bg: theme.colors.status.brandBright10,
        },
        'local-fire-department': {
          color: theme.colors.status.error,
          bg: theme.colors.status.error10,
        },
      },
    }),
    [theme, t, units]
  );
  const requestFilters = useMemo<UserMetricRequestFilters>(
    () => ({ ...filters, metricType }),
    [filters, metricType]
  );

  return usePaginatedDataLog({
    visible,
    batchSize,
    filters: requestFilters,
    searchQuery,
    searchMode: 'client',
    context,
    fetchPage,
    toEntry,
  });
}
