import React, { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { Area, CartesianChart, Line, Scatter } from 'victory-native';

import { useChartTooltip } from '@/context/ChartTooltipContext';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { getXAxisLabelEdgeMargin, XAxisLabel } from '@/utils/chartUtils';

import {
  AREA_TOOLTIP_HEIGHT as TOOLTIP_HEIGHT,
  AREA_TOOLTIP_WIDTH as TOOLTIP_WIDTH,
  chartSkinStyle,
} from './chartConstants';
import { ChartFigure, type ChartTextAlternative, type ChartValueFormatter } from './ChartFigure';

function toPointsArray(
  pts: { x: number; y: number }[]
): { x: number; y: number; xValue: number; yValue: number }[] {
  return pts.map((p) => ({ x: p.x, y: p.y, xValue: p.x, yValue: p.y }));
}

export type AreaChartDatum = { x: number; [key: string]: number };

export type AreaChartSeriesConfig = {
  key: string;
  label: string;
  color: string;
  value?: string;
  format?: ChartValueFormatter;
};

export type AreaChartProps = ChartTextAlternative & {
  title?: string;
  subtitle?: string;
  data: AreaChartDatum[];
  series: AreaChartSeriesConfig[];
  height?: number;
  xDomain?: [number, number];
  yDomain?: [number, number];
  xAxisLabels?: XAxisLabel[];
  yAxisLabels?: { label: string; yDomainValue: number }[];
  peak?: { seriesKey: string; pointIndex: number; label?: string };
  showGridLines?: boolean;
  gridLineColor?: string;
  areaOpacity?: number;
  marginTop?: number;
  marginBottom?: number;
  className?: string;
  interactive?: boolean;
  tooltipFormatter?: (point: AreaChartDatum) => string;
};

const PEAK_MARKER_R = 4;
const PEAK_LABEL_WIDTH = 40;
const PEAK_LABEL_HEIGHT = 24;

function PeakMarker({
  seriesPoints,
  pointIndex,
  color,
  radius = PEAK_MARKER_R,
}: {
  seriesPoints: { x: number; y: number }[] | undefined;
  pointIndex: number;
  color: string;
  radius?: number;
}) {
  const peakPixel = seriesPoints?.[pointIndex];

  return peakPixel ? (
    <Scatter points={toPointsArray([peakPixel])} radius={radius} color={color} style="fill" />
  ) : null;
}

export function AreaChart({
  title,
  subtitle,
  data,
  series: inputSeries,
  height = 256,
  xDomain,
  yDomain = [0, 100],
  xAxisLabels,
  yAxisLabels,
  peak,
  showGridLines = true,
  gridLineColor,
  areaOpacity = 0.35,
  marginTop = 8,
  marginBottom = 8,
  className,
  interactive = true,
  tooltipFormatter,
  accessibilityLabel,
  formatValue,
}: AreaChartProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const chartSkin = chartSkinStyle(theme);
  const series = chartSkin
    ? inputSeries.map((item, index) => ({
        ...item,
        color:
          chartSkin.semanticColors.get(item.color) ??
          chartSkin.palette[index % chartSkin.palette.length],
      }))
    : inputSeries;
  const chartId = useId();
  const { registerChart, unregisterChart, notifyChartActive, tooltipPosition } = useChartTooltip();
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const containerWidthRef = useRef(0);
  const [chartWidth, setChartWidth] = useState(0);

  useEffect(() => {
    registerChart(chartId, () => setActiveLabel(null));
    return () => unregisterChart(chartId);
  }, [chartId, registerChart, unregisterChart]);

  const { formatRoundedDecimal } = useFormatAppNumber();

  if (data.length === 0 || series.length === 0) {
    return null;
  }

  const yKeys = series.map((s) => s.key);
  const xDomainFinal: [number, number] = xDomain ?? [data[0].x, data[data.length - 1].x];
  const lineColorResolved = gridLineColor ?? theme.colors.border.light;

  const withAlpha = (hex: string, alpha: number): string => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  };

  const chartData = data as Record<string, number>[];

  const peakSeries = peak ? series.find((s) => s.key === peak.seriesKey) : null;
  const peakDataX = peak && data[peak.pointIndex] != null ? data[peak.pointIndex].x : null;

  const handleTouchAt = (touchX: number) => {
    const w = containerWidthRef.current;
    if (w === 0) {
      return;
    }

    const domainX = xDomainFinal[0] + (touchX / w) * (xDomainFinal[1] - xDomainFinal[0]);
    const nearest = data.reduce((prev, curr) =>
      Math.abs(curr.x - domainX) < Math.abs(prev.x - domainX) ? curr : prev
    );
    const label = tooltipFormatter
      ? tooltipFormatter(nearest)
      : series
          .map((s) => {
            const format = s.format ?? formatValue;
            return t('common.labelColonValue', {
              label: s.label,
              value: format?.(nearest[s.key] ?? 0) ?? formatRoundedDecimal(nearest[s.key] ?? 0, 1),
            });
          })
          .join('\n');
    notifyChartActive(chartId);
    setActiveLabel(label);
  };

  return (
    <View className={className} style={{ marginTop }}>
      {title != null || subtitle != null ? (
        <View style={{ marginBottom: 0 }}>
          {title != null ? (
            <Text
              className="text-xl font-semibold text-text-primary"
              style={{ fontSize: theme.typography.fontSize.xl }}
            >
              {title}
            </Text>
          ) : null}
          {subtitle != null ? (
            <Text
              className="mt-0.5 text-sm text-text-secondary"
              style={{ fontSize: theme.typography.fontSize.sm, marginTop: 2 }}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      ) : null}

      <ChartFigure
        data={data}
        series={series.map((s) => ({
          label: s.label,
          pick: (datum: AreaChartDatum) => datum[s.key],
          format: s.format ?? formatValue,
        }))}
        accessibilityLabel={accessibilityLabel}
        style={{ height, position: 'relative' }}
      >
        {yAxisLabels != null && yAxisLabels.length > 0 ? (
          <View
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: marginBottom + 4,
              width: 20,
              justifyContent: 'space-between',
              zIndex: 2,
            }}
          >
            {yAxisLabels.map(({ label }, i) => (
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
        ) : null}

        <View
          style={{
            position: 'absolute',
            left: 20,
            right: 20,
            top: 0,
            bottom: marginBottom + 4,
          }}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            setChartWidth(w);
            containerWidthRef.current = w;
          }}
        >
          <CartesianChart
            data={chartData}
            xKey="x"
            yKeys={yKeys}
            domain={{ x: xDomainFinal, y: yDomain }}
            padding={0}
            domainPadding={{ left: 0, right: 0, top: 10, bottom: 0 }}
            axisOptions={{
              lineColor: showGridLines ? lineColorResolved : 'transparent',
              labelColor: 'transparent',
            }}
          >
            {({ points, chartBounds }) => (
              <>
                {series.map((s, idx) => {
                  const pts = (points as Record<string, { x: number; y: number }[]>)[s.key];
                  if (!pts || pts.length === 0) {
                    return null;
                  }

                  const fillColor = withAlpha(s.color, areaOpacity);
                  const pointsArray = toPointsArray(pts);
                  return (
                    <React.Fragment key={s.key}>
                      <Area
                        points={pointsArray}
                        y0={chartBounds.bottom}
                        curveType="monotoneX"
                        color={fillColor}
                      />
                      <Line
                        points={pointsArray}
                        curveType="monotoneX"
                        color={s.color}
                        strokeWidth={idx === series.length - 1 ? 2.5 : 2}
                        strokeCap="round"
                      />
                    </React.Fragment>
                  );
                })}
                {peak != null && peakSeries != null ? (
                  <>
                    {chartSkin ? (
                      <PeakMarker
                        seriesPoints={
                          (points as Record<string, { x: number; y: number }[]>)[peak.seriesKey]
                        }
                        pointIndex={peak.pointIndex}
                        color={chartSkin.outlineColor}
                        radius={PEAK_MARKER_R + chartSkin.outlineWidth}
                      />
                    ) : null}
                    <PeakMarker
                      seriesPoints={
                        (points as Record<string, { x: number; y: number }[]>)[peak.seriesKey]
                      }
                      pointIndex={peak.pointIndex}
                      color={chartSkin ? peakSeries.color : theme.colors.text.primary}
                    />
                  </>
                ) : null}
              </>
            )}
          </CartesianChart>
        </View>

        {interactive ? (
          <View
            style={{ position: 'absolute', top: 0, left: 20, right: 20, bottom: marginBottom + 4 }}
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
              minHeight: TOOLTIP_HEIGHT,
              backgroundColor: theme.colors.background.card,
              borderRadius: theme.borderRadius.xs,
              paddingHorizontal: theme.spacing.padding.sm,
              paddingVertical: theme.spacing.padding.sm,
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
                fontSize: theme.typography.fontSize.xxs,
                fontWeight: '600',
                textAlign: 'center',
              }}
            >
              {activeLabel}
            </Text>
          </View>
        ) : null}

        {peak != null && peak.label != null && peakDataX != null && chartWidth > 0 ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left:
                20 +
                ((peakDataX - xDomainFinal[0]) / (xDomainFinal[1] - xDomainFinal[0] || 1)) *
                  chartWidth -
                PEAK_LABEL_WIDTH / 2,
              top: 0,
              width: PEAK_LABEL_WIDTH,
              height: PEAK_LABEL_HEIGHT,
              backgroundColor: theme.colors.text.primary,
              borderRadius: theme.borderRadius.xs,
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: theme.colors.shadow,
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.15,
              shadowRadius: 4,
              elevation: 4,
              zIndex: 10,
            }}
          >
            <Text
              style={{
                fontSize: 9,
                fontWeight: '700',
                color: theme.colors.background.primary,
              }}
            >
              {peak.label}
            </Text>
          </View>
        ) : null}
      </ChartFigure>

      {xAxisLabels != null && xAxisLabels.length > 0 ? (
        <View
          style={{
            position: 'relative',
            marginTop: 4,
            paddingLeft: 20,
            paddingRight: 20,
            height: 20,
            width: '100%',
          }}
        >
          {xAxisLabels.map((label, index) => (
            <View
              key={`${label.label}-${index}`}
              style={{
                position: 'absolute',
                left: 20 + (label.positionPercent / 100) * chartWidth,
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

      {series.length > 0 ? (
        <View
          className="flex-row justify-around border-t border-border-default"
          style={{
            marginTop: 8,
            paddingTop: 8,
            borderTopColor: theme.colors.border.light,
            borderTopWidth: 1,
          }}
        >
          {series.map((s, idx) => (
            <View
              key={s.key}
              style={{
                flex: 1,
                alignItems: 'center',
                borderLeftWidth: idx === 0 ? 0 : 1,
                borderRightWidth: idx === series.length - 1 ? 0 : 1,
                borderColor: theme.colors.border.light,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  marginBottom: 4,
                }}
              >
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: s.color,
                  }}
                />
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.xxs,
                    color: theme.colors.text.tertiary,
                  }}
                >
                  {s.label}
                </Text>
              </View>
              {s.value != null ? (
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: '700',
                    color: theme.colors.text.primary,
                  }}
                >
                  {s.value}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
