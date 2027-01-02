import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { Line, Polygon, Svg, Text as SvgText } from 'react-native-svg';

import { useChartSummary } from '@/hooks/useChartSummary';
import { useTheme } from '@/hooks/useTheme';

import { chartSkinStyle } from './chartConstants';
import type { ChartTextAlternative } from './ChartFigure';

export type SpiderChartProps = ChartTextAlternative & {
  title?: string;
  subtitle?: string;
  axes: string[];
  values: number[];
  dataColor?: string;
  dataFillOpacity?: number;
  centerScore?: number;
  centerScoreLabel?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  primaryFocus?: string;
  areaToImprove?: string;
  gridLevels?: number;
  size?: number;
  className?: string;
};

function vertexAngle(i: number, count: number): number {
  return -90 + (i * 360) / count;
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function vertex(cx: number, cy: number, R: number, i: number, n: number): { x: number; y: number } {
  const angle = degToRad(vertexAngle(i, n));
  return {
    x: cx + R * Math.cos(angle),
    y: cy + R * Math.sin(angle),
  };
}

function polygonPoints(cx: number, cy: number, R: number, n: number): string {
  return Array.from({ length: n }, (_, i) => vertex(cx, cy, R, i, n))
    .map((p) => `${p.x},${p.y}`)
    .join(' ');
}

export function SpiderChart({
  title,
  subtitle,
  axes,
  values,
  dataColor,
  dataFillOpacity = 0.15,
  centerScore,
  centerScoreLabel,
  primaryLabel,
  secondaryLabel,
  primaryFocus,
  areaToImprove,
  gridLevels = 4,
  size = 300,
  className,
  accessibilityLabel,
  formatValue,
}: SpiderChartProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { describeItems } = useChartSummary();
  const chartSkin = chartSkinStyle(theme);

  const DEFAULT_DATA_COLOR = theme.colors.status.brandBright;
  const DEFAULT_GRID_COLOR = theme.colors.border.dark;
  const n = Math.min(axes.length, values.length, 12);
  if (n === 0) {
    return null;
  }

  const spokeLabel =
    accessibilityLabel ??
    (formatValue
      ? describeItems(
          axes.slice(0, n).map((label, i) => ({ label, value: formatValue(values[i]) }))
        )
      : undefined);

  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = size * 0.34;

  const gridColor = theme.colors?.border?.light ?? DEFAULT_GRID_COLOR;
  const gridLineColor = theme.colors.border.default;
  const mutedColor = theme.colors.text.tertiary;
  const textPrimary = theme.colors.text.primary;
  const dataColorResolved = chartSkin
    ? (chartSkin.semanticColors.get(dataColor ?? '') ?? chartSkin.palette[0])
    : (dataColor ?? theme.colors?.accent?.primary ?? DEFAULT_DATA_COLOR);

  const gridPolygons = Array.from({ length: gridLevels }, (_, level) => {
    const r = maxRadius * (1 - (level / gridLevels) * (1 - 0.05));
    return polygonPoints(cx, cy, r, n);
  });

  const radialLines = Array.from({ length: n }, (_, i) => {
    const p = vertex(cx, cy, maxRadius, i, n);
    return { x1: cx, y1: cy, x2: p.x, y2: p.y };
  });

  const dataPoints = Array.from({ length: n }, (_, i) => {
    const v = Math.max(0, Math.min(100, values[i] ?? 0));
    const r = (v / 100) * maxRadius;
    return vertex(cx, cy, r, i, n);
  });
  const dataPointsStr = dataPoints.map((p) => `${p.x},${p.y}`).join(' ');

  const labelRadius = maxRadius + size * 0.09;
  const labelPositions = Array.from({ length: n }, (_, i) => {
    const p = vertex(cx, cy, labelRadius, i, n);
    const angle = vertexAngle(i, n);
    let anchor: 'start' | 'middle' | 'end' = 'middle';
    if (angle > -30 && angle < 30) {
      anchor = 'start';
    } else if (angle > 150 || angle < -150) {
      anchor = 'end';
    }

    const horizontalPadding = size * 0.09;
    const verticalPadding = size * 0.07;
    return {
      x: Math.min(size - horizontalPadding, Math.max(horizontalPadding, p.x)),
      y: Math.min(size - verticalPadding, Math.max(verticalPadding, p.y)),
      anchor,
    };
  });

  return (
    <View className={className}>
      {title != null || subtitle != null ? (
        <View className="mb-4 items-center">
          {title != null ? (
            <Text
              className="text-xl font-semibold text-text-primary"
              style={{ fontSize: theme.typography?.fontSize?.xl ?? 20 }}
            >
              {title}
            </Text>
          ) : null}
          {subtitle != null ? (
            <Text
              className="mt-1 text-sm text-text-tertiary"
              style={{
                fontSize: theme.typography?.fontSize?.sm ?? 14,
                color: mutedColor,
              }}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View
        style={{ width: size, height: size, alignSelf: 'center' }}
        accessible={Boolean(spokeLabel)}
        accessibilityRole={spokeLabel ? 'image' : undefined}
        accessibilityLabel={spokeLabel}
      >
        <Svg
          viewBox={`0 0 ${size} ${size}`}
          width="100%"
          height="100%"
          style={{ overflow: 'visible' }}
        >
          {gridPolygons.map((points, idx) => (
            <Polygon
              key={idx}
              points={points}
              fill="none"
              stroke={gridLineColor}
              strokeWidth={theme.borderWidth.thin}
            />
          ))}
          {radialLines.map((line, idx) => (
            <Line
              key={idx}
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
              stroke={gridLineColor}
              strokeWidth={theme.borderWidth.thin}
            />
          ))}
          {chartSkin ? (
            <Polygon
              points={dataPointsStr}
              fill="none"
              stroke={chartSkin.outlineColor}
              strokeWidth={chartSkin.outlineWidth * 3}
              strokeLinejoin="round"
            />
          ) : null}
          <Polygon
            points={dataPointsStr}
            fill={dataColorResolved}
            fillOpacity={dataFillOpacity}
            stroke={dataColorResolved}
            strokeWidth={chartSkin?.outlineWidth ?? theme.borderWidth.medium}
            strokeLinejoin="round"
          />
          {labelPositions.map((pos, idx) => (
            <SvgText
              key={idx}
              x={pos.x}
              y={pos.y}
              fill={textPrimary}
              fontSize={theme.typography.fontSize.xs}
              fontWeight="600"
              textAnchor={pos.anchor}
              alignmentBaseline="middle"
            >
              {String(axes[idx]).toUpperCase()}
            </SvgText>
          ))}
        </Svg>

        {centerScore != null ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 0,
              bottom: 0,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={{
                width: theme.size['16'],
                height: theme.size['16'],
                borderRadius: theme.borderRadius.full,
                backgroundColor: theme.colors.background.primary,
                borderWidth: theme.borderWidth.thin,
                borderColor: gridColor,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: theme.typography?.fontSize?.lg ?? 18,
                  fontWeight: '700',
                  color: dataColorResolved,
                  lineHeight: theme.typography?.fontSize?.lg ?? 18,
                }}
              >
                {String(centerScore)}
              </Text>
              <Text
                style={{
                  fontSize: theme.typography.fontSize.xxs,
                  color: mutedColor,
                  marginTop: theme.spacing.margin.xs,
                }}
              >
                {centerScoreLabel || t('spiderChart.defaultScoreLabel')}
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      {primaryFocus != null || areaToImprove != null ? (
        <View
          className="mt-8 flex-row gap-4 border-t border-border-default pt-6"
          style={{
            borderTopColor: gridColor,
            borderTopWidth: 1,
          }}
        >
          {primaryFocus != null ? (
            <View
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                gap: theme.spacing.gap.md,
              }}
            >
              <View
                style={{
                  width: theme.size.xs,
                  height: theme.size['8'],
                  borderRadius: theme.borderRadius['2'],
                  backgroundColor: dataColorResolved,
                }}
              />
              <View>
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.xxs,
                    color: mutedColor,
                  }}
                >
                  {primaryLabel || t('spiderChart.primaryFocus')}
                </Text>
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: '700',
                    color: textPrimary,
                  }}
                >
                  {primaryFocus}
                </Text>
              </View>
            </View>
          ) : null}
          {areaToImprove != null ? (
            <View
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                gap: theme.spacing.gap.base,
              }}
            >
              <View
                style={{
                  width: theme.size.xs,
                  height: theme.size['8'],
                  borderRadius: theme.borderRadius['2'],
                  backgroundColor: gridColor,
                }}
              />
              <View>
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.xxs,
                    color: mutedColor,
                  }}
                >
                  {secondaryLabel || t('spiderChart.areaToImprove')}
                </Text>
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: '700',
                    color: textPrimary,
                  }}
                >
                  {areaToImprove}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
