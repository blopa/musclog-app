import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { LineChart } from '@/components/charts/LineChart';
import { MoodPoint, TimeAggregation } from '@/database/services/ProgressService';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatUtcNormalizedDayIntl } from '@/utils/calendarDate';
import { getXAxisLabels } from '@/utils/chartUtils';

import { ChartPeriodToggle, useTimeAggregationOptions } from './ChartPeriodToggle';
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
  const { describeSeries } = useChartSummary();
  const theme = useTheme();
  const { formatDecimal } = useFormatAppNumber();
  const [aggregation, setAggregation] = useState<TimeAggregation>('daily');
  const timeOptions = useTimeAggregationOptions();
  const data = (allData && allData[aggregation]) || [];

  const emptyState = (
    <ProgressChartSection title={t('progress.correlationView.moodHistory')}>
      <ChartPeriodToggle options={timeOptions} value={aggregation} onChange={setAggregation} />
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
      <ChartPeriodToggle options={timeOptions} value={aggregation} onChange={setAggregation} />
      <LineChart
        accessibilityLabel={describeSeries([
          {
            values: data.map((d) => d.mood),
            format: (value) => {
              const key = MOOD_KEYS[Math.round(value)];
              return key ? t(`progress.mood.${key}`) : formatDecimal(value, 1);
            },
          },
        ])}
        data={chartData}
        height={200}
        yDomain={[0, 4]}
        xDomain={[data[0].date, data[data.length - 1].date]}
        lineColor={theme.colors.status.indigo}
        areaOpacity={0.1}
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
