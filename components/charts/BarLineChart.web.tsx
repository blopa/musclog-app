import type { MouseEvent } from 'react';
import { useEffect, useId, useState } from 'react';
import type { ViewProps } from 'react-native';
import { Text, View } from 'react-native';
import { VictoryAxis, VictoryBar, VictoryChart, VictoryLine, VictoryScatter } from 'victory';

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

type ViewWithMouseProps = ViewProps & {
  onClick?: (e: MouseEvent<HTMLElement>) => void;
};

export type BarLineChartDatum = {
  x: number;
  steps: number;
  heartRate: number;
};

export type BarLineChartProps = {
  title?: string;
  subtitle?: string;
  barSeriesLabel?: string;
  lineSeriesLabel?: string;
  data: BarLineChartDatum[];
  height?: number;
  barColor?: string;
  lineColor?: string;
  stepsDomain?: [number, number];
  heartRateDomain?: [number, number];
  leftAxisLabels?: string[];
  rightAxisLabels?: string[];
  xAxisLabels?: XAxisLabel[];
  stepsFormatter?: (value: number) => string;
  heartRateFormatter?: (value: number) => string;
  interactive?: boolean;
  className?: string;
};

const DEFAULT_LEFT_LABELS = ['0', '3k', '6k', '9k', '12k'];
const DEFAULT_RIGHT_LABELS = ['60', '80', '100', '120', '140'];

export function BarLineChart({
  title,
  subtitle,
  barSeriesLabel = 'Steps Taken',
  lineSeriesLabel = 'Avg Heart Rate',
  data,
  height = 256,
  barColor,
  lineColor,
  stepsDomain = [0, 12000],
  heartRateDomain = [60, 140],
  leftAxisLabels = DEFAULT_LEFT_LABELS,
  rightAxisLabels = DEFAULT_RIGHT_LABELS,
  xAxisLabels,
  stepsFormatter,
  heartRateFormatter,
  interactive = true,
  className,
}: BarLineChartProps) {
  const theme = useTheme();
  const chartSkin = chartSkinStyle(theme);
  const { formatInteger } = useFormatAppNumber();
  const resolvedStepsFormatter = stepsFormatter ?? ((v: number) => formatInteger(Math.round(v)));
  const resolvedHeartRateFormatter =
    heartRateFormatter ?? ((v: number) => formatInteger(Math.round(v)));
  const chartId = useId();
  const { registerChart, unregisterChart, notifyChartActive, tooltipPosition } = useChartTooltip();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    registerChart(chartId, () => setHoveredIndex(null));
    return () => unregisterChart(chartId);
  }, [chartId, registerChart, unregisterChart]);

  const barColorResolved = chartSkin
    ? (chartSkin.semanticColors.get(barColor ?? '') ?? chartSkin.palette[0])
    : (barColor ?? theme.colors.accent.primary);
  const lineColorResolved = chartSkin
    ? (chartSkin.semanticColors.get(lineColor ?? '') ?? chartSkin.palette[4])
    : (lineColor ?? theme.colors.text.primary);
  const lineInk = chartSkin
    ? Object.values(theme.skin.tones!).find((tone) => tone.fill === lineColorResolved)!.ink
    : theme.colors.background.card;

  if (data.length === 0) {
    return null;
  }

  const xDomain: [number, number] = [0, data.length - 1];
  const stepsMin = stepsDomain[0];
  const stepsMax = stepsDomain[1];
  const hrMin = heartRateDomain[0];
  const hrMax = heartRateDomain[1];
  const hrRange = hrMax - hrMin;
  const stepsRange = stepsMax - stepsMin;

  // Transform heart rate to steps scale so both plot on same chart
  const lineData = data.map((d) => ({
    x: d.x,
    y: ((d.heartRate - hrMin) / hrRange) * stepsRange + stepsMin,
    heartRate: d.heartRate,
  }));

  const chartXDomain: [number, number] = [xDomain[0], xDomain[1]];

  const activeDatum = hoveredIndex != null ? data[hoveredIndex] : null;
  const chartHeight = height + 128;
  const chartPaddingTop = 6;
  const chartPaddingBottom = 4;
  const padding = { left: 40, right: 0 };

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

      <View style={{ height, position: 'relative' }}>
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: chartPaddingTop,
            bottom: chartPaddingBottom,
            width: 28,
            justifyContent: 'space-between',
            zIndex: 10,
          }}
        >
          {[...leftAxisLabels].reverse().map((label, i) => (
            <Text
              key={`${label}-${i}`}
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
            top: chartPaddingTop,
            bottom: chartPaddingBottom,
            width: 28,
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            zIndex: 10,
          }}
        >
          {[...rightAxisLabels].reverse().map((label, i) => (
            <Text
              key={`${label}-${i}`}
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
                  const chartWidth = rect.width;
                  const x = e.clientX - rect.left;
                  const t = Math.max(0, Math.min(1, x / chartWidth));
                  const index = Math.round(t * (data.length - 1));
                  notifyChartActive(chartId);
                  setHoveredIndex(Math.min(index, data.length - 1));
                },
              } as ViewWithMouseProps)}
            />
          ) : null}
          <VictoryChart
            height={chartHeight}
            padding={{ top: chartPaddingTop, bottom: -chartPaddingBottom, left: 40, right: 0 }}
            domain={{ x: chartXDomain, y: [stepsMin, stepsMax] }}
            minDomain={{ y: stepsMin }}
            maxDomain={{ y: stepsMax }}
            domainPadding={{ x: 40 }}
            style={{ parent: { height: chartHeight, width: '100%', overflow: 'hidden' } }}
          >
            <VictoryAxis
              dependentAxis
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
            <VictoryBar
              data={data}
              x="x"
              y="steps"
              cornerRadius={{ top: 6, bottom: 6 }}
              style={{
                data: {
                  fill: barColorResolved,
                  ...(chartSkin
                    ? { stroke: chartSkin.outlineColor, strokeWidth: chartSkin.outlineWidth }
                    : {}),
                  width: 45,
                },
              }}
            />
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
              size={6}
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
                  {resolvedStepsFormatter(activeDatum.steps)}
                </Text>
              </View>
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
                  {resolvedHeartRateFormatter(activeDatum.heartRate)}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      </View>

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
          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: 2,
              backgroundColor: barColorResolved,
            }}
          />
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
