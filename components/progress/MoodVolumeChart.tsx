import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BarLineChart } from '@/components/charts/BarLineChart';
import { SkinPressable } from '@/components/skin/SkinBox';
import type { Units } from '@/constants/settings';
import { MoodVolumePoint, TimeAggregation } from '@/database/services/ProgressService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatUtcNormalizedDayIntl } from '@/utils/calendarDate';
import { getXAxisLabels } from '@/utils/chartUtils';
import { kgToDisplay } from '@/utils/unitConversion';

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
  const theme = useTheme();
  const { formatDecimal, formatInteger } = useFormatAppNumber();
  const [aggregation, setAggregation] = useState<TimeAggregation>('daily');
  const data = (allData && allData[aggregation]) || [];
  const resolvedUnits: Units = units === 'imperial' ? 'imperial' : 'metric';
  const weightLabel = resolvedUnits === 'imperial' ? 'lbs' : 'kg';

  const aggregationToggle = (
    <View className="mb-4 flex-row flex-wrap items-center gap-2">
      {(['daily', 'weekly', 'monthly'] as TimeAggregation[]).map((agg) => (
        <SkinPressable
          as="touchable"
          tone={aggregation === agg ? 'primary' : 'neutral'}
          key={agg}
          onPress={() => setAggregation(agg)}
          className={`rounded-control px-3 py-1.5 ${
            aggregation === agg ? 'bg-accent-primary' : 'bg-bg-tint'
          }`}
        >
          <Text
            className={`text-xs font-semibold ${aggregation === agg ? 'text-text-on-accent' : 'text-text-tertiary'}`}
          >
            {t(`common.time.${agg}`)}
          </Text>
        </SkinPressable>
      ))}
    </View>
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
