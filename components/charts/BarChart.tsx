import { useEffect, useId, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Bar, CartesianChart } from 'victory-native';

import { useChartTooltip } from '@/context/ChartTooltipContext';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { getXAxisLabelEdgeMargin, XAxisLabel } from '@/utils/chartUtils';

import { chartSkinStyle } from './chartConstants';
import { ChartFigure, type ChartTextAlternative } from './ChartFigure';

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

const TOOLTIP_WIDTH = 90;
const TOOLTIP_HEIGHT = 36;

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
  domainPadding = { left: 20, right: 20, top: 10 },
  interactive = true,
  tooltipFormatter,
  onInteractionStart,
  onInteractionEnd,
  accessibilityLabel,
  formatValue,
  seriesLabel,
}: BarChartProps) {
  const theme = useTheme();
  const chartSkin = chartSkinStyle(theme);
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

  const xMin = xDomain?.[0] ?? Math.min(...data.map((d) => d.x));
  const xMax = xDomain?.[1] ?? Math.max(...data.map((d) => d.x));
  const yMin = yDomain?.[0] ?? 0;
  const yMax = yDomain?.[1] ?? Math.max(...data.map((d) => d.y), 1);

  const handleTouchAt = (touchX: number) => {
    const w = containerWidthRef.current;
    if (w === 0) {
      return;
    }

    const domainX = xMin + (touchX / w) * (xMax - xMin);
    const nearest = data.reduce((prev, curr) =>
      Math.abs(curr.x - domainX) < Math.abs(prev.x - domainX) ? curr : prev
    );
    const label = tooltipFormatter
      ? tooltipFormatter(nearest)
      : (formatValue?.(nearest.y) ?? formatRoundedDecimal(nearest.y, 1));
    notifyChartActive(chartId);
    setActiveLabel(label);
  };

  const barColorResolved = chartSkin
    ? (chartSkin.semanticColors.get(barColor ?? '') ?? chartSkin.palette[0])
    : (barColor ?? theme.colors.accent.primary);
  const chartData = data as { x: number; y: number }[];

  return (
    <View className={className || 'relative w-full'} style={{ marginTop }}>
      <ChartFigure
        data={data}
        series={[
          { label: seriesLabel, pick: (point: BarChartDataPoint) => point.y, format: formatValue },
        ]}
        accessibilityLabel={accessibilityLabel}
        style={{ height, position: 'relative' }}
        onLayout={(e) => {
          containerWidthRef.current = e.nativeEvent.layout.width;
        }}
      >
        <CartesianChart
          data={chartData}
          xKey="x"
          yKeys={['y']}
          domain={{ x: [xMin, xMax], y: [yMin, yMax] }}
          domainPadding={domainPadding}
          padding={0}
          axisOptions={{
            lineColor: showGridLines ? (gridLineColor ?? theme.colors.border.light) : 'transparent',
            labelColor: 'transparent',
          }}
        >
          {({ points, chartBounds }) => (
            <Bar
              points={points.y}
              chartBounds={chartBounds}
              color={barColorResolved}
              innerPadding={innerPadding}
              roundedCorners={{
                topLeft: roundedCornerRadius,
                topRight: roundedCornerRadius,
              }}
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
                left: `${label.positionPercent}%`,
                width: 64,
                marginLeft: -32,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: '500',
                  color: theme.colors.text.tertiary,
                  textAlign: 'center',
                  transform: [{ translateX: getXAxisLabelEdgeMargin(label.positionPercent, 20) }],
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
