import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BarLineChart } from '@/components/charts/BarLineChart';
import { MoodCaloriesPoint, TimeAggregation } from '@/database/services/ProgressService';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatUtcNormalizedDayIntl } from '@/utils/calendarDate';
import { getXAxisLabels } from '@/utils/chartUtils';

import { ChartPeriodToggle, useTimeAggregationOptions } from './ChartPeriodToggle';
import { ProgressChartSection } from './ProgressChartSection';

interface MoodCaloriesChartProps {
  allData: Record<TimeAggregation, MoodCaloriesPoint[]>;
}

const MOOD_KEYS: ('poor' | 'low' | 'okay' | 'good' | 'great')[] = [
  'poor',
  'low',
  'okay',
  'good',
  'great',
];

export function MoodCaloriesChart({ allData }: MoodCaloriesChartProps) {
  const { t, i18n } = useTranslation();
  const { describeSeries } = useChartSummary();
  const theme = useTheme();
  const { formatDecimal, formatInteger } = useFormatAppNumber();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const [aggregation, setAggregation] = useState<TimeAggregation>('daily');
  const timeOptions = useTimeAggregationOptions();
  const data = (allData && allData[aggregation]) || [];

  const aggregationToggle = (
    <ChartPeriodToggle options={timeOptions} value={aggregation} onChange={setAggregation} />
  );

  if (!data || data.length === 0) {
    return (
      <ProgressChartSection title={t('progress.correlationView.moodCalories')}>
        {aggregationToggle}
        <View className="items-center justify-center py-10">
          <Text className="text-sm text-text-tertiary">{t('progress.noDataAvailable')}</Text>
        </View>
      </ProgressChartSection>
    );
  }

  const maxCal = Math.max(...data.map((d) => toDisplay(d.calories)), 1);

  const xAxisLabels = getXAxisLabels(
    data.map((d) => ({ x: d.date })),
    (x) => formatUtcNormalizedDayIntl(x, i18n.language)
  );

  return (
    <ProgressChartSection title={t('progress.correlationView.moodCalories')}>
      {aggregationToggle}
      <BarLineChart
        accessibilityLabel={describeSeries([
          {
            label: t('progress.dailyCalories'),
            values: data.map((d) => toDisplay(d.calories)),
            format: (value) => `${formatInteger(Math.round(value))} ${unitLabel}`,
          },
          {
            label: t('progress.mood.moodScore'),
            values: data.map((d) => d.mood),
            format: (value) => {
              const key = MOOD_KEYS[Math.round(value)];
              return key ? t(`progress.mood.${key}`) : formatDecimal(value, 1);
            },
          },
        ])}
        data={data.map((d, i) => ({
          x: i,
          steps: toDisplay(d.calories),
          heartRate: d.mood,
        }))}
        height={250}
        barSeriesLabel={t('progress.dailyCalories')}
        lineSeriesLabel={t('progress.mood.moodScore')}
        stepsDomain={[0, maxCal * 1.1]}
        heartRateDomain={[0, 4]}
        leftAxisLabels={[
          formatInteger(0),
          formatInteger(Math.round(maxCal / 2)),
          formatInteger(Math.round(maxCal)),
        ]}
        rightAxisLabels={[
          t('progress.mood.poor'),
          t('progress.mood.okay'),
          t('progress.mood.great'),
        ]}
        stepsFormatter={(v) => `${formatInteger(Math.round(v))} ${unitLabel}`}
        heartRateFormatter={(v) => {
          const key = MOOD_KEYS[Math.round(v)];
          return key ? t(`progress.mood.${key}`) : formatDecimal(v, 1);
        }}
        lineColor={theme.colors.status.indigo}
        xAxisLabels={xAxisLabels}
      />
    </ProgressChartSection>
  );
}
