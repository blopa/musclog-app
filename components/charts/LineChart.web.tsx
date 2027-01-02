import { addOpacityToHex } from 'platework/theme/color';
import type { MouseEvent } from 'react';
import { useEffect, useId, useState } from 'react';
import type { ViewProps } from 'react-native';
import { Text, View } from 'react-native';
import { VictoryArea, VictoryAxis, VictoryChart, VictoryLine, VictoryScatter } from 'victory';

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

export type LineChartDataPoint = {
  x: number;
  y: number;
};

export type LineChartProps = ChartTextAlternative & {
  seriesLabel?: string;
  data: LineChartDataPoint[];
  height?: number;
  chartWidth?: number;
  chartHeight?: number;
  lineColor?: string;
  areaOpacity?: number;
  lineWidth?: number;
  showLastPoint?: boolean;
  lastPointSize?: number;
  lastPointStrokeColor?: string;
  lastPointStrokeWidth?: number;
  xDomain?: [number, number];
  yDomain?: [number, number];
  interpolation?:
    'linear' | 'monotoneX' | 'monotoneY' | 'natural' | 'step' | 'stepBefore' | 'stepAfter';
  showGridLines?: boolean;
  gridLineColor?: string;
  gridTickValues?: number[];
  xAxisLabels?: XAxisLabel[];
  yAxisLabels?: { label: string; yDomainValue: number }[];
  marginTop?: number;
  marginBottom?: number;
  className?: string;
  interactive?: boolean;
  tooltipFormatter?: (point: LineChartDataPoint) => string;
  scatterData?: LineChartDataPoint[];
  scatterColor?: string;
  scatterRadius?: number;
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
};

export function LineChart({
  data,
  height = 192,
  chartWidth = 400,
  chartHeight = 150,
  lineColor,
  areaOpacity = 0.3,
  lineWidth = 3,
  showLastPoint = true,
  lastPointSize = 10,
  lastPointStrokeColor,
  lastPointStrokeWidth = 2,
  xDomain,
  yDomain,
  interpolation = 'monotoneX',
  showGridLines = true,
  gridLineColor,
  gridTickValues,
  xAxisLabels,
  yAxisLabels,
  marginTop = 16,
  marginBottom = 16,
  className,
  interactive = true,
  tooltipFormatter,
  scatterData = [],
  scatterColor,
  scatterRadius = 3,
  accessibilityLabel,
  formatValue,
  seriesLabel,
}: LineChartProps) {
  const theme = useTheme();
  const chartSkin = chartSkinStyle(theme);
  const lineTone = chartSkin
    ? (chartSkin.semanticColors.get(lineColor ?? '') ?? chartSkin.palette[0])
    : undefined;
  const scatterTone = chartSkin
    ? (chartSkin.semanticColors.get(scatterColor ?? '') ??
      (lineTone === chartSkin.palette[0] ? chartSkin.palette[1] : chartSkin.palette[0]))
    : undefined;
  const chartId = useId();
  const { registerChart, unregisterChart, notifyChartActive, tooltipPosition } = useChartTooltip();
  const [activeLabel, setActiveLabel] = useState<string | null>(null);

  useEffect(() => {
    registerChart(chartId, () => setActiveLabel(null));
    return () => unregisterChart(chartId);
  }, [chartId, registerChart, unregisterChart]);

  const { formatRoundedDecimal } = useFormatAppNumber();

  if (data.length === 0) {
    return null;
  }

  const defaultGridTickValues = gridTickValues || [
    chartHeight * 0.25,
    chartHeight * 0.5,
    chartHeight * 0.75,
  ];

  const xDomainFinal = xDomain || [0, chartWidth];
  const edgePadding = showLastPoint ? lastPointSize + lastPointStrokeWidth : 0;
  const yDomainFinal = yDomain || [0, chartHeight];

  const lastPoint = data[data.length - 1];

  return (
    <ChartFigure
      data={data}
      series={[
        { label: seriesLabel, pick: (point: LineChartDataPoint) => point.y, format: formatValue },
      ]}
      accessibilityLabel={accessibilityLabel}
      className={className || `relative w-full`}
      style={{ marginTop }}
    >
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
      <View style={{ position: 'relative', height }}>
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
                const ratio = Math.max(
                  0,
                  Math.min(1, clickX / Math.max(1, rect.width - edgePadding))
                );
                const xValue = xDomainFinal[0] + ratio * (xDomainFinal[1] - xDomainFinal[0]);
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
          padding={{ left: 0, right: edgePadding, top: edgePadding, bottom: 0 }}
          domain={{ x: xDomainFinal, y: yDomainFinal }}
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
                  stroke: gridLineColor || theme.colors.border.light,
                  strokeDasharray: '4,4',
                  strokeWidth: 1,
                },
                ticks: { stroke: 'transparent' },
                tickLabels: { fill: 'transparent' },
              }}
              tickValues={defaultGridTickValues}
            />
          ) : null}
          <VictoryArea
            data={data}
            interpolation={interpolation}
            style={{
              data: {
                fill: chartSkin
                  ? addOpacityToHex(lineTone!, 0.3)
                  : addOpacityToHex(
                      lineTone ?? lineColor ?? theme.colors.accent.primary,
                      areaOpacity
                    ),
              },
            }}
          />
          <VictoryLine
            data={data}
            interpolation={interpolation}
            style={{
              data: {
                stroke: lineTone || lineColor || theme.colors.accent.primary,
                strokeWidth: lineWidth,
                strokeLinecap: 'round',
              },
            }}
          />
          {scatterData.length > 0 ? (
            <VictoryScatter
              data={scatterData}
              size={scatterRadius}
              style={{
                data: {
                  fill: scatterTone ?? (scatterColor || theme.colors.text.tertiary),
                  ...(chartSkin
                    ? { stroke: chartSkin.outlineColor, strokeWidth: chartSkin.outlineWidth }
                    : {}),
                },
              }}
            />
          ) : null}
          {showLastPoint ? (
            <VictoryScatter
              data={[lastPoint]}
              size={lastPointSize}
              style={{
                data: {
                  fill: lineTone ?? (lineColor || theme.colors.accent.primary),
                  stroke:
                    chartSkin?.outlineColor ??
                    (lastPointStrokeColor || theme.colors.background.card),
                  strokeWidth: chartSkin?.outlineWidth ?? lastPointStrokeWidth,
                },
              }}
            />
          ) : null}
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
      </View>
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
                left: `${label.positionPercent}%` as any,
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
    </ChartFigure>
  );
}
