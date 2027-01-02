import { useEffect, useId, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { CartesianChart, StackedBar } from 'victory-native';

import { useChartTooltip } from '@/context/ChartTooltipContext';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { getXAxisLabelEdgeMargin, XAxisLabel } from '@/utils/chartUtils';

import {
  chartSkinStyle,
  STACKED_BAR_TOOLTIP_HEIGHT as TOOLTIP_HEIGHT,
  STACKED_BAR_TOOLTIP_WIDTH as TOOLTIP_WIDTH,
} from './chartConstants';
import { ChartFigure, type ChartTextAlternative, stackedChartSeries } from './ChartFigure';

export type StackedBarChartDatum = {
  x: number;
  segments: [number, number?, number?, number?];
};

export type StackedBarChartProps = ChartTextAlternative & {
  segmentLabels?: readonly string[];
  data: StackedBarChartDatum[];
  height?: number;
  stackColors?: [string, string?, string?, string?];
  innerPadding?: number;
  showGridLines?: boolean;
  gridLineColor?: string;
  xDomain?: [number, number];
  yDomain?: [number, number];
  xAxisLabels?: XAxisLabel[];
  yAxisLabels?: { label: string; yDomainValue: number }[];
  marginTop?: number;
  marginBottom?: number;
  showTotalLabels?: boolean;
  totalLabelFormatter?: (total: number, datum: StackedBarChartDatum) => string;
  className?: string;
  domainPadding?: { left?: number; right?: number; top?: number; bottom?: number };
  interactive?: boolean;
  tooltipFormatter?: (point: StackedBarChartDatum) => string;
};

export function StackedBarChart({
  data,
  height = 192,
  stackColors,
  innerPadding = 0.2,
  showGridLines = true,
  gridLineColor,
  xDomain,
  yDomain,
  xAxisLabels,
  yAxisLabels,
  marginTop = 16,
  marginBottom = 16,
  showTotalLabels = false,
  totalLabelFormatter,
  className,
  domainPadding = { left: 20, right: 20, top: 10 },
  interactive = true,
  tooltipFormatter,
  accessibilityLabel,
  formatValue,
  segmentLabels,
}: StackedBarChartProps) {
  const theme = useTheme();
  const chartSkin = chartSkinStyle(theme);

  const DEFAULT_COLORS = [
    theme.colors.status.info,
    theme.colors.status.error,
    theme.colors.status.amber,
    theme.colors.accent.primary,
  ];
  const chartId = useId();
  const { registerChart, unregisterChart, notifyChartActive, tooltipPosition } = useChartTooltip();
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const containerWidthRef = useRef(0);

  useEffect(() => {
    registerChart(chartId, () => setActiveLabel(null));
    return () => unregisterChart(chartId);
  }, [chartId, registerChart, unregisterChart]);

  const { formatRoundedDecimal } = useFormatAppNumber();

  if (data.length === 0) {
    return null;
  }

  const flatColors: string[] = [
    stackColors?.[0] ?? theme.colors.accent.primary ?? DEFAULT_COLORS[0],
    stackColors?.[1] ?? DEFAULT_COLORS[1],
    stackColors?.[2] ?? DEFAULT_COLORS[2],
    stackColors?.[3] ?? DEFAULT_COLORS[3],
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
  // victory-native StackedBar expects raw segment values; it handles stacking internally
  const chartData: { x: number; seg0: number; seg1: number; seg2: number; seg3: number }[] =
    data.map((d) => ({
      x: d.x,
      seg0: d.segments[0] ?? 0,
      seg1: d.segments[1] ?? 0,
      seg2: d.segments[2] ?? 0,
      seg3: d.segments[3] ?? 0,
    }));

  const xMin = xDomain?.[0] ?? Math.min(...data.map((d) => d.x));
  const xMax = xDomain?.[1] ?? Math.max(...data.map((d) => d.x));

  const maxTotal = Math.max(
    ...data.map(
      (d) =>
        (d.segments[0] ?? 0) + (d.segments[1] ?? 0) + (d.segments[2] ?? 0) + (d.segments[3] ?? 0)
    ),
    1
  );
  const yMin = yDomain?.[0] ?? 0;
  const yMax = yDomain?.[1] ?? maxTotal;

  const handleTouchAt = (touchX: number) => {
    const w = containerWidthRef.current;
    if (w === 0) {
      return;
    }

    const domainX = xMin + (touchX / w) * (xMax - xMin);
    const nearest = data.reduce((prev, curr) =>
      Math.abs(curr.x - domainX) < Math.abs(prev.x - domainX) ? curr : prev
    );
    const total =
      (nearest.segments[0] ?? 0) +
      (nearest.segments[1] ?? 0) +
      (nearest.segments[2] ?? 0) +
      (nearest.segments[3] ?? 0);
    const label = tooltipFormatter
      ? tooltipFormatter(nearest)
      : (formatValue?.(total) ?? formatRoundedDecimal(total, 1));
    notifyChartActive(chartId);
    setActiveLabel(label);
  };

  return (
    <View className={className} style={{ marginTop }}>
      <ChartFigure
        data={data}
        series={stackedChartSeries<StackedBarChartDatum>({
          segmentLabels,
          segmentFormatter: formatValue,
          totalFormatter: formatValue,
        })}
        accessibilityLabel={accessibilityLabel}
        style={{ height, position: 'relative' }}
        onLayout={(e) => {
          containerWidthRef.current = e.nativeEvent.layout.width;
        }}
      >
        <CartesianChart
          data={chartData}
          xKey="x"
          yKeys={['seg0', 'seg1', 'seg2', 'seg3']}
          domain={{ x: [xMin, xMax], y: [yMin, yMax] }}
          domainPadding={domainPadding}
          padding={0}
          axisOptions={{
            lineColor: showGridLines ? (gridLineColor ?? theme.colors.border.light) : 'transparent',
            labelColor: 'transparent',
          }}
        >
          {({ points, chartBounds }) => (
            <StackedBar
              points={[points.seg0, points.seg1, points.seg2, points.seg3]}
              chartBounds={chartBounds}
              innerPadding={innerPadding}
              colors={colors}
              barOptions={({ isTop }) =>
                isTop ? { roundedCorners: { topLeft: 4, topRight: 4 } } : {}
              }
            />
          )}
        </CartesianChart>

        {interactive ? (
          <View
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
            onStartShouldSetResponder={() => true}
            onResponderTerminationRequest={() => true}
            onResponderRelease={(e) => handleTouchAt(e.nativeEvent.locationX)}
          />
        ) : null}

        {interactive && activeLabel ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 6,
              ...(tooltipPosition === 'left' ? { left: 6 } : { right: 6 }),
              minWidth: TOOLTIP_WIDTH,
              height: TOOLTIP_HEIGHT,
              backgroundColor: theme.colors.background.card,
              borderRadius: theme.borderRadius.xs,
              paddingHorizontal: theme.spacing.padding.sm,
              paddingVertical: theme.spacing.padding['1half'],
              shadowColor: theme.colors.text.onAccent,
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.15,
              shadowRadius: 4,
              elevation: 4,
              zIndex: 10,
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

        {yAxisLabels?.map(({ label, yDomainValue }, i) => {
          const yRange = yMax - yMin;
          const topOffset = (1 - (yDomainValue - yMin) / yRange) * height;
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
              }}
            >
              {label}
            </Text>
          );
        })}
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
    </View>
  );
}
