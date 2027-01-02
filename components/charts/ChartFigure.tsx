import { View, type ViewProps } from 'react-native';

import { useChartSummary } from '@/hooks/useChartSummary';

export type ChartValueFormatter = (value: number) => string;

export type ChartTextAlternative =
  | { formatValue: ChartValueFormatter; accessibilityLabel?: string }
  | { formatValue?: undefined; accessibilityLabel: string | undefined };

export type ChartFigureSeries<Datum> = {
  label?: string;
  pick: (datum: Datum) => number | null | undefined;
  format: ChartValueFormatter | undefined;
};

export function stackedChartSeries<Datum extends { segments: readonly (number | undefined)[] }>({
  segmentLabels,
  segmentFormatter,
  totalLabel,
  totalFormatter,
}: {
  segmentLabels: readonly string[] | undefined;
  segmentFormatter: ChartValueFormatter | undefined;
  totalLabel?: string;
  totalFormatter: ChartValueFormatter | undefined;
}): ChartFigureSeries<Datum>[] {
  if (segmentLabels && segmentFormatter) {
    return segmentLabels.map((label, index) => ({
      label,
      pick: (datum) => datum.segments[index] ?? 0,
      format: segmentFormatter,
    }));
  }

  return [
    {
      label: totalLabel,
      pick: (datum) => datum.segments.reduce<number>((sum, value) => sum + (value ?? 0), 0),
      format: totalFormatter,
    },
  ];
}

type ChartFigureProps<Datum> = ViewProps & {
  data: readonly Datum[];
  series: readonly ChartFigureSeries<Datum>[];
};

export function ChartFigure<Datum extends { x: number }>({
  data,
  series,
  accessibilityLabel,
  ...viewProps
}: ChartFigureProps<Datum>) {
  const { describeSeries } = useChartSummary();
  const ordered = [...data].sort((a, b) => a.x - b.x);
  const label =
    accessibilityLabel ??
    describeSeries(
      series.flatMap(({ label: name, pick, format }) =>
        format ? [{ label: name, values: ordered.map(pick), format }] : []
      )
    );

  return (
    <View
      {...viewProps}
      accessible={Boolean(label)}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
    />
  );
}
