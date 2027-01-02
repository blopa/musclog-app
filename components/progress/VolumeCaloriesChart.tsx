import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BarLineChart } from '@/components/charts/BarLineChart';
import type { Units } from '@/constants/settings';
import { CorrelationPoint, TimeAggregation } from '@/database/services/ProgressService';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { formatUtcNormalizedDayIntl } from '@/utils/calendarDate';
import { getXAxisLabels } from '@/utils/chartUtils';
import { kgToDisplay } from '@/utils/unitConversion';

import { ChartPeriodToggle, useTimeAggregationOptions } from './ChartPeriodToggle';
import { ProgressChartSection } from './ProgressChartSection';

interface VolumeCaloriesChartProps {
  allData: Record<TimeAggregation, CorrelationPoint[]>;
  units: string;
}

export function VolumeCaloriesChart({ allData, units }: VolumeCaloriesChartProps) {
  const { t, i18n } = useTranslation();
  const { describeSeries } = useChartSummary();
  const { formatInteger } = useFormatAppNumber();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const [aggregation, setAggregation] = useState<TimeAggregation>('daily');
  const timeOptions = useTimeAggregationOptions();
  const data = (allData && allData[aggregation]) || [];
  const resolvedUnits: Units = units === 'imperial' ? 'imperial' : 'metric';
  const weightLabel = resolvedUnits === 'imperial' ? 'lbs' : 'kg';

  if (!data || data.length === 0) {
    return (
      <ProgressChartSection title={t('progress.correlationView.volumeCalories')}>
        <ChartPeriodToggle options={timeOptions} value={aggregation} onChange={setAggregation} />
        <View className="items-center justify-center py-10">
          <Text className="text-sm text-text-tertiary">{t('progress.noDataAvailable')}</Text>
        </View>
      </ProgressChartSection>
    );
  }

  const maxVol = Math.max(...data.map((d) => kgToDisplay(d.weeklyVolume, resolvedUnits)), 1);
  const maxCal = Math.max(...data.map((d) => toDisplay(d.dailyCalories)), 1);
  const xAxisLabels = getXAxisLabels(
    data.map((d) => ({ x: d.date })),
    (x) => formatUtcNormalizedDayIntl(x, i18n.language)
  );

  return (
    <ProgressChartSection title={t('progress.correlationView.volumeCalories')}>
      <ChartPeriodToggle options={timeOptions} value={aggregation} onChange={setAggregation} />
      <BarLineChart
        accessibilityLabel={describeSeries([
          {
            label: t('progress.weeklyVolume'),
            values: data.map((d) => kgToDisplay(d.weeklyVolume, resolvedUnits)),
            format: (value) => `${formatInteger(Math.round(value))} ${weightLabel}`,
          },
          {
            label: t('progress.dailyCalories'),
            values: data.map((d) => toDisplay(d.dailyCalories)),
            format: (value) => `${formatInteger(Math.round(value))} ${unitLabel}`,
          },
        ])}
        data={data.map((d, i) => ({
          x: i,
          steps: kgToDisplay(d.weeklyVolume, resolvedUnits),
          heartRate: toDisplay(d.dailyCalories),
        }))}
        height={250}
        barSeriesLabel={t('progress.weeklyVolume')}
        lineSeriesLabel={t('progress.dailyCalories')}
        stepsDomain={[0, maxVol * 1.1]}
        heartRateDomain={[0, maxCal * 1.1]}
        leftAxisLabels={[
          '0',
          formatInteger(Math.round(maxVol / 2)),
          formatInteger(Math.round(maxVol)),
        ]}
        rightAxisLabels={[
          '0',
          formatInteger(Math.round(maxCal / 2)),
          formatInteger(Math.round(maxCal)),
        ]}
        stepsFormatter={(v) => `${formatInteger(Math.round(v))} ${weightLabel}`}
        heartRateFormatter={(v) => `${formatInteger(Math.round(v))} ${unitLabel}`}
        xAxisLabels={xAxisLabels}
      />
    </ProgressChartSection>
  );
}
