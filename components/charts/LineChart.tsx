import { addOpacityToHex } from 'platework/theme/color';
import { useEffect, useId, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Area, CartesianChart, Line, Scatter } from 'victory-native';

import { useChartTooltip } from '@/context/ChartTooltipContext';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { getXAxisLabelEdgeMargin, XAxisLabel } from '@/utils/chartUtils';

import { chartSkinStyle } from './chartConstants';
import { ChartFigure, type ChartTextAlternative } from './ChartFigure';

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

const INTERPOLATION_TO_CURVE: Record<
  NonNullable<LineChartProps['interpolation']>,
  'linear' | 'monotoneX' | 'natural' | 'step' | 'stepAfter' | 'stepBefore'
> = {
  linear: 'linear',
  monotoneX: 'monotoneX',
  monotoneY: 'monotoneX',
  natural: 'natural',
  step: 'step',
  stepBefore: 'stepBefore',
  stepAfter: 'stepAfter',
};

const TOOLTIP_WIDTH = 90;
const TOOLTIP_HEIGHT = 36;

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
  onInteractionStart,
  onInteractionEnd,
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
  const containerWidthRef = useRef(0);
  const pointsPixelRef = useRef<{ x: number | null; y: number | null }[]>([]);
  const activeXPos = useSharedValue(0);
  const activeYPos = useSharedValue(0);

  useEffect(() => {
    registerChart(chartId, () => setActiveLabel(null));
    return () => unregisterChart(chartId);
  }, [chartId, registerChart, unregisterChart]);

  const { formatRoundedDecimal } = useFormatAppNumber();

  const cursorLineStyle = useAnimatedStyle(() => ({
    left: activeXPos.value,
  }));

  const activeDotStyle = useAnimatedStyle(() => ({
    left: activeXPos.value - 6,
    top: activeYPos.value - 6,
  }));

  if (data.length === 0) {
    return null;
  }

  const xDomainFinal = xDomain ?? [0, chartWidth];
  const edgePadding = showLastPoint ? lastPointSize / 2 + lastPointStrokeWidth : 0;
  const yDomainFinal = yDomain ?? [0, chartHeight];
  const curveType = INTERPOLATION_TO_CURVE[interpolation];
  const lineColorResolved = lineTone ?? lineColor ?? theme.colors.accent.primary;
  const areaColorResolved = chartSkin
    ? addOpacityToHex(lineTone!, 0.3)
    : addOpacityToHex(lineColorResolved, areaOpacity);

  const handleTouchAt = (touchX: number) => {
    const w = containerWidthRef.current;
    if (w === 0) {
      return;
    }

    const domainX = xDomainFinal[0] + (touchX / w) * (xDomainFinal[1] - xDomainFinal[0]);
    const nearest = data.reduce((prev, curr) =>
      Math.abs(curr.x - domainX) < Math.abs(prev.x - domainX) ? curr : prev
    );

    const nearestIndex = data.indexOf(nearest);
    const pixelPoint = pointsPixelRef.current[nearestIndex];
    const pixelX =
      pixelPoint?.x ?? ((nearest.x - xDomainFinal[0]) / (xDomainFinal[1] - xDomainFinal[0])) * w;
    const pixelY =
      pixelPoint?.y ??
      ((yDomainFinal[1] - nearest.y) / (yDomainFinal[1] - yDomainFinal[0])) * height;

    // eslint-disable-next-line react-hooks/immutability
    activeXPos.value = pixelX;
    activeYPos.value = pixelY;
    const label = tooltipFormatter
      ? tooltipFormatter(nearest)
      : (formatValue?.(nearest.y) ?? formatRoundedDecimal(nearest.y, 1));

    notifyChartActive(chartId);
    setActiveLabel(label);
  };

  // CartesianChart (victory-native) uses standard math coordinates: y=0 at bottom, y increases upward.
  // Callers provide values where high metric = high y = near top of chart.
  const scatterByX = new Map(scatterData.map((point) => [point.x, point.y]));
  const chartData = data.map((point) => ({
    ...point,
    scatterY: scatterByX.get(point.x) ?? Number.NaN,
  }));

  return (
    <ChartFigure
      data={data}
      series={[
        { label: seriesLabel, pick: (point: LineChartDataPoint) => point.y, format: formatValue },
      ]}
      accessibilityLabel={accessibilityLabel}
      className={className || 'relative w-full'}
      style={{ marginTop }}
    >
      <View
        style={{ height, position: 'relative' }}
        onLayout={(e) => {
          containerWidthRef.current = e.nativeEvent.layout.width;
        }}
      >
        <CartesianChart
          data={chartData}
          xKey="x"
          yKeys={['y', 'scatterY']}
          domain={{ x: xDomainFinal, y: yDomainFinal }}
          padding={{ left: 0, right: edgePadding, top: edgePadding, bottom: 0 }}
          axisOptions={{
            lineColor: showGridLines ? (gridLineColor ?? theme.colors.border.light) : 'transparent',
            labelColor: 'transparent',
          }}
        >
          {({ points, chartBounds }) => {
            pointsPixelRef.current = points.y.map((p) => ({
              x: p.x,
              y: p.y ?? null,
            }));

            return (
              <>
                <Area
                  points={points.y}
                  y0={chartBounds.bottom}
                  curveType={curveType}
                  color={areaColorResolved}
                />
                <Line
                  points={points.y}
                  curveType={curveType}
                  color={lineColorResolved}
                  strokeWidth={lineWidth}
                  strokeCap="round"
                />
                {chartSkin && scatterData.length > 0 ? (
                  <Scatter
                    points={points.scatterY.filter((point) => point.y !== null)}
                    radius={scatterRadius + chartSkin.outlineWidth}
                    color={chartSkin.outlineColor}
                    style="fill"
                  />
                ) : null}
                {scatterData.length > 0 ? (
                  <Scatter
                    points={points.scatterY.filter((point) => point.y !== null)}
                    radius={scatterRadius}
                    color={scatterTone ?? scatterColor ?? theme.colors.text.tertiary}
                    style="fill"
                  />
                ) : null}
                {showLastPoint && points.y.length > 0 ? (
                  <>
                    <Scatter
                      points={points.y.slice(-1)}
                      radius={lastPointSize / 2 + (chartSkin?.outlineWidth ?? lastPointStrokeWidth)}
                      color={
                        chartSkin?.outlineColor ??
                        lastPointStrokeColor ??
                        theme.colors.background.card
                      }
                      style="fill"
                    />
                    <Scatter
                      points={points.y.slice(-1)}
                      radius={lastPointSize / 2}
                      color={lineTone ?? lineColorResolved}
                      style="fill"
                    />
                  </>
                ) : null}
              </>
            );
          }}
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
          <>
            <Animated.View
              pointerEvents="none"
              style={[
                cursorLineStyle,
                {
                  position: 'absolute',
                  width: 1,
                  top: 0,
                  bottom: 0,
                  backgroundColor: theme.colors.border.light,
                  opacity: 0.8,
                },
              ]}
            />
            <Animated.View
              pointerEvents="none"
              style={[
                activeDotStyle,
                {
                  position: 'absolute',
                  width: 12,
                  height: 12,
                  borderRadius: theme.borderRadius.full,
                  backgroundColor: lineTone ?? lineColorResolved,
                  borderWidth: chartSkin?.outlineWidth ?? 2,
                  borderColor: chartSkin?.outlineColor ?? theme.colors.background.card,
                },
              ]}
            />
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 6,
                ...(tooltipPosition === 'left' ? { left: 6 } : { right: 6 }),
                minWidth: Math.max(TOOLTIP_WIDTH, 140),
                minHeight: TOOLTIP_HEIGHT,
                backgroundColor: theme.colors.background.card,
                borderRadius: theme.borderRadius.xs,
                paddingHorizontal: theme.spacing.padding.sm,
                paddingVertical: theme.spacing.padding['1half'],
                shadowColor: theme.colors.shadow,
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
                numberOfLines={3}
              >
                {activeLabel}
              </Text>
            </View>
          </>
        ) : null}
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
              }}
            >
              {label}
            </Text>
          );
        })}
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
    </ChartFigure>
  );
}
