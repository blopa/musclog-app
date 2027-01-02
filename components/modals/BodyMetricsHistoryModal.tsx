import { format } from 'date-fns';
import { Calendar, Clock, SlidersHorizontal } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { HeaderCreateButton } from 'platework/src/components/HeaderCreateButton';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { SkeletonLoader } from 'platework/src/components/SkeletonLoader';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { SkinPressable, useSkinInk } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';

import { HistoryBodyMetricCard } from '@/components/cards/HistoryBodyMetricCard';
import { LineChart } from '@/components/charts/LineChart';
import { LoadableContent } from '@/components/LoadableContent';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import type { UserMetricWithDecrypted } from '@/hooks/useUserMetrics';
import { useUserMetrics } from '@/hooks/useUserMetrics';
import { MetricType as AppMetricType } from '@/services/healthDataTransform';
import { hasTimeOfDay } from '@/utils/calendarDate';
import { getXAxisLabels } from '@/utils/chartUtils';
import { formatMetricEntryDate } from '@/utils/formatDateLabels';
import {
  DEFAULT_HISTORY_PERIOD,
  HISTORY_PERIODS,
  type HistoryPeriod,
  historyPeriodLabel,
  historyPeriodRange,
  isHistoryPeriod,
} from '@/utils/historyPeriod';
import { inBackground } from '@/utils/inBackground';
import { oldestFirst } from '@/utils/oldestFirst';
import { kgToDisplay, storedHeightToCm, storedWeightToKg } from '@/utils/unitConversion';

import AddUserMetricEntryModal from './AddUserMetricEntryModal';
import type { BodyMetricsHistoryFilters } from './BodyMetricsHistoryFilterMenu';
import { BodyMetricsHistoryFilterMenu, DEFAULT_FILTERS } from './BodyMetricsHistoryFilterMenu';
import { FullScreenModal } from './FullScreenModal';

type UiMetricType = 'weight' | 'bodyFat' | 'bmi' | 'ffmi';
const EMPTY_ENTRIES: HistoryEntry[] = [];

type HistoryEntry = {
  id: string;
  date: string;
  value: string;
  change: string | null;
  changeType: 'up' | 'down' | null;
  note: string;
  icon: typeof Calendar | typeof Clock;
  iconColor: string;
  iconBg: string;
  opacity?: number;
  isBaseline?: boolean;
};

type MetricData = {
  current: string;
  unit: string;
  label: string;
};

type BodyMetricsHistoryModalProps = {
  visible: boolean;
  onClose: () => void;
};

type LatestEntry = {
  value: number;
  unit?: string | null;
  date: number;
};

function PeriodPicker({
  value,
  onChange,
}: {
  value: HistoryPeriod;
  onChange: (period: HistoryPeriod) => void;
}) {
  const { t } = useTranslation();
  const periodOptions = useMemo(
    () =>
      HISTORY_PERIODS.map((period) => ({ label: historyPeriodLabel(period, t), value: period })),
    [t]
  );

  return (
    <SegmentedControl
      options={periodOptions}
      value={value}
      onValueChange={(next) => {
        if (isHistoryPeriod(next)) {
          onChange(next);
        }
      }}
      variant="pill"
    />
  );
}

function mapUiMetricToAppMetric(metric: UiMetricType): AppMetricType {
  switch (metric) {
    case 'weight':
      return AppMetricType.WEIGHT;
    case 'bodyFat':
      return AppMetricType.BODY_FAT;
    case 'bmi':
    case 'ffmi':
      return AppMetricType.WEIGHT;
  }
}

async function readLatestEntry(metric: UiMetricType): Promise<LatestEntry | null> {
  const latest = await UserMetricService.getLatest(mapUiMetricToAppMetric(metric));
  if (!latest) {
    return null;
  }

  const dec = await latest.getDecrypted();
  return { value: dec.value, unit: dec.unit, date: dec.date };
}

export default function BodyMetricsHistoryModal({
  visible,
  onClose,
}: BodyMetricsHistoryModalProps) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const displayFont = useDisplayFont();
  const primaryInk = useSkinInk('primary');
  const { t } = useTranslation();
  const { describeSeries } = useChartSummary();
  const dateFnsLocale = useDateFnsLocale();
  const { units } = useSettings();
  const { formatDecimal, formatInteger } = useFormatAppNumber();
  const [selectedMetric, setSelectedMetric] = useState<UiMetricType>('weight');
  const [selectedPeriod, setSelectedPeriod] = useState<HistoryPeriod>(DEFAULT_HISTORY_PERIOD);
  const [isAddMetricVisible, setIsAddMetricVisible] = useSubModalVisibility(visible);
  const [isFilterMenuVisible, setIsFilterMenuVisible] = useSubModalVisibility(visible);
  const [activeFilters, setActiveFilters] = useState<BodyMetricsHistoryFilters>(DEFAULT_FILTERS);
  const [isScrollEnabled, setIsScrollEnabled] = useState(true);

  const isFilterActive =
    activeFilters.sortOrder !== DEFAULT_FILTERS.sortOrder ||
    activeFilters.trend !== DEFAULT_FILTERS.trend;
  const filterInk = isFilterActive
    ? (primaryInk ?? theme.colors.text.primary)
    : theme.colors.text.primary;

  const metricOptions = [
    { label: t('bodyMetrics.metrics.weight'), value: 'weight' },
    { label: t('bodyMetrics.metrics.bodyFat'), value: 'bodyFat' },
    { label: t('bodyMetrics.metrics.bmi'), value: 'bmi' },
    { label: t('bodyMetrics.metrics.ffmi'), value: 'ffmi' },
  ];

  const [latestHeightCm, setLatestHeightCm] = useState<number | null>(null);
  const [latestBodyFatPct, setLatestBodyFatPct] = useState<number | null>(null);

  useEffect(() => {
    if (selectedMetric !== 'bmi' && selectedMetric !== 'ffmi') {
      return;
    }

    inBackground(
      UserMetricService.getLatest('height').then(async (m) => {
        if (!m) {
          setLatestHeightCm(null);
          return;
        }

        const dec = await m.getDecrypted();
        setLatestHeightCm(storedHeightToCm(dec.value, dec.unit));
      }),
      'BodyMetricsHistoryModal.UserMetricService.getLatest'
    );

    if (selectedMetric === 'ffmi') {
      inBackground(
        UserMetricService.getLatest('body_fat').then(async (m) => {
          if (!m) {
            setLatestBodyFatPct(null);
            return;
          }

          const dec = await m.getDecrypted();
          setLatestBodyFatPct(dec.value);
        }),
        'BodyMetricsHistoryModal.UserMetricService.getLatest'
      );
    }
  }, [selectedMetric]);

  const dateRange = useMemo(() => historyPeriodRange(selectedPeriod), [selectedPeriod]);

  const {
    metrics: paginatedMetrics,
    isLoading,
    isLoadingMore,
    hasMore,
    loadMore,
  } = useUserMetrics({
    mode: 'history',
    metricType: mapUiMetricToAppMetric(selectedMetric),
    dateRange,
    initialLimit: 5,
    batchSize: 5,
    enableReactivity: true,
    visible,
  });

  const { metrics: allMetricsForChart } = useUserMetrics({
    mode: 'history',
    metricType: mapUiMetricToAppMetric(selectedMetric),
    dateRange,
    getAll: true,
    enableReactivity: true,
    visible,
  });

  const isWindowEmpty = !isLoading && (!paginatedMetrics || paginatedMetrics.length === 0);
  const showEmptyPeriodTitle = isWindowEmpty && selectedPeriod !== 'ALL';
  const needsLatestEntry = visible && showEmptyPeriodTitle;
  const latestEntry = useKeyedAsync(
    needsLatestEntry ? selectedMetric : null,
    readLatestEntry,
    null,
    { scope: 'BodyMetricsHistoryModal.latestEntry' }
  ).value;

  const getMetricUnit = useCallback(
    (type: UiMetricType): string => {
      switch (type) {
        case 'weight':
          return units === 'imperial' ? 'lbs' : 'kg';
        case 'bodyFat':
          return '%';
        case 'bmi':
        case 'ffmi':
          return '';
        default:
          return '';
      }
    },
    [units]
  );

  const getMetricLabel = useCallback(
    (type: UiMetricType): string => {
      return t(`bodyMetrics.metrics.${type}`);
    },
    [t]
  );

  const getDisplayValue = useCallback(
    (value: number, storedUnit?: string | null): number | null => {
      if (selectedMetric === 'weight') {
        return kgToDisplay(storedWeightToKg(value, storedUnit), units);
      }

      if (selectedMetric === 'bmi' || selectedMetric === 'ffmi') {
        if (!latestHeightCm || latestHeightCm <= 0) {
          return null;
        }

        const weightKg = storedWeightToKg(value, storedUnit);
        const heightM = latestHeightCm / 100;

        if (selectedMetric === 'bmi') {
          return weightKg / (heightM * heightM);
        }

        if (latestBodyFatPct === null) {
          return null;
        }

        const fatFreeMassKg = weightKg * (1 - latestBodyFatPct / 100);
        return fatFreeMassKg / (heightM * heightM);
      }

      return value;
    },
    [selectedMetric, units, latestHeightCm, latestBodyFatPct]
  );

  const processMetricsToEntries = useCallback(
    (metrics: UserMetricWithDecrypted[], unit: string): HistoryEntry[] => {
      const entries: HistoryEntry[] = [];
      metrics.forEach((item, index) => {
        const metric = item.metric;
        const d = item.decrypted;
        const displayValue = getDisplayValue(d.value, d.unit);
        if (displayValue === null) {
          return;
        }

        const previous = index < metrics.length - 1 ? metrics[index + 1] : null;
        let change: string | null = null;
        let changeType: 'up' | 'down' | null = null;

        if (previous) {
          const prevDisplay = getDisplayValue(previous.decrypted.value, previous.decrypted.unit);
          if (prevDisplay !== null) {
            const diff = displayValue - prevDisplay;
            const absDiff = Math.abs(diff);
            if (absDiff > 0.01) {
              changeType = diff > 0 ? 'up' : 'down';
              const sign = diff > 0 ? '+' : '';
              const decPlaces = selectedMetric === 'weight' || selectedMetric === 'bodyFat' ? 1 : 2;
              change = `${sign}${formatDecimal(absDiff, decPlaces)}${unit ? ` ${unit}` : ''}`;
            }
          }
        }

        const decPlaces = selectedMetric === 'weight' || selectedMetric === 'bodyFat' ? 1 : 2;
        const valueStr = `${displayValue % 1 === 0 ? formatInteger(displayValue, { useGrouping: false }) : formatDecimal(displayValue, decPlaces)}${unit ? ` ${unit}` : ''}`;

        let note = '';
        if (index === metrics.length - 1) {
          note = t('bodyMetrics.history.notes.baseline');
        } else if (!change) {
          note = t('bodyMetrics.history.notes.noChange');
        } else {
          note =
            changeType === 'down'
              ? t('bodyMetrics.history.notes.decreased')
              : t('bodyMetrics.history.notes.increased');
        }

        entries.push({
          id: metric.id,
          date: formatMetricEntryDate(
            d.date,
            t,
            dateFnsLocale,
            hasTimeOfDay(d.date, metric.timezone)
          ),
          value: valueStr,
          change,
          changeType,
          note,
          icon: index === 0 ? Calendar : Calendar,
          iconColor: index === 0 ? theme.colors.text.primary : theme.colors.text.secondary,
          iconBg: index === 0 ? theme.colors.status.indigo : theme.colors.border.light,
          opacity: index === metrics.length - 1 ? 0.7 : 1,
          isBaseline: index === metrics.length - 1,
        });
      });

      return entries;
    },
    [
      selectedMetric,
      t,
      dateFnsLocale,
      theme.colors.border.light,
      theme.colors.status.indigo,
      theme.colors.text.primary,
      theme.colors.text.secondary,
      getDisplayValue,
      formatDecimal,
      formatInteger,
    ]
  );

  const historyEntries = useMemo(() => {
    if (!paginatedMetrics || paginatedMetrics.length === 0) {
      return [];
    }

    const unit = getMetricUnit(selectedMetric);
    const entries = processMetricsToEntries(paginatedMetrics, unit);

    const trendFiltered =
      activeFilters.trend === 'all'
        ? entries
        : entries.filter((e) => {
            if (activeFilters.trend === 'increased') {
              return e.changeType === 'up';
            }

            if (activeFilters.trend === 'decreased') {
              return e.changeType === 'down';
            }

            return e.changeType === null;
          });

    if (activeFilters.sortOrder === 'oldestFirst') {
      return [...trendFiltered].reverse();
    }

    return trendFiltered;
  }, [paginatedMetrics, selectedMetric, getMetricUnit, processMetricsToEntries, activeFilters]);

  const currentMetric = useMemo<MetricData | null>(() => {
    if (!paginatedMetrics || paginatedMetrics.length === 0) {
      return null;
    }

    const latest = paginatedMetrics[0];
    const d = latest.decrypted;
    const displayVal = getDisplayValue(d.value, d.unit);
    if (displayVal === null) {
      return null;
    }

    const unit = getMetricUnit(selectedMetric);

    const decPlaces = selectedMetric === 'weight' || selectedMetric === 'bodyFat' ? 1 : 2;
    return {
      current:
        displayVal % 1 === 0
          ? formatInteger(displayVal, { useGrouping: false })
          : formatDecimal(displayVal, decPlaces),
      unit,
      label: getMetricLabel(selectedMetric),
    };
  }, [
    paginatedMetrics,
    selectedMetric,
    getMetricUnit,
    getMetricLabel,
    getDisplayValue,
    formatDecimal,
    formatInteger,
  ]);

  const lastEntryHint = useMemo(() => {
    if (!needsLatestEntry || !latestEntry) {
      return null;
    }

    const date = format(new Date(latestEntry.date), 'PP', { locale: dateFnsLocale });
    const displayValue = getDisplayValue(latestEntry.value, latestEntry.unit);
    if (displayValue === null) {
      return t('bodyMetrics.emptyPeriod.lastEntryDateOnly', { date });
    }

    const unit = getMetricUnit(selectedMetric);
    const value = `${formatDecimal(displayValue, selectedMetric === 'weight' || selectedMetric === 'bodyFat' ? 1 : 2)}${unit ? ` ${unit}` : ''}`;

    return t('bodyMetrics.emptyPeriod.lastEntry', { value, date });
  }, [
    needsLatestEntry,
    latestEntry,
    selectedMetric,
    dateFnsLocale,
    getDisplayValue,
    getMetricUnit,
    formatDecimal,
    t,
  ]);

  const normalizeChartValue = useCallback(
    (metric: UserMetricWithDecrypted): number => {
      if (selectedMetric === 'weight' || selectedMetric === 'bmi' || selectedMetric === 'ffmi') {
        return storedWeightToKg(metric.decrypted.value, metric.decrypted.unit);
      }

      return metric.decrypted.value;
    },
    [selectedMetric]
  );

  const chartData = useMemo(() => {
    if (!allMetricsForChart || allMetricsForChart.length === 0) {
      return [];
    }

    const sortedMetrics = oldestFirst(allMetricsForChart, (metric) => metric.decrypted.date);

    const normalizedValues = sortedMetrics.map(normalizeChartValue);
    const minValue = Math.min(...normalizedValues);
    const maxValue = Math.max(...normalizedValues);
    const range = maxValue - minValue || 1;
    const padding = range * 0.1;

    return sortedMetrics.map((metric, index) => {
      const val = normalizedValues[index];
      const normalizedY = ((val - minValue + padding) / (range + padding * 2)) * 150;
      const normalizedX =
        sortedMetrics.length === 1 ? 200 : (index / (sortedMetrics.length - 1)) * 400;
      return { x: normalizedX, y: Math.max(0, Math.min(150, normalizedY)) };
    });
  }, [allMetricsForChart, normalizeChartValue]);

  const yAxisLabels = useMemo(() => {
    if (!allMetricsForChart || allMetricsForChart.length === 0) {
      return [];
    }

    const normalizedValues = allMetricsForChart.map(normalizeChartValue);
    const minStored = Math.min(...normalizedValues);
    const maxStored = Math.max(...normalizedValues);
    const rawRange = maxStored - minStored;
    const range = rawRange || 1;
    const padding = range * 0.1;

    const toDomainY = (v: number) =>
      Math.max(0, Math.min(150, ((v - minStored + padding) / (range + padding * 2)) * 150));

    const normalizedUnit =
      selectedMetric === 'weight' || selectedMetric === 'bmi' || selectedMetric === 'ffmi'
        ? 'kg'
        : undefined;
    const minDisplay = getDisplayValue(minStored, normalizedUnit);
    const maxDisplay = getDisplayValue(maxStored, normalizedUnit);
    if (minDisplay === null || maxDisplay === null) {
      return [];
    }

    const midDisplay = (minDisplay + maxDisplay) / 2;

    const unit = getMetricUnit(selectedMetric);
    const decimals = 1;
    const fmt = (v: number) => {
      const s = formatDecimal(v, decimals);
      return unit ? `${s} ${unit}` : s;
    };

    if (rawRange < 0.01) {
      return [{ label: fmt(maxDisplay), yDomainValue: toDomainY(maxStored) }];
    }

    return [
      { label: fmt(maxDisplay), yDomainValue: toDomainY(maxStored) },
      { label: fmt(midDisplay), yDomainValue: toDomainY((minStored + maxStored) / 2) },
      { label: fmt(minDisplay), yDomainValue: toDomainY(minStored) },
    ];
  }, [
    allMetricsForChart,
    selectedMetric,
    normalizeChartValue,
    getDisplayValue,
    getMetricUnit,
    formatDecimal,
  ]);

  const chartSummary = describeSeries([
    {
      values: oldestFirst(allMetricsForChart ?? [], (metric) => metric.decrypted.date).map(
        (metric) =>
          getDisplayValue(
            normalizeChartValue(metric),
            ['weight', 'bmi', 'ffmi'].includes(selectedMetric) ? 'kg' : undefined
          ) ?? Number.NaN
      ),
      format: (value) =>
        [formatDecimal(value, 1), getMetricUnit(selectedMetric)].filter(Boolean).join(' '),
    },
  ]);

  const xAxisLabels = useMemo(() => {
    if (!allMetricsForChart || allMetricsForChart.length === 0) {
      return [];
    }

    const sorted = oldestFirst(allMetricsForChart, (metric) => metric.decrypted.date);
    return getXAxisLabels(
      sorted.map((m) => ({ x: m.decrypted.date })),
      (x) => format(x, 'MMM d', { locale: dateFnsLocale }),
      dateFnsLocale
    );
  }, [allMetricsForChart, dateFnsLocale]);

  const handleNewMetric = () => {
    setIsAddMetricVisible(true);
  };

  const keyExtractor = useCallback((entry: HistoryEntry) => entry.id, []);

  const renderEntry = useCallback(
    ({ item, index }: { item: HistoryEntry; index: number }) => (
      <View className="mb-3 px-4">
        <HistoryBodyMetricCard entry={item} index={index} />
      </View>
    ),
    []
  );

  const handleEndReached = useCallback(() => {
    if (hasMore && !isLoadingMore && !isLoading) {
      inBackground(loadMore(), 'BodyMetricsHistoryModal.loadMore');
    }
  }, [hasMore, isLoadingMore, isLoading, loadMore]);

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('bodyMetrics.header.title')}
      headerRight={
        <HeaderCreateButton label={t('bodyMetrics.header.newMetric')} onPress={handleNewMetric} />
      }
      scrollable={false}
    >
      <FlatList
        className="flex-1"
        showsVerticalScrollIndicator={false}
        scrollEnabled={isScrollEnabled}
        data={isLoading ? EMPTY_ENTRIES : historyEntries}
        keyExtractor={keyExtractor}
        renderItem={renderEntry}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          isLoading ? (
            <View className="mb-3 px-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <View key={i} className="mb-3">
                  <GenericCard variant="flat">
                    <View className="flex-row items-center justify-between p-5">
                      <View className="flex-1 flex-row items-center gap-4">
                        <SkeletonLoader
                          width={theme.size['10']}
                          height={theme.size['10']}
                          borderRadius={theme.borderRadius.full}
                        />
                        <View className="flex-1 gap-2">
                          <SkeletonLoader width="60%" height={theme.size['3']} />
                          <SkeletonLoader width="40%" height={theme.size['5']} />
                        </View>
                      </View>
                      <SkeletonLoader
                        width={theme.size['16']}
                        height={theme.size['6']}
                        borderRadius={theme.borderRadius.full}
                      />
                    </View>
                  </GenericCard>
                </View>
              ))}
            </View>
          ) : (
            <Text className="px-4 py-4 text-center text-text-secondary">
              {showEmptyPeriodTitle
                ? t('bodyMetrics.emptyPeriod.title')
                : t('bodyMetrics.noHistoryDataAvailable')}
            </Text>
          )
        }
        ListFooterComponent={
          <View className="h-24 items-center justify-start pt-4">
            {isLoadingMore ? <ActivityIndicator color={theme.colors.accent.primary} /> : null}
          </View>
        }
        ListHeaderComponent={
          <View className="mt-2 px-4">
            <View className="mb-6">
              <SegmentedControl
                options={metricOptions}
                value={selectedMetric}
                onValueChange={(value) => setSelectedMetric(value as UiMetricType)}
                variant="elevated"
              />
            </View>

            <View className="mb-6">
              <LoadableContent
                isLoading={isLoading}
                loading={
                  <GenericCard variant="flat">
                    <View className="p-5">
                      <View className="mb-6 flex-row items-center justify-between">
                        <View className="flex-1 gap-2">
                          <SkeletonLoader width={theme.size['24']} height={theme.size['3']} />
                          <View className="flex-row items-baseline gap-2">
                            <SkeletonLoader width={theme.size['20']} height={theme.size['8']} />
                            <SkeletonLoader width={theme.size['8']} height={theme.size['5']} />
                          </View>
                        </View>
                        <View
                          className="flex-row gap-1 rounded-control p-1"
                          style={{ backgroundColor: theme.colors.background.raised50 }}
                        >
                          <SkeletonLoader
                            width={theme.size['12']}
                            height={theme.size['6']}
                            borderRadius={theme.borderRadius.md}
                          />
                          <SkeletonLoader
                            width={theme.size['12']}
                            height={theme.size['6']}
                            borderRadius={theme.borderRadius.md}
                          />
                          <SkeletonLoader
                            width={theme.size['12']}
                            height={theme.size['6']}
                            borderRadius={theme.borderRadius.md}
                          />
                        </View>
                      </View>
                      <SkeletonLoader
                        width="100%"
                        height={theme.size['40']}
                        borderRadius={theme.borderRadius.lg}
                      />
                    </View>
                  </GenericCard>
                }
                content={currentMetric ?? null}
                empty={
                  <GenericCard variant="flat">
                    <View className="gap-4 p-5">
                      <View className="flex-row justify-end">
                        <PeriodPicker value={selectedPeriod} onChange={setSelectedPeriod} />
                      </View>
                      <View className="items-center gap-3 pb-2">
                        <Text className="text-center text-text-secondary">
                          {showEmptyPeriodTitle
                            ? t('bodyMetrics.emptyPeriod.title')
                            : t('bodyMetrics.noDataAvailable')}
                        </Text>
                        {lastEntryHint ? (
                          <>
                            <Text className="text-center text-sm text-text-tertiary">
                              {lastEntryHint}
                            </Text>
                            <Button
                              label={t('common.showAllTime')}
                              onPress={() => setSelectedPeriod('ALL')}
                              variant="secondary"
                              size="sm"
                            />
                          </>
                        ) : null}
                      </View>
                    </View>
                  </GenericCard>
                }
              >
                {(metric) => (
                  <GenericCard variant="flat">
                    <View className="p-5">
                      <View className="mb-6 flex-row flex-wrap items-center justify-between gap-3">
                        <View className="min-w-0 shrink">
                          <Text className="mb-1 text-xs font-medium text-text-secondary">
                            {`${t('bodyMetrics.current.label')} ${metric.label}`}
                          </Text>
                          <View className="flex-row items-baseline gap-1">
                            <Text
                              className="text-3xl font-bold tabular-nums text-text-primary"
                              style={displayFont}
                            >
                              {metric.current}
                            </Text>
                            {metric.unit && metric.unit.length > 0 ? (
                              <Text
                                className="ml-1 text-lg font-medium text-text-tertiary"
                                style={displayFont}
                              >
                                {metric.unit}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                        <PeriodPicker value={selectedPeriod} onChange={setSelectedPeriod} />
                      </View>

                      <LineChart
                        accessibilityLabel={chartSummary}
                        data={chartData}
                        xAxisLabels={xAxisLabels}
                        yAxisLabels={yAxisLabels}
                        onInteractionStart={() => setIsScrollEnabled(false)}
                        onInteractionEnd={() => setIsScrollEnabled(true)}
                      />
                    </View>
                  </GenericCard>
                )}
              </LoadableContent>
            </View>

            <View className="mb-6">
              <View className="mb-4 flex-row items-center justify-between px-1">
                <SectionLabel size="question" textStyle={plated ? displayFont : undefined}>
                  {t('bodyMetrics.history.title')}
                </SectionLabel>
                {plated ? (
                  <SkinPressable
                    accessibilityRole="button"
                    tone={isFilterActive ? 'primary' : 'neutral'}
                    onPress={() => setIsFilterMenuVisible(true)}
                    className="flex-row items-center gap-1.5 rounded-control px-3 py-1.5"
                  >
                    <SlidersHorizontal size={theme.iconSize.sm} color={filterInk} />
                    <Text
                      className="text-xs font-semibold"
                      style={[displayFont, { color: filterInk }]}
                    >
                      {t('bodyMetrics.history.filter')}
                    </Text>
                  </SkinPressable>
                ) : (
                  <Pressable
                    className="flex-row items-center gap-1"
                    accessibilityRole="button"
                    onPress={() => setIsFilterMenuVisible(true)}
                  >
                    <SlidersHorizontal
                      size={theme.iconSize.sm}
                      color={
                        isFilterActive ? theme.colors.accent.primary : theme.colors.text.tertiary
                      }
                    />
                    <Text
                      className="text-xs font-semibold"
                      style={{
                        color: isFilterActive
                          ? theme.colors.accent.primary
                          : theme.colors.text.tertiary,
                      }}
                    >
                      {t('bodyMetrics.history.filter')}
                    </Text>
                    {isFilterActive ? (
                      <View
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: theme.colors.accent.primary }}
                      />
                    ) : null}
                  </Pressable>
                )}
              </View>
            </View>
          </View>
        }
      />
      <AddUserMetricEntryModal
        visible={isAddMetricVisible}
        onClose={() => setIsAddMetricVisible(false)}
      />
      <BodyMetricsHistoryFilterMenu
        visible={isFilterMenuVisible}
        onClose={() => setIsFilterMenuVisible(false)}
        onApplyFilters={setActiveFilters}
        onClearFilters={() => setActiveFilters(DEFAULT_FILTERS)}
        initialFilters={activeFilters}
      />
    </FullScreenModal>
  );
}
