import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { LineChart } from '@/components/charts/LineChart';
import { AdherencePoint, TimeAggregation } from '@/database/services/ProgressService';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatUtcNormalizedDayIntl } from '@/utils/calendarDate';
import { getXAxisLabels } from '@/utils/chartUtils';

import { ChartPeriodToggle, useTimeAggregationOptions } from './ChartPeriodToggle';
import { ProgressChartSection } from './ProgressChartSection';

interface AdherenceHistoryChartProps {
  allData: Record<TimeAggregation, AdherencePoint[]>;
  title: string;
  subtitle?: string;
  positiveLabel: string;
  negativeLabel: string;
  lineColor?: string;
  areaOpacity?: number;
}

export function AdherenceHistoryChart({
  allData,
  title,
  subtitle,
  positiveLabel,
  negativeLabel,
  lineColor,
  areaOpacity = 0.1,
}: AdherenceHistoryChartProps) {
  const { t, i18n } = useTranslation();
  const { describeSeries } = useChartSummary();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const [aggregation, setAggregation] = useState<TimeAggregation>('daily');
  const timeOptions = useTimeAggregationOptions();
  const data = (allData && allData[aggregation]) || [];

  const aggregationToggle = (
    <ChartPeriodToggle options={timeOptions} value={aggregation} onChange={setAggregation} />
  );

  if (!data || data.length === 0) {
    return (
      <ProgressChartSection title={title} subtitle={subtitle}>
        {aggregationToggle}
        <View className="items-center justify-center py-10">
          <Text className="text-sm text-text-tertiary">{t('progress.noDataAvailable')}</Text>
        </View>
      </ProgressChartSection>
    );
  }

  const chartData = data.map((d) => ({ x: d.date, y: d.adherence }));
  const xAxisLabels = getXAxisLabels(
    data.map((d) => ({ x: d.date })),
    (x) => formatUtcNormalizedDayIntl(x, i18n.language)
  );

  const formatAdherence = (adherence: number) => {
    if (adherence >= 0.999) {
      return positiveLabel;
    }

    if (adherence <= 0.001) {
      return negativeLabel;
    }

    return `${formatInteger(Math.round(adherence * 100))}%`;
  };

  return (
    <ProgressChartSection title={title} subtitle={subtitle}>
      {aggregationToggle}
      <LineChart
        accessibilityLabel={describeSeries([
          { values: data.map((d) => d.adherence), format: formatAdherence },
        ])}
        data={chartData}
        height={200}
        yDomain={[0, 1]}
        xDomain={[data[0].date, data[data.length - 1].date]}
        lineColor={lineColor ?? theme.colors.status.info}
        areaOpacity={areaOpacity}
        xAxisLabels={xAxisLabels}
        yAxisLabels={[
          { label: positiveLabel, yDomainValue: 1 },
          { label: negativeLabel, yDomainValue: 0 },
        ]}
        interactive
        tooltipFormatter={(point) => formatAdherence(point.y)}
      />
    </ProgressChartSection>
  );
}
