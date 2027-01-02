import React from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { LineChart } from '@/components/charts/LineChart';
import { CalculationSourcesLink } from '@/components/health/CalculationSourcesLink';
import { MetricPoint } from '@/database/services/ProgressService';
import { useChartSummary } from '@/hooks/useChartSummary';
import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatUtcNormalizedDayIntl } from '@/utils/calendarDate';
import { getXAxisLabels, getYAxisLabels } from '@/utils/chartUtils';

import { ProgressChartSection } from './ProgressChartSection';
import { WeightTrendChart } from './WeightTrendChart';

interface BodyMetricsChartsProps {
  weightHistory: MetricPoint[];
  weightTrendHistory: MetricPoint[];
  fatHistory: MetricPoint[];
  ffmiHistory: MetricPoint[];
  units: string;
}

export function BodyMetricsCharts({
  weightHistory,
  weightTrendHistory,
  fatHistory,
  ffmiHistory,
  units,
}: BodyMetricsChartsProps) {
  const { t, i18n } = useTranslation();
  const { describeSeries } = useChartSummary();
  const theme = useTheme();
  const dateFnsLocale = useDateFnsLocale();
  const { formatInteger, formatRoundedDecimal } = useFormatAppNumber();
  const formatDay = (x: number) => formatUtcNormalizedDayIntl(x, i18n.language);

  return (
    <View>
      <WeightTrendChart
        weightHistory={weightHistory}
        weightTrendHistory={weightTrendHistory}
        units={units}
      />

      {fatHistory.length >= 2 ? (
        <ProgressChartSection
          title={t('progress.bodyFat')}
          subtitle={t('progress.bodyFatSubtitle')}
        >
          <LineChart
            accessibilityLabel={describeSeries([
              {
                values: fatHistory.map((p) => p.value),
                format: (value) => `${formatRoundedDecimal(value, 1)}%`,
              },
            ])}
            data={fatHistory.map((p) => ({ x: p.date, y: p.value }))}
            height={200}
            lineColor={theme.colors.status.error}
            areaOpacity={0.1}
            xDomain={[fatHistory[0].date, fatHistory[fatHistory.length - 1].date]}
            yDomain={[
              Math.min(...fatHistory.map((p) => p.value)) * 0.9,
              Math.max(...fatHistory.map((p) => p.value)) * 1.1,
            ]}
            yAxisLabels={getYAxisLabels(
              Math.min(...fatHistory.map((p) => p.value)) * 0.9,
              Math.max(...fatHistory.map((p) => p.value)) * 1.1,
              3,
              (v) => `${formatInteger(Math.round(v))}%`
            )}
            tooltipFormatter={(p) => `${formatRoundedDecimal(p.y, 1)}%`}
            xAxisLabels={getXAxisLabels(
              fatHistory.map((p) => ({ x: p.date })),
              formatDay,
              dateFnsLocale
            )}
          />
        </ProgressChartSection>
      ) : null}

      {ffmiHistory.length >= 2 ? (
        <ProgressChartSection title={t('progress.ffmi')} subtitle={t('progress.ffmiSubtitle')}>
          <LineChart
            accessibilityLabel={describeSeries([
              {
                values: ffmiHistory.map((p) => p.value),
                format: (value) => formatRoundedDecimal(value, 1),
              },
            ])}
            data={ffmiHistory.map((p) => ({ x: p.date, y: p.value }))}
            height={200}
            lineColor={theme.colors.accent.primary}
            areaOpacity={0.1}
            xDomain={[ffmiHistory[0].date, ffmiHistory[ffmiHistory.length - 1].date]}
            yDomain={[
              Math.min(...ffmiHistory.map((p) => p.value)) * 0.95,
              Math.max(...ffmiHistory.map((p) => p.value)) * 1.05,
            ]}
            yAxisLabels={getYAxisLabels(
              Math.min(...ffmiHistory.map((p) => p.value)) * 0.95,
              Math.max(...ffmiHistory.map((p) => p.value)) * 1.05,
              3,
              (v) => formatInteger(Math.round(v))
            )}
            tooltipFormatter={(p) => formatRoundedDecimal(p.y, 1)}
            xAxisLabels={getXAxisLabels(
              ffmiHistory.map((p) => ({ x: p.date })),
              formatDay,
              dateFnsLocale
            )}
          />
        </ProgressChartSection>
      ) : null}

      <CalculationSourcesLink />
    </View>
  );
}
