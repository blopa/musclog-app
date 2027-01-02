import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BarLineChart } from '@/components/charts/BarLineChart';
import type { Units } from '@/constants/settings';
import { MoodVolumePoint, TimeAggregation } from '@/database/services/ProgressService';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatUtcNormalizedDayIntl } from '@/utils/calendarDate';
import { getXAxisLabels } from '@/utils/chartUtils';
import { kgToDisplay } from '@/utils/unitConversion';

import { ChartPeriodToggle, useTimeAggregationOptions } from './ChartPeriodToggle';
import { ProgressChartSection } from './ProgressChartSection';

interface MoodVolumeChartProps {
  allData: Record<TimeAggregation, MoodVolumePoint[]>;
  units: string;
}

const MOOD_KEYS: ('poor' | 'low' | 'okay' | 'good' | 'great')[] = [
  'poor',
  'low',
  'okay',
  'good',
  'great',
];

export function MoodVolumeChart({ allData, units }: MoodVolumeChartProps) {
  const { t, i18n } = useTranslation();
  const { describeSeries } = useChartSummary();
  const theme = useTheme();
  const { formatDecimal, formatInteger } = useFormatAppNumber();
  const [aggregation, setAggregation] = useState<TimeAggregation>('daily');
  const timeOptions = useTimeAggregationOptions();
  const data = (allData && allData[aggregation]) || [];
  const resolvedUnits: Units = units === 'imperial' ? 'imperial' : 'metric';
  const weightLabel = resolvedUnits === 'imperial' ? 'lbs' : 'kg';

  const aggregationToggle = (
    <ChartPeriodToggle options={timeOptions} value={aggregation} onChange={setAggregation} />
  );

  if (!data || data.length === 0) {
    return (
      <ProgressChartSection title={t('progress.correlationView.moodVolume')}>
        {aggregationToggle}
        <View className="items-center justify-center py-10">
          <Text className="text-sm text-text-tertiary">{t('progress.noDataAvailable')}</Text>
        </View>
      </ProgressChartSection>
    );
  }

  const maxVol = Math.max(...data.map((d) => kgToDisplay(d.volume, resolvedUnits)), 1);

  const xAxisLabels = getXAxisLabels(
    data.map((d) => ({ x: d.date })),
    (x) => formatUtcNormalizedDayIntl(x, i18n.language)
  );

  return (
    <ProgressChartSection title={t('progress.correlationView.moodVolume')}>
      {aggregationToggle}
      <BarLineChart
        accessibilityLabel={describeSeries([
          {
            label: t('progress.workoutVolume'),
            values: data.map((d) => kgToDisplay(d.volume, resolvedUnits)),
            format: (value) => `${formatInteger(Math.round(value))} ${weightLabel}`,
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
          steps: kgToDisplay(d.volume, resolvedUnits),
          heartRate: d.mood,
        }))}
        height={250}
        barSeriesLabel={t('progress.workoutVolume')}
        lineSeriesLabel={t('progress.mood.moodScore')}
        stepsDomain={[0, maxVol * 1.1]}
        heartRateDomain={[0, 4]}
        leftAxisLabels={[
          formatInteger(0),
          formatInteger(Math.round(maxVol / 2)),
          formatInteger(Math.round(maxVol)),
        ]}
        rightAxisLabels={[
          t('progress.mood.poor'),
          t('progress.mood.okay'),
          t('progress.mood.great'),
        ]}
        stepsFormatter={(v) => `${formatInteger(Math.round(v))} ${weightLabel}`}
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
