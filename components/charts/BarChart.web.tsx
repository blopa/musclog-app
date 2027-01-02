import type { MouseEvent } from 'react';
import { useEffect, useId, useState } from 'react';
import type { ViewProps } from 'react-native';
import { Text, View } from 'react-native';
import { VictoryAxis, VictoryBar, VictoryChart } from 'victory';

import { useChartTooltip } from '@/context/ChartTooltipContext';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import {
  getXAxisLabelEdgeMargin,
  X_AXIS_LABEL_EDGE_MARGIN_WEB,
  X_AXIS_LABEL_OFFSET,
  X_AXIS_LABEL_WIDTH,
  XAxisLabel,
} from '@/utils/chartUtils';

import { chartSkinStyle } from './chartConstants';
import { ChartFigure, type ChartTextAlternative } from './ChartFigure';

type ViewWithMouseProps = ViewProps & {
  onClick?: (e: MouseEvent<HTMLElement>) => void;
};

export type BarChartDataPoint = {
  x: number;
  y: number;
};

export type BarChartProps = ChartTextAlternative & {
  seriesLabel?: string;
  data: BarChartDataPoint[];
  height?: number;
  barColor?: string;
  innerPadding?: number;
  roundedCornerRadius?: number;
  showGridLines?: boolean;
  gridLineColor?: string;
  xDomain?: [number, number];
  yDomain?: [number, number];
  xAxisLabels?: XAxisLabel[];
  yAxisLabels?: { label: string; yDomainValue: number }[];
  marginTop?: number;
  marginBottom?: number;
  className?: string;
  domainPadding?: { left?: number; right?: number; top?: number; bottom?: number };
  interactive?: boolean;
  tooltipFormatter?: (point: BarChartDataPoint) => string;
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
};

export function BarChart({
  data,
  height = 192,
  barColor,
  innerPadding = 0.2,
  roundedCornerRadius = 4,
  showGridLines = true,
  gridLineColor,
  xDomain,
  yDomain,
  xAxisLabels,
  yAxisLabels,
  marginTop = 16,
  marginBottom = 16,
  className,
  domainPadding: _domainPadding = { left: 20, right: 20, top: 10 },
  interactive = true,
  tooltipFormatter,
  accessibilityLabel,
  formatValue,
  seriesLabel,
}: BarChartProps) {
  const theme = useTheme();
  const chartSkin = chartSkinStyle(theme);
  const chartId = useId();
  const { registerChart, unregisterChart, notifyChartActive, tooltipPosition } = useChartTooltip();
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const barColorResolved = chartSkin
    ? (chartSkin.semanticColors.get(barColor ?? '') ?? chartSkin.palette[0])
    : (barColor ?? theme.colors.accent.primary);

  useEffect(() => {
    registerChart(chartId, () => setActiveLabel(null));
    return () => unregisterChart(chartId);
  }, [chartId, registerChart, unregisterChart]);

  const { formatRoundedDecimal } = useFormatAppNumber();

  if (data.length === 0) {
    return null;
  }

  const xMin = xDomain?.[0] ?? Math.min(...data.map((d) => d.x));
  const xMax = xDomain?.[1] ?? Math.max(...data.map((d) => d.x));
  const yMin = yDomain?.[0] ?? 0;
  const yMax = yDomain?.[1] ?? Math.max(...data.map((d) => d.y), 1);

  // Expand domain slightly so first/last bars aren't clipped (Victory uses data-space padding)
  const xSpan = xMax - xMin || 1;
  const xPadding = xSpan / data.length;
  const paddedXDomain: [number, number] = [xMin - xPadding, xMax + xPadding];

  const yDomainFinal: [number, number] = [yMin, yMax];
  const padding = { left: 20, right: 20 };

  return (
    <View className={className || 'relative w-full'} style={{ marginTop }}>
      {yAxisLabels?.map(({ label, yDomainValue }, i) => {
        const yRange = yDomainFinal[1] - yDomainFinal[0];
        const topOffset = (1 - (yDomainValue - yDomainFinal[0]) / yRange) * height;
        return (
          <Text
            key={`${label}-${i}`}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 6,
              top: topOffset - 6,
              fontSize: theme.typography.fontSize.xxs,
              fontWeight: '600',
              color: theme.colors.text.tertiary,
              zIndex: 10,
            }}
          >
            {label}
          </Text>
        );
      })}
      <ChartFigure
        data={data}
        series={[
          { label: seriesLabel, pick: (point: BarChartDataPoint) => point.y, format: formatValue },
        ]}
        accessibilityLabel={accessibilityLabel}
        style={{ position: 'relative', height }}
      >
        {interactive ? (
          <View
            {...({
              style: {
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                cursor: 'pointer',
                pointerEvents: 'auto',
                zIndex: 10,
              },
              onClick: (e: MouseEvent<HTMLElement>) => {
                e.stopPropagation();
                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                const clickX = e.clientX - rect.left;
                const ratio = Math.max(0, Math.min(1, clickX / rect.width));
                const xValue = paddedXDomain[0] + ratio * (paddedXDomain[1] - paddedXDomain[0]);
                let nearest = data[0];
                let minDist = Math.abs(data[0].x - xValue);
                for (const d of data) {
                  const dist = Math.abs(d.x - xValue);
                  if (dist < minDist) {
                    minDist = dist;
                    nearest = d;
                  }
                }

                const label = tooltipFormatter
                  ? tooltipFormatter(nearest)
                  : (formatValue?.(nearest.y) ?? formatRoundedDecimal(nearest.y, 1));
                notifyChartActive(chartId);
                setActiveLabel(label);
              },
            } as ViewWithMouseProps)}
          />
        ) : null}
        <VictoryChart
          height={height}
          padding={{ left: 0, right: 0, top: 0, bottom: 0 }}
          domain={{ x: paddedXDomain, y: [yMin, yMax] }}
          style={{
            parent: {
              height,
              width: '100%',
            },
          }}
        >
          {showGridLines ? (
            <VictoryAxis
              dependentAxis
              style={{
                axis: { stroke: 'transparent' },
                grid: {
                  stroke: gridLineColor ?? theme.colors.border.light,
                  strokeDasharray: '4,4',
                  strokeWidth: 1,
                },
                ticks: { stroke: 'transparent' },
                tickLabels: { fill: 'transparent' },
              }}
            />
          ) : null}
          <VictoryBar
            data={data}
            barRatio={1 - innerPadding}
            cornerRadius={{ top: roundedCornerRadius }}
            style={{
              data: {
                fill: barColorResolved,
                ...(chartSkin
                  ? { stroke: chartSkin.outlineColor, strokeWidth: chartSkin.outlineWidth }
                  : {}),
              },
            }}
          />
          <VictoryAxis
            style={{
              axis: { stroke: 'transparent' },
              grid: { stroke: 'transparent' },
              ticks: { stroke: 'transparent' },
              tickLabels: { fill: 'transparent' },
            }}
          />
        </VictoryChart>
        {interactive && activeLabel ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 6,
              ...(tooltipPosition === 'left' ? { left: 6 } : { right: 6 }),
              minWidth: 90,
              minHeight: 36,
              backgroundColor: theme.colors.background.card,
              borderRadius: theme.borderRadius.xs,
              paddingHorizontal: theme.spacing.padding.sm,
              paddingVertical: theme.spacing.padding['1half'],
              boxShadow: `0 2px 4px ${theme.colors.background.scrim15}`,
              zIndex: 100,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                color: theme.colors.text.primary,
                fontSize: theme.typography.fontSize.xs,
                fontWeight: '600',
                textAlign: 'center',
              }}
            >
              {activeLabel}
            </Text>
          </View>
        ) : null}
      </ChartFigure>
      {xAxisLabels && xAxisLabels.length > 0 ? (
        <View
          style={{
            position: 'relative',
            marginTop: marginBottom,
            height: 20,
            width: '100%',
          }}
        >
          {xAxisLabels.map((label, index) => (
            <View
              key={`${label.label}-${index}`}
              style={{
                position: 'absolute',
                left: `calc(${padding.left}px + ${label.positionPercent} * (100% - ${padding.left + padding.right}px) / 100)` as any,
                width: X_AXIS_LABEL_WIDTH,
                transform: [{ translateX: -X_AXIS_LABEL_OFFSET }] as any,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: '500',
                  color: theme.colors.text.tertiary,
                  textAlign: 'center',
                  marginLeft: getXAxisLabelEdgeMargin(
                    label.positionPercent,
                    X_AXIS_LABEL_EDGE_MARGIN_WEB
                  ),
                }}
                numberOfLines={1}
              >
                {label.label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
