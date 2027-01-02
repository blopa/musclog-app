import { useTranslation } from 'react-i18next';

export type ChartSummarySeries = {
  label?: string;
  values: readonly (number | null | undefined)[];
  format: (value: number) => string;
};

export function useChartSummary() {
  const { t } = useTranslation();

  const describeItems = (items: { label: string; value: string }[]) =>
    items.map(({ label, value }) => t('common.labelColonValue', { label, value })).join('. ');

  const describeSeries = (series: ChartSummarySeries[]) => {
    const sentences = series.flatMap(({ label, values, format }) => {
      const finite = values.filter((value): value is number => Number.isFinite(value));
      if (finite.length === 0) {
        return [];
      }

      const summary = t('common.a11y.chartSummary', {
        lowest: format(Math.min(...finite)),
        highest: format(Math.max(...finite)),
        latest: format(finite[finite.length - 1]),
      });

      return [label ? t('common.labelColonValue', { label, value: summary }) : summary];
    });

    return sentences.length > 0 ? sentences.join('. ') : undefined;
  };

  return { describeItems, describeSeries };
}
