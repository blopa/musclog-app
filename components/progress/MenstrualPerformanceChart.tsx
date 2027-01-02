import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { MultipleLinesChart } from '@/components/charts/MultipleLinesChart';
import { useAppLock } from '@/context/AppLockContext';
import { CycleBandPoint, TimeAggregation } from '@/database/services/ProgressService';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatUtcNormalizedDayIntl } from '@/utils/calendarDate';
import { getXAxisLabels } from '@/utils/chartUtils';
import { type PeriodBand } from '@/utils/cycle/periodBands';

import { ChartPeriodToggle, useTimeAggregationOptions } from './ChartPeriodToggle';
import { ProgressChartSection } from './ProgressChartSection';

interface MenstrualPerformanceChartProps {
  allData: Record<TimeAggregation, CycleBandPoint[]>;
}

export function MenstrualPerformanceChart({ allData }: MenstrualPerformanceChartProps) {
  const { t, i18n } = useTranslation();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { describeSeries } = useChartSummary();
  const theme = useTheme();
  const [aggregation, setAggregation] = useState<TimeAggregation>('daily');
  const timeOptions = useTimeAggregationOptions();
  const { isLocked } = useAppLock();
  const data = (allData && allData[aggregation]) || [];
  const getBandColor = (band: PeriodBand) => {
    if (band === 'period') {
      return theme.colors.accent.primary;
    }

    if (band === 'before') {
      return theme.colors.accent.tertiary;
    }

    return theme.colors.text.tertiary;
  };

  if (isLocked('cycle')) {
    return null;
  }

  if (!data || data.length === 0) {
    return (
      <ProgressChartSection title={t('progress.correlationView.menstrualPerformance')}>
        <ChartPeriodToggle options={timeOptions} value={aggregation} onChange={setAggregation} />
        <View className="items-center justify-center py-10">
          <Text className="text-sm text-text-tertiary">{t('progress.noDataAvailable')}</Text>
        </View>
      </ProgressChartSection>
    );
  }

  const xAxisLabels = getXAxisLabels(
    data.map((d) => ({ x: d.date })),
    (x) => formatUtcNormalizedDayIntl(x, i18n.language)
  );
  const series = [
    {
      key: 'workoutScore' as const,
      label: t('progress.workoutScore'),
      color: theme.colors.accent.primary,
    },
    {
      key: 'energyLevel' as const,
      label: t('progress.energyLevel'),
      color: theme.colors.macros.fat.bg,
    },
    { key: 'weight' as const, label: t('progress.weight'), color: theme.colors.macros.protein.bg },
  ];

  const chartData = data.map((d) => ({
    x: d.date,
    workoutScore: d.workoutScore * 10,
    energyLevel: d.energyLevel * 10,
    weight: d.weight,
  }));
  const plottedValues = chartData.flatMap((d) => [d.workoutScore, d.energyLevel, d.weight]);
  const yDomain: [number, number] = [
    Math.min(0, ...plottedValues),
    Math.ceil(Math.max(...plottedValues, 1) * 1.1),
  ];

  return (
    <ProgressChartSection title={t('progress.correlationView.menstrualPerformance')}>
      <ChartPeriodToggle options={timeOptions} value={aggregation} onChange={setAggregation} />
      <View>
        <MultipleLinesChart
          accessibilityLabel={describeSeries(
            series.map(({ key, label }) => ({
              label,
              values: data.map((d) => d[key]),
              format: (value) => formatRoundedDecimal(value, 1),
            }))
          )}
          data={chartData}
          series={series}
          height={250}
          xAxisLabels={xAxisLabels}
          yDomain={yDomain}
        />
        <View className="mt-4 flex-row justify-around px-2">
          {(['period', 'before', 'other'] as PeriodBand[]).map((band) => {
            if (!data.some((dp) => dp.band === band)) {
              return null;
            }

            return (
              <View key={band} className="items-center">
                <Text className="text-xs text-text-tertiary">
                  {t(`progress.cycleBand.${band}`)}
                </Text>
                <View
                  style={{
                    width: 20,
                    height: 4,
                    backgroundColor: getBandColor(band),
                    borderRadius: 2,
                    marginTop: 2,
                  }}
                />
              </View>
            );
          })}
        </View>
      </View>
    </ProgressChartSection>
  );
}
