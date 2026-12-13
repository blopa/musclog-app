import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { LineChart } from '@/components/charts/LineChart';
import { SkinPressable } from '@/components/skin/SkinBox';
import { MoodPoint, TimeAggregation } from '@/database/services/ProgressService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatUtcNormalizedDayIntl } from '@/utils/calendarDate';
import { getXAxisLabels } from '@/utils/chartUtils';

import { ProgressChartSection } from './ProgressChartSection';

interface MoodHistoryChartProps {
  allData: Record<TimeAggregation, MoodPoint[]>;
}

const MOOD_KEYS: ('poor' | 'low' | 'okay' | 'good' | 'great')[] = [
  'poor',
  'low',
  'okay',
  'good',
  'great',
];

export function MoodHistoryChart({ allData }: MoodHistoryChartProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { formatDecimal } = useFormatAppNumber();
  const [aggregation, setAggregation] = useState<TimeAggregation>('daily');
  const data = (allData && allData[aggregation]) || [];

  const emptyState = (
    <ProgressChartSection title={t('progress.correlationView.moodHistory')}>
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
      <View className="items-center justify-center py-10">
        <Text className="text-sm text-text-tertiary">{t('progress.noDataAvailable')}</Text>
      </View>
    </ProgressChartSection>
  );

  if (!data || data.length === 0) {
    return emptyState;
  }

  const chartData = data.map((d) => ({ x: d.date, y: d.mood }));
  const xAxisLabels = getXAxisLabels(
    data.map((d) => ({ x: d.date })),
    (x) => formatUtcNormalizedDayIntl(x, i18n.language)
  );

  const yAxisLabels = [
    { label: t('progress.mood.great'), yDomainValue: 4 },
    { label: t('progress.mood.okay'), yDomainValue: 2 },
    { label: t('progress.mood.poor'), yDomainValue: 0 },
  ];

  return (
    <ProgressChartSection
      title={t('progress.correlationView.moodHistory')}
      subtitle={t('progress.mood.avgMood')}
    >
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
      <LineChart
        data={chartData}
        height={200}
        yDomain={[0, 4]}
        xDomain={[data[0].date, data[data.length - 1].date]}
        lineColor={theme.colors.status.indigo}
        areaColor={theme.colors.status.indigo10}
        xAxisLabels={xAxisLabels}
        yAxisLabels={yAxisLabels}
        interactive
        tooltipFormatter={(p) => {
          const key = MOOD_KEYS[Math.round(p.y)];
          return key ? t(`progress.mood.${key}`) : formatDecimal(p.y, 1);
        }}
      />
    </ProgressChartSection>
  );
}
