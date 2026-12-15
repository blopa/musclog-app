import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { Units } from '@/constants/settings';
import UserMetric, { type UserMetricType } from '@/database/models/UserMetric';
import { UserMetricService } from '@/database/services/UserMetricService';
import { calendarDateFromRecordDay } from '@/utils/calendarDate';
import { type DataLogFilterState, EMPTY_FILTERS, selectedDateRange } from '@/utils/dataLogFilters';
import { metricDisplayUnit, metricValueToDisplay, storedWeightToKg } from '@/utils/unitConversion';

import { BATCH_SIZE } from './paginationConstants';
import {
  type DataLogDayGroup,
  type DataLogEntry,
  type DataLogPageRequest,
  usePaginatedDataLog,
  type UsePaginatedDataLogResult,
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
type UserMetricQuery = { filters: DataLogFilterState; metricType?: UserMetricType };
type UserMetricDataContext = { t: TFunction; iconColors: IconColors; units: Units };
type UserMetricSource = {
  id: string;
  type: UserMetricType;
  valueInMetric: number;
  unit?: string;
};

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

async function readMetric(metric: UserMetric): Promise<DataLogEntry<UserMetricSource>> {
  const decrypted = await metric.getDecrypted();
  const type = metric.type as UserMetricType;
  const valueInMetric =
    type === 'weight' ? storedWeightToKg(decrypted.value, decrypted.unit) : decrypted.value;

  return {
    source: { id: metric.id, type, valueInMetric, unit: decrypted.unit },
    dateTimestamp: calendarDateFromRecordDay(decrypted.date, metric.timezone).getTime(),
  };
}

function presentMetric(
  source: UserMetricSource,
  { t, iconColors, units }: UserMetricDataContext
): UserMetricDataDisplayItem {
  const icon = ICON_BY_TYPE[source.type] ?? 'monitor-weight';
  const colors = iconColors[icon] ?? iconColors['monitor-weight'];

  return {
    id: source.id,
    name: getMetricTypeLabel(source.type, t),
    icon,
    iconColor: colors.color,
    iconBgColor: colors.bg,
    metricValue: metricValueToDisplay(source.valueInMetric, source.type, units),
    metricUnit: metricDisplayUnit(source.type, units, source.unit),
  };
}

function fetchPage({ limit, offset, query }: DataLogPageRequest<UserMetricQuery>) {
  const range = selectedDateRange(query.filters);

  return UserMetricService.getMetricsHistory(
    query.metricType,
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
  filters?: DataLogFilterState;
}

export type UseUserMetricDataLogsResult = UsePaginatedDataLogResult<UserMetricDataDisplayItem>;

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
  const query = useMemo<UserMetricQuery>(() => ({ filters, metricType }), [filters, metricType]);

  return usePaginatedDataLog({
    visible,
    batchSize,
    query,
    searchQuery,
    searchMode: 'client',
    context,
    fetchPage,
    read: readMetric,
    present: presentMetric,
  });
}
