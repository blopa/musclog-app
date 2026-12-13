import { Fragment, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/hooks/useTheme';

import { chartSkinStyle } from './chartConstants';

export type ActivityRingConfig = {
  progress: number;
  color: string;
  label: string;
  value: string;
};

export type ActivityRingsChartProps = {
  title?: string;
  subtitle?: string;
  rings?: ActivityRingConfig[];
  centerValue?: string;
  centerLabel?: string;
  size?: number;
  trackColor?: string;
  strokeWidth?: number;
  className?: string;
};

const VIEWBOX_SIZE = 100;
const RADII = [40, 30, 20];

export function ActivityRingsChart({
  title,
  subtitle,
  rings,
  centerValue = '82',
  centerLabel,
  size = 224,
  trackColor,
  strokeWidth = 8,
  className,
}: ActivityRingsChartProps) {
  const theme = useTheme();
  const chartSkin = chartSkinStyle(theme);
  const { t } = useTranslation();
  const defaultRings = useMemo<ActivityRingConfig[]>(
    () => [
      {
        progress: 0.8,
        color: theme.colors.status.brandBright,
        label: t('home.activityRings.move'),
        value: '80%',
      },
      {
        progress: 0.65,
        color: theme.colors.status.brandPale,
        label: t('home.activityRings.steps'),
        value: '65%',
      },
      {
        progress: 0.45,
        color: theme.colors.status.purple,
        label: t('home.activityRings.rest'),
        value: '45%',
      },
    ],
    [theme, t]
  );
  const track = trackColor ?? theme.colors.border.light;
  const flatRings = (rings ?? defaultRings).slice(0, 3);
  const displayRings = chartSkin
    ? flatRings.map((ring, index) => ({
        ...ring,
        color: chartSkin.semanticColors.get(ring.color) ?? chartSkin.palette[index],
      }))
    : flatRings;
  const resolvedCenterLabel = centerLabel ?? t('home.activityRings.score');

  return (
    <View className={className} style={{ alignItems: 'center' }}>
      {title != null || subtitle != null ? (
        <View className="mb-6 w-full">
          {title != null ? (
            <Text
              className="text-xl font-semibold text-text-primary"
              style={{ fontSize: theme.typography.fontSize.xl }}
            >
              {title}
            </Text>
          ) : null}
          {subtitle != null ? (
            <Text className="mt-1 text-xs text-text-tertiary" style={{ marginTop: 4 }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
        <Svg
          width={size}
          height={size}
          viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
          style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
        >
          {RADII.map((r, i) => (
            <Circle
              key={`track-${i}`}
              cx={VIEWBOX_SIZE / 2}
              cy={VIEWBOX_SIZE / 2}
              r={r}
              fill="none"
              stroke={track}
              strokeWidth={strokeWidth}
            />
          ))}
          {displayRings.map((ring, i) => {
            const r = RADII[i];
            const circumference = 2 * Math.PI * r;
            const strokeDashoffset = circumference * (1 - Math.max(0, Math.min(1, ring.progress)));
            return (
              <Fragment key={`ring-${i}`}>
                {chartSkin ? (
                  <Circle
                    cx={VIEWBOX_SIZE / 2}
                    cy={VIEWBOX_SIZE / 2}
                    r={r}
                    fill="none"
                    stroke={chartSkin.outlineColor}
                    strokeWidth={strokeWidth + chartSkin.outlineWidth * 2}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                  />
                ) : null}
                <Circle
                  cx={VIEWBOX_SIZE / 2}
                  cy={VIEWBOX_SIZE / 2}
                  r={r}
                  fill="none"
                  stroke={ring.color}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </Fragment>
            );
          })}
        </Svg>
        <View
          style={{
            position: 'absolute',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              fontSize: theme.typography.fontSize['3xl'] ?? 30,
              fontWeight: '700',
              color: theme.colors.text.primary,
              lineHeight: theme.typography.fontSize['3xl'] ?? 30,
            }}
          >
            {centerValue}
          </Text>
          <Text
            className="mt-1 text-xs font-semibold text-text-tertiary"
            style={{ marginTop: 4, fontSize: 10 }}
          >
            {resolvedCenterLabel}
          </Text>
        </View>
      </View>

      {displayRings.length > 0 ? (
        <View
          className="mt-8 w-full flex-row border-t border-border-default pt-6"
          style={{
            borderTopColor: theme.colors.border.light,
            borderTopWidth: 1,
          }}
        >
          {displayRings.map((ring, i) => (
            <View
              key={ring.label}
              style={{
                flex: 1,
                alignItems: 'center',
                borderLeftWidth: i === 0 ? 0 : 1,
                borderRightWidth: i === displayRings.length - 1 ? 0 : 1,
                borderColor: theme.colors.border.light,
              }}
            >
              <Text
                style={{
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: '700',
                  color: ring.color,
                }}
              >
                {ring.value}
              </Text>
              <Text className="text-xs text-text-tertiary" style={{ fontSize: 10, marginTop: 2 }}>
                {ring.label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
