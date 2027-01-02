import type { MouseEvent } from 'react';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ViewProps } from 'react-native';
import { Text, View } from 'react-native';
import {
  VictoryAxis,
  VictoryBar,
  VictoryChart,
  VictoryLine,
  VictoryScatter,
  VictoryStack,
} from 'victory';

import { useChartTooltip } from '@/context/ChartTooltipContext';
import { useTheme } from '@/hooks/useTheme';
import { X_AXIS_LABEL_WIDTH, XAxisLabel } from '@/utils/chartUtils';
import {
  COMBO_CHART_DEFAULT_WIDTH,
  COMBO_CHART_PADDING,
  getAxisTickValues,
  getComboChartGeometry,
} from '@/utils/comboChartGeometry';

import { chartLineInk, chartSkinStyle } from './chartConstants';
import { ChartFigure, type ChartValueFormatter, stackedChartSeries } from './ChartFigure';

export type StackedBarLineChartDatum = {
  x: number;
  segments: [number, number?, number?, number?];
  lineValue: number | null;
};

type ViewWithMouseProps = ViewProps & {
  onClick?: (e: MouseEvent<HTMLElement>) => void;
};

export type StackedBarLineChartProps = {
  accessibilityLabel?: string;
  segmentLabels?: readonly string[];
  segmentFormatter?: ChartValueFormatter;
  title?: string;
  subtitle?: string;
  barSeriesLabel?: string;
  lineSeriesLabel?: string;
  data: StackedBarLineChartDatum[];
  height?: number;
  stackColors?: [string, string?, string?, string?];
  lineColor?: string;
  stackedDomain?: [number, number];
  lineDomain?: [number, number];
  innerPadding?: number;
  leftAxisLabels?: string[];
  rightAxisLabels?: string[];
  xAxisLabels?: XAxisLabel[];
  totalFormatter?: ChartValueFormatter;
  lineFormatter?: ChartValueFormatter;
  interactive?: boolean;
  className?: string;
};

const DEFAULT_LEFT_LABELS = ['0', '5', '10', '15', '20'];
const DEFAULT_RIGHT_LABELS = ['60', '80', '100', '120', '140'];

function sumSegments(d: StackedBarLineChartDatum): number {
  const s = d.segments;
  return (s[0] ?? 0) + (s[1] ?? 0) + (s[2] ?? 0) + (s[3] ?? 0);
}

export function StackedBarLineChart({
  title,
  subtitle,
  barSeriesLabel: barLabel,
  lineSeriesLabel: lineLabel,
  data,
  height = 256,
  stackColors,
  lineColor,
  stackedDomain,
  lineDomain = [60, 140],
  innerPadding = 0.2,
  leftAxisLabels = DEFAULT_LEFT_LABELS,
  rightAxisLabels = DEFAULT_RIGHT_LABELS,
  xAxisLabels,
  totalFormatter = (t) => String(Math.round(t)),
  lineFormatter = (v) => String(Math.round(v)),
  interactive = true,
  className,
  accessibilityLabel,
  segmentLabels,
  segmentFormatter,
}: StackedBarLineChartProps) {
  const theme = useTheme();
  const { t: translate } = useTranslation();
  const barSeriesLabel = barLabel ?? translate('progress.chartTotal');
  const lineSeriesLabel = lineLabel ?? translate('progress.avgHeartRate');
  const chartSkin = chartSkinStyle(theme);

  const DEFAULT_STACK_COLORS = [
    theme.colors.status.info,
    theme.colors.status.error,
    theme.colors.status.amber,
    theme.colors.accent.primary,
  ];
  const chartId = useId();
  const { registerChart, unregisterChart, notifyChartActive, tooltipPosition } = useChartTooltip();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [plotWidth, setPlotWidth] = useState(COMBO_CHART_DEFAULT_WIDTH);

  useEffect(() => {
    registerChart(chartId, () => setHoveredIndex(null));
    return () => unregisterChart(chartId);
  }, [chartId, registerChart, unregisterChart]);

  const flatColors: string[] = [
    stackColors?.[0] ?? (theme.colors.accent?.primary as string) ?? DEFAULT_STACK_COLORS[0],
    stackColors?.[1] ?? DEFAULT_STACK_COLORS[1],
    stackColors?.[2] ?? DEFAULT_STACK_COLORS[2],
    stackColors?.[3] ?? DEFAULT_STACK_COLORS[3],
  ];

  const macroTones = chartSkin
    ? new Map([
        [theme.colors.macros.protein.bg, chartSkin.palette[5]],
        [theme.colors.macros.carbs.bg, chartSkin.palette[0]],
        [theme.colors.macros.fat.bg, chartSkin.palette[4]],
        [theme.colors.macros.fiber.bg, chartSkin.palette[1]],
      ])
    : null;
  const colors = chartSkin
    ? flatColors.map((color, index) =>
        stackColors?.[index]
          ? (macroTones?.get(color) ??
            chartSkin.semanticColors.get(color) ??
            chartSkin.palette[index])
          : chartSkin.palette[index]
      )
    : flatColors;
  const lineColorResolved = chartSkin
    ? (chartSkin.semanticColors.get(lineColor ?? '') ?? chartSkin.palette[4])
    : (lineColor ?? theme.colors.text.primary);
  const lineInk = chartLineInk(theme, lineColorResolved);

  if (data.length === 0) {
    return null;
  }

  const maxStackTotal = Math.max(...data.map(sumSegments), 1);
  const stackedMin = stackedDomain?.[0] ?? 0;
  const stackedMax = stackedDomain?.[1] ?? Math.ceil(maxStackTotal * 1.1);
  const stackedRange = stackedMax - stackedMin;
  const lineMin = lineDomain[0];
  const lineMax = lineDomain[1];
  const lineRange = lineMax - lineMin;

  const geometry = getComboChartGeometry(plotWidth, data.length, 1 - innerPadding);

  // Transform line values to stacked scale so line and bars share one y-axis in Victory
  const lineData = data.map((d) => ({
    x: d.x,
    y: (((d.lineValue ?? 0) - lineMin) / lineRange) * stackedRange + stackedMin,
    lineValue: d.lineValue ?? 0,
  }));

  const segmentData = [
    data.map((d) => ({ x: d.x, y: d.segments[0] ?? 0 })),
    data.map((d) => ({ x: d.x, y: d.segments[1] ?? 0 })),
    data.map((d) => ({ x: d.x, y: d.segments[2] ?? 0 })),
    data.map((d) => ({ x: d.x, y: d.segments[3] ?? 0 })),
  ];

  const activeDatum = hoveredIndex != null ? data[hoveredIndex] : null;
  const axisLabelInset = {
    top: COMBO_CHART_PADDING.top - 7,
    bottom: COMBO_CHART_PADDING.bottom - 7,
  };

  return (
    <View className={className} style={{ paddingHorizontal: 4 }}>
      {title || subtitle ? (
        <View className="mb-4">
          {title ? (
            <Text
              className="text-xl font-semibold text-text-primary"
              style={{ fontSize: theme.typography.fontSize.xl }}
            >
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text
              className="text-sm text-text-secondary"
              style={{ fontSize: theme.typography.fontSize.sm, marginTop: 2 }}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      ) : null}

      <ChartFigure
        data={data}
        series={[
          ...stackedChartSeries<StackedBarLineChartDatum>({
            segmentLabels,
            segmentFormatter,
            totalLabel: barSeriesLabel,
            totalFormatter,
          }),
          {
            label: lineSeriesLabel,
            pick: (datum: StackedBarLineChartDatum) => datum.lineValue,
            format: lineFormatter,
          },
        ]}
        accessibilityLabel={accessibilityLabel}
        style={{ height, position: 'relative' }}
      >
        <View
          style={{
            position: 'absolute',
            left: 0,
            ...axisLabelInset,
            width: 28,
            justifyContent: 'space-between',
            zIndex: 10,
          }}
        >
          {[...leftAxisLabels].reverse().map((label, idx) => (
            <Text
              key={`${label}-${idx}`}
              style={{
                fontSize: theme.typography.fontSize.xxs,
                fontWeight: '600',
                color: theme.colors.text.tertiary,
              }}
            >
              {label}
            </Text>
          ))}
        </View>

        <View
          style={{
            position: 'absolute',
            right: 0,
            ...axisLabelInset,
            width: 28,
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            zIndex: 10,
          }}
        >
          {[...rightAxisLabels].reverse().map((label, idx) => (
            <Text
              key={`${label}-${idx}`}
              style={{
                fontSize: theme.typography.fontSize.xxs,
                fontWeight: '600',
                color: theme.colors.text.tertiary,
              }}
            >
              {label}
            </Text>
          ))}
        </View>

        <View
          style={{
            position: 'absolute',
            left: 32,
            right: 32,
            top: 0,
            bottom: 0,
            overflow: 'hidden',
          }}
          onLayout={(e) => {
            if (e.nativeEvent.layout.width > 0) {
              setPlotWidth(e.nativeEvent.layout.width);
            }
          }}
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
                  notifyChartActive(chartId);
                  setHoveredIndex(geometry.indexAt(e.clientX - rect.left));
                },
              } as ViewWithMouseProps)}
            />
          ) : null}
          <VictoryChart
            width={plotWidth}
            height={height}
            padding={COMBO_CHART_PADDING}
            domain={{ x: geometry.xDomain, y: [stackedMin, stackedMax] }}
            style={{ parent: { height, width: '100%' } }}
          >
            <VictoryAxis
              dependentAxis
              tickValues={getAxisTickValues(leftAxisLabels.length, stackedMin, stackedMax)}
              style={{
                axis: { stroke: 'transparent' },
                grid: {
                  stroke: theme.colors.border.light,
                  strokeDasharray: '4,4',
                  strokeWidth: 1,
                },
                ticks: { stroke: 'transparent' },
                tickLabels: { fill: 'transparent' },
              }}
            />
            <VictoryStack colorScale={colors}>
              {segmentData.map((segment, i) => (
                <VictoryBar
                  key={i}
                  data={segment}
                  x="x"
                  y="y"
                  barWidth={geometry.barWidth}
                  cornerRadius={{ top: i === 3 ? 4 : 0 }}
                  style={{
                    data: {
                      fill: colors[i],
                      ...(chartSkin
                        ? { stroke: chartSkin.outlineColor, strokeWidth: chartSkin.outlineWidth }
                        : {}),
                    },
                  }}
                />
              ))}
            </VictoryStack>
            <VictoryLine
              data={lineData}
              x="x"
              y="y"
              interpolation="monotoneX"
              style={{
                data: {
                  stroke: lineColorResolved,
                  strokeWidth: 3,
                  strokeLinecap: 'round',
                },
              }}
            />
            <VictoryScatter
              data={lineData}
              x="x"
              y="y"
              size={geometry.dotRadius}
              style={{
                data: {
                  fill: lineColorResolved,
                  stroke: chartSkin?.outlineColor ?? lineColorResolved,
                  strokeWidth: chartSkin?.outlineWidth ?? 2,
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

          {xAxisLabels && xAxisLabels.length > 0 ? (
            <View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: 20,
              }}
            >
              {xAxisLabels.map((label, index) => (
                <View
                  key={`${label.label}-${index}`}
                  style={{
                    position: 'absolute',
                    left: geometry.labelLeft(label.positionPercent),
                    width: X_AXIS_LABEL_WIDTH,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '500',
                      color: theme.colors.text.tertiary,
                      textAlign: 'center',
                    }}
                    numberOfLines={1}
                  >
                    {label.label}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {interactive && activeDatum ? (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 6,
                ...(tooltipPosition === 'left' ? { left: 6 } : { right: 6 }),
                gap: 4,
                zIndex: 100,
              }}
            >
              <View
                style={{
                  minWidth: 72,
                  height: 32,
                  backgroundColor: theme.colors.background.card,
                  borderRadius: theme.borderRadius.xs,
                  paddingHorizontal: theme.spacing.padding.sm,
                  justifyContent: 'center',
                  alignItems: 'center',
                  boxShadow: `0 2px 4px ${theme.colors.background.scrim15}`,
                }}
              >
                <Text
                  style={{
                    color: theme.colors.text.primary,
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: '700',
                  }}
                >
                  {totalFormatter(sumSegments(activeDatum))}
                </Text>
              </View>
              {activeDatum.lineValue == null ? null : (
                <View
                  style={{
                    minWidth: 72,
                    height: 32,
                    backgroundColor: lineColorResolved,
                    borderRadius: theme.borderRadius.xs,
                    paddingHorizontal: theme.spacing.padding.sm,
                    justifyContent: 'center',
                    alignItems: 'center',
                    boxShadow: `0 2px 4px ${theme.colors.background.scrim20}`,
                  }}
                >
                  <Text
                    style={{
                      color: lineInk,
                      fontSize: theme.typography.fontSize.xs,
                      fontWeight: '700',
                    }}
                  >
                    {lineFormatter(activeDatum.lineValue)}
                  </Text>
                </View>
              )}
            </View>
          ) : null}
        </View>
      </ChartFigure>

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          columnGap: 24,
          rowGap: 4,
          marginTop: 8,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 2 }}>
            {colors.slice(0, 4).map((c, i) => (
              <View
                key={i}
                style={{
                  width: 8,
                  height: 12,
                  borderRadius: 1,
                  backgroundColor: c,
                }}
              />
            ))}
          </View>
          <Text
            style={{
              fontSize: theme.typography.fontSize.xs,
              color: theme.colors.text.tertiary,
            }}
          >
            {barSeriesLabel}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View
            style={{
              width: 16,
              height: 3,
              borderRadius: 2,
              backgroundColor: lineColorResolved,
            }}
          />
          <Text
            style={{
              fontSize: theme.typography.fontSize.xs,
              color: theme.colors.text.tertiary,
            }}
          >
            {lineSeriesLabel}
          </Text>
        </View>
      </View>
    </View>
  );
}
