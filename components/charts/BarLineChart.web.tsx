import type { MouseEvent } from 'react';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ViewProps } from 'react-native';
import { Text, View } from 'react-native';
import { VictoryAxis, VictoryBar, VictoryChart, VictoryLine, VictoryScatter } from 'victory';

import { useChartTooltip } from '@/context/ChartTooltipContext';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { X_AXIS_LABEL_WIDTH, XAxisLabel } from '@/utils/chartUtils';
import {
  COMBO_CHART_DEFAULT_WIDTH,
  COMBO_CHART_PADDING,
  getAxisTickValues,
  getComboChartGeometry,
} from '@/utils/comboChartGeometry';

import { chartLineInk, chartSkinStyle } from './chartConstants';
import { ChartFigure } from './ChartFigure';

type ViewWithMouseProps = ViewProps & {
  onClick?: (e: MouseEvent<HTMLElement>) => void;
};

export type BarLineChartDatum = {
  x: number;
  steps: number;
  heartRate: number | null;
};

export type BarLineChartProps = {
  accessibilityLabel?: string;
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
  barSeriesLabel: barLabel,
  lineSeriesLabel: lineLabel,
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
  accessibilityLabel,
}: BarLineChartProps) {
  const theme = useTheme();
  const { t: translate } = useTranslation();
  const barSeriesLabel = barLabel ?? translate('home.dailyStats.steps');
  const lineSeriesLabel = lineLabel ?? translate('progress.avgHeartRate');
  const chartSkin = chartSkinStyle(theme);
  const { formatInteger } = useFormatAppNumber();
  const resolvedStepsFormatter = stepsFormatter ?? ((v: number) => formatInteger(Math.round(v)));
  const resolvedHeartRateFormatter =
    heartRateFormatter ?? ((v: number) => formatInteger(Math.round(v)));
  const chartId = useId();
  const { registerChart, unregisterChart, notifyChartActive, tooltipPosition } = useChartTooltip();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [plotWidth, setPlotWidth] = useState(COMBO_CHART_DEFAULT_WIDTH);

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
  const lineInk = chartLineInk(theme, lineColorResolved);

  if (data.length === 0) {
    return null;
  }

  const geometry = getComboChartGeometry(plotWidth, data.length, 0.65);
  const barRadius = Math.min(6, geometry.barWidth / 2);
  const stepsMin = stepsDomain[0];
  const stepsMax = stepsDomain[1];
  const hrMin = heartRateDomain[0];
  const hrMax = heartRateDomain[1];
  const hrRange = hrMax - hrMin;
  const stepsRange = stepsMax - stepsMin;

  // Transform heart rate to steps scale so both plot on same chart
  const lineData = data.map((d) => ({
    x: d.x,
    y: (((d.heartRate ?? 0) - hrMin) / hrRange) * stepsRange + stepsMin,
    heartRate: d.heartRate ?? 0,
  }));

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
          {
            label: barSeriesLabel,
            pick: (datum: BarLineChartDatum) => datum.steps,
            format: resolvedStepsFormatter,
          },
          {
            label: lineSeriesLabel,
            pick: (datum: BarLineChartDatum) => datum.heartRate,
            format: resolvedHeartRateFormatter,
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
            ...axisLabelInset,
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
            domain={{ x: geometry.xDomain, y: [stepsMin, stepsMax] }}
            style={{ parent: { height, width: '100%' } }}
          >
            <VictoryAxis
              dependentAxis
              tickValues={getAxisTickValues(leftAxisLabels.length, stepsMin, stepsMax)}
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
              cornerRadius={{ top: barRadius, bottom: barRadius }}
              style={{
                data: {
                  fill: barColorResolved,
                  ...(chartSkin
                    ? { stroke: chartSkin.outlineColor, strokeWidth: chartSkin.outlineWidth }
                    : {}),
                  width: geometry.barWidth,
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
                  {resolvedStepsFormatter(activeDatum.steps)}
                </Text>
              </View>
              {activeDatum.heartRate == null ? null : (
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
