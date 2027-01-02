import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { Bar, CartesianChart, Line, Scatter } from 'victory-native';

import { useChartTooltip } from '@/context/ChartTooltipContext';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { getXAxisLabelEdgeMargin, XAxisLabel } from '@/utils/chartUtils';

import { chartLineInk, chartSkinStyle } from './chartConstants';
import { ChartFigure } from './ChartFigure';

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

const TOOLTIP_HEIGHT = 32;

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
  stepsFormatter: stepsFormatterProp,
  heartRateFormatter: heartRateFormatterProp,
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
  const stepsFormatter = stepsFormatterProp ?? ((v: number) => formatInteger(Math.round(v)));
  const heartRateFormatter =
    heartRateFormatterProp ?? ((v: number) => formatInteger(Math.round(v)));
  const chartId = useId();
  const { registerChart, unregisterChart, notifyChartActive, tooltipPosition } = useChartTooltip();
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [activeLabelSecondary, setActiveLabelSecondary] = useState<string | null>(null);

  const containerWidthRef = useRef(0);

  useEffect(() => {
    registerChart(chartId, () => {
      setActiveLabel(null);
      setActiveLabelSecondary(null);
    });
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

  const xDomain: [number, number] = [0, data.length - 1];

  const handleTouchAt = (touchX: number) => {
    const w = containerWidthRef.current;
    if (w === 0) {
      return;
    }

    const chartWidth = w - 64;
    if (chartWidth <= 0) {
      return;
    }

    const t = Math.max(0, Math.min(1, touchX / chartWidth));
    const index = Math.round(t * (data.length - 1));
    const idx = Math.min(index, data.length - 1);
    const datum = data[idx];
    if (!datum) {
      return;
    }

    notifyChartActive(chartId);
    setActiveLabel(stepsFormatter(datum.steps));
    setActiveLabelSecondary(datum.heartRate == null ? null : heartRateFormatter(datum.heartRate));
  };

  const chartData = data.map((datum) => ({
    x: datum.x,
    steps: datum.steps,
    heartRate: datum.heartRate ?? 0,
  }));

  const tooltipPillStyle = {
    minWidth: 72,
    height: TOOLTIP_HEIGHT,
    borderRadius: theme.borderRadius.xs,
    paddingHorizontal: theme.spacing.padding.sm,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    shadowColor: theme.colors.text.onAccent,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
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
            format: stepsFormatter,
          },
          {
            label: lineSeriesLabel,
            pick: (datum: BarLineChartDatum) => datum.heartRate,
            format: heartRateFormatter,
          },
        ]}
        accessibilityLabel={accessibilityLabel}
        style={{ height, position: 'relative' }}
        onLayout={(e) => {
          containerWidthRef.current = e.nativeEvent.layout.width;
        }}
      >
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 12,
            bottom: 12,
            width: 28,
            justifyContent: 'space-between',
            zIndex: 2,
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
            top: 12,
            bottom: 12,
            width: 28,
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            zIndex: 2,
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

        <View style={{ position: 'absolute', left: 32, right: 32, top: 0, bottom: 0 }}>
          <CartesianChart
            data={chartData}
            xKey="x"
            yKeys={['steps', 'heartRate']}
            domain={{ x: xDomain }}
            domainPadding={{ left: 12, right: 12, top: 10, bottom: 0 }}
            padding={0}
            yAxis={[
              {
                yKeys: ['steps'],
                domain: stepsDomain,
                axisSide: 'left',
                lineColor: theme.colors.border.light,
                tickCount: 0,
                labelColor: 'transparent',
              },
              {
                yKeys: ['heartRate'],
                domain: heartRateDomain,
                axisSide: 'right',
                lineColor: theme.colors.border.light,
                tickCount: 0,
                labelColor: 'transparent',
              },
            ]}
            xAxis={{
              lineColor: 'transparent',
              labelColor: 'transparent',
              tickCount: 0,
            }}
            frame={{ lineWidth: 0 }}
          >
            {({ points, chartBounds }) => (
              <>
                <Bar
                  points={points.steps}
                  chartBounds={chartBounds}
                  color={barColorResolved}
                  innerPadding={0.35}
                  roundedCorners={{ topLeft: 4, topRight: 4 }}
                />
                <Line
                  points={points.heartRate}
                  curveType="monotoneX"
                  color={lineColorResolved}
                  strokeWidth={2.5}
                  strokeCap="round"
                />
                {chartSkin ? (
                  <Scatter
                    points={points.heartRate}
                    radius={4 + chartSkin.outlineWidth}
                    color={chartSkin.outlineColor}
                    style="fill"
                  />
                ) : null}
                <Scatter
                  points={points.heartRate}
                  radius={4}
                  color={lineColorResolved}
                  style="fill"
                />
              </>
            )}
          </CartesianChart>

          {interactive && activeLabel ? (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 6,
                ...(tooltipPosition === 'left' ? { left: 6 } : { right: 6 }),
                gap: 4,
                zIndex: 10,
              }}
            >
              <View style={[tooltipPillStyle, { backgroundColor: theme.colors.background.card }]}>
                <Text
                  style={{
                    color: theme.colors.text.primary,
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: '700',
                  }}
                >
                  {activeLabel}
                </Text>
              </View>
              {activeLabelSecondary ? (
                <View style={[tooltipPillStyle, { backgroundColor: lineColorResolved }]}>
                  <Text
                    style={{
                      color: lineInk,
                      fontSize: theme.typography.fontSize.xs,
                      fontWeight: '700',
                    }}
                  >
                    {activeLabelSecondary}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {interactive ? (
          <View
            style={{ position: 'absolute', left: 32, right: 32, top: 0, bottom: 0 }}
            onStartShouldSetResponder={() => true}
            onResponderTerminationRequest={() => true}
            onResponderRelease={(e) => handleTouchAt(e.nativeEvent.locationX)}
          />
        ) : null}
      </ChartFigure>

      {xAxisLabels && xAxisLabels.length > 0 ? (
        <View
          style={{
            position: 'relative',
            marginTop: 8,
            height: 20,
            width: '100%',
          }}
        >
          {xAxisLabels.map((label, index) => (
            <View
              key={`${label.label}-${index}`}
              style={{
                position: 'absolute',
                left: `${label.positionPercent}%`,
                width: 40,
                marginLeft: -20,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: '500',
                  color: theme.colors.text.tertiary,
                  textAlign: 'center',
                  marginLeft: getXAxisLabelEdgeMargin(label.positionPercent, 20),
                }}
                numberOfLines={1}
              >
                {label.label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <View
        className="flex-row flex-wrap items-center justify-center gap-x-6 gap-y-1"
        style={{ marginTop: 16 }}
      >
        <View className="flex-row items-center gap-2">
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
        <View className="flex-row items-center gap-2">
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
