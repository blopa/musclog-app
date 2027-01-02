import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { StackedBarLineChart } from '@/components/charts/StackedBarLineChart';
import { MoodMacrosPoint, TimeAggregation } from '@/database/services/ProgressService';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatUtcNormalizedDayIntl } from '@/utils/calendarDate';
import { getXAxisLabels } from '@/utils/chartUtils';

import { ChartPeriodToggle, useTimeAggregationOptions } from './ChartPeriodToggle';
import { ProgressChartSection } from './ProgressChartSection';

interface MoodMacrosChartProps {
  allData: Record<TimeAggregation, MoodMacrosPoint[]>;
}

export function MoodMacrosChart({ allData }: MoodMacrosChartProps) {
  const { t, i18n } = useTranslation();
  const { describeSeries } = useChartSummary();
  const theme = useTheme();
  const { formatDecimal, formatInteger } = useFormatAppNumber();
  const moodLabels = [
    t('progress.mood.poor'),
    t('progress.mood.low'),
    t('progress.mood.okay'),
    t('progress.mood.good'),
    t('progress.mood.great'),
  ];
  const [aggregation, setAggregation] = useState<TimeAggregation>('daily');
  const timeOptions = useTimeAggregationOptions();
  const data = (allData && allData[aggregation]) || [];

  const aggregationToggle = (
    <ChartPeriodToggle options={timeOptions} value={aggregation} onChange={setAggregation} />
  );

  if (!data || data.length === 0) {
    return (
      <ProgressChartSection title={t('progress.correlationView.moodMacros')}>
        {aggregationToggle}
        <View className="items-center justify-center py-10">
          <Text className="text-sm text-text-tertiary">{t('progress.noDataAvailable')}</Text>
        </View>
      </ProgressChartSection>
    );
  }

  const maxTotal = Math.max(...data.map((d) => d.protein + d.carbs + d.fat), 1);

  const chartData = data.map((d, i) => ({
    x: i,
    segments: [d.protein, d.carbs, d.fat] as [number, number, number],
    lineValue: d.mood,
  }));

  const xAxisLabels = getXAxisLabels(
    data.map((d) => ({ x: d.date })),
    (x) => formatUtcNormalizedDayIntl(x, i18n.language)
  );

  return (
    <ProgressChartSection title={t('progress.correlationView.moodMacros')}>
      {aggregationToggle}
      <StackedBarLineChart
        accessibilityLabel={describeSeries([
          ...(['protein', 'carbs', 'fat'] as const).map((macro) => ({
            label: t(`nutrition.${macro}`),
            values: data.map((d) => d[macro]),
            format: (value: number) =>
              t('common.weightFormatG', { value: formatInteger(Math.round(value)) }),
          })),
          {
            label: t('progress.mood.moodScore'),
            values: data.map((d) => d.mood),
            format: (value) => moodLabels[Math.round(value)] ?? formatDecimal(value, 1),
          },
        ])}
        data={chartData}
        height={250}
        barSeriesLabel={`${t('nutrition.protein')} + ${t('nutrition.carbs')} + ${t('nutrition.fat')}`}
        lineSeriesLabel={t('progress.mood.moodScore')}
        stackedDomain={[0, maxTotal * 1.1]}
        lineDomain={[0, 4]}
        stackColors={[
          theme.colors.macros.protein.bg,
          theme.colors.macros.carbs.bg,
          theme.colors.macros.fat.bg,
        ]}
        lineColor={theme.colors.status.indigo}
        leftAxisLabels={[
          formatInteger(0),
          formatInteger(Math.round(maxTotal / 2)),
          formatInteger(Math.round(maxTotal)),
        ]}
        rightAxisLabels={[
          t('progress.mood.poor'),
          t('progress.mood.okay'),
          t('progress.mood.great'),
        ]}
        xAxisLabels={xAxisLabels}
        totalFormatter={(total) =>
          t('common.weightFormatG', { value: formatInteger(Math.round(total)) })
        }
        lineFormatter={(v) => moodLabels[Math.round(v)] ?? formatDecimal(v, 1)}
      />
    </ProgressChartSection>
  );
}
