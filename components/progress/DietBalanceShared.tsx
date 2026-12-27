import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  DIET_BALANCE_BAND_KEYS,
  DIET_BALANCE_COMPONENT_KEYS,
  DIET_BALANCE_OPPORTUNITY_KEYS,
  formatTrendText,
  getBandToneColor,
} from '@/components/progress/dietBalanceCopy';
import { useTheme } from '@/hooks/useTheme';
import type {
  DietQualityComponentId,
  DietQualityComponentResult,
  DietQualityMissingFood,
  DietQualityScoreSummary,
  DietQualityTrend,
} from '@/utils/dietQuality/types';

export function DietBalanceBar({
  height = 'sm',
  fillPercent,
  known = true,
  fillColor,
  platedOutline,
}: {
  height?: 'sm' | 'md';
  fillPercent: number;
  known?: boolean;
  fillColor?: string;
  platedOutline?: string;
}) {
  const theme = useTheme();

  if (!known) {
    return (
      <View
        className={height === 'md' ? 'h-2 w-full rounded-full' : 'h-1.5 w-full rounded-full'}
        style={{
          backgroundColor: theme.colors.background.tint,
          borderWidth: 1,
          borderStyle: 'dashed',
          borderColor: theme.colors.border.default,
        }}
      />
    );
  }

  const clampedPercent = Math.min(100, Math.max(0, fillPercent));

  return (
    <View
      className={
        height === 'md'
          ? 'h-2 w-full overflow-hidden rounded-full bg-bg-tint'
          : 'h-1.5 w-full overflow-hidden rounded-full bg-bg-tint'
      }
      style={
        platedOutline
          ? {
              borderWidth: 1,
              borderColor: platedOutline,
              backgroundColor: theme.colors.background.primary,
            }
          : undefined
      }
    >
      <View
        className="h-full rounded-full"
        style={{
          width: `${clampedPercent}%`,
          backgroundColor: fillColor ?? theme.colors.accent.primary,
        }}
      />
    </View>
  );
}

export function DietComponentRow({
  component,
  compact = true,
  targetLine,
  coverageLine,
  platedOutline,
  formatInteger,
  formatRoundedDecimal,
}: {
  component: DietQualityComponentResult;
  compact?: boolean;
  targetLine?: string | null;
  coverageLine?: string | null;
  platedOutline?: string;
  formatInteger: (value: number) => string;
  formatRoundedDecimal: (value: number, fractionDigits: number) => string;
}) {
  const { t } = useTranslation();
  const known = component.known && component.earnedPoints !== null;
  const fillPercent =
    known && component.earnedPoints !== null && component.maxPoints > 0
      ? Math.min(100, Math.max(0, (component.earnedPoints / component.maxPoints) * 100))
      : 0;

  const pointsText =
    known && component.earnedPoints !== null
      ? t('dietBalance.pointsPair', {
          earned: formatRoundedDecimal(component.earnedPoints, 1),
          max: formatInteger(component.maxPoints),
        })
      : t('dietBalance.notTracked');

  const compactPointsClass = known
    ? 'shrink-0 text-xs tabular-nums text-text-secondary'
    : 'shrink-0 text-xs tabular-nums text-text-tertiary';
  const detailPointsClass = known
    ? 'shrink-0 text-sm font-medium tabular-nums text-text-primary'
    : 'shrink-0 text-sm font-medium tabular-nums text-text-tertiary';
  const pointsClass = compact ? compactPointsClass : detailPointsClass;

  return (
    <View className={compact ? 'gap-1' : 'gap-1.5'}>
      <View className="flex-row items-center justify-between gap-2">
        <Text
          className={
            compact
              ? 'min-w-0 flex-1 text-xs font-medium text-text-primary'
              : 'min-w-0 flex-1 text-sm font-semibold text-text-primary'
          }
        >
          {t(DIET_BALANCE_COMPONENT_KEYS[component.id])}
        </Text>
        <Text className={pointsClass}>{pointsText}</Text>
      </View>

      <DietBalanceBar
        height={compact ? 'sm' : 'md'}
        fillPercent={fillPercent}
        known={known}
        platedOutline={platedOutline}
      />

      {targetLine ? <Text className="text-xs text-text-secondary">{targetLine}</Text> : null}
      {coverageLine ? <Text className="text-xs text-text-tertiary">{coverageLine}</Text> : null}
    </View>
  );
}

export function DietBalanceScoreHero({
  summary,
  trend,
  variant,
  formatInteger,
  platedOutline,
  children,
}: {
  summary: DietQualityScoreSummary;
  trend: DietQualityTrend | null;
  variant: 'card' | 'modal';
  formatInteger: (value: number) => string;
  platedOutline?: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (
    summary.status !== 'scored' ||
    summary.score === null ||
    summary.band === null ||
    summary.coverageBadge === null
  ) {
    return null;
  }

  const bandColor = getBandToneColor(summary.band, theme);
  const coverageLabel =
    summary.coverageBadge === 'high'
      ? t('dietBalance.coverage.high')
      : t('dietBalance.coverage.partial', {
          judged: formatInteger(Math.round(summary.judgedPoints)),
          total: formatInteger(Math.round(summary.totalPossiblePoints)),
        });

  const calloutBorderStyle = platedOutline
    ? {
        borderWidth: theme.skin.outline.regular,
        borderColor: platedOutline,
      }
    : undefined;

  const scoreReadout = (
    <View className="flex-row items-baseline gap-1">
      <Text className="text-4xl font-bold tabular-nums text-text-primary">
        {formatInteger(Math.round(summary.score))}
      </Text>
      <Text className="text-sm font-medium text-text-secondary">
        {t('dietBalance.outOf100', { max: formatInteger(100) })}
      </Text>
    </View>
  );

  const pills = (
    <View className="flex-row flex-wrap items-center gap-1.5">
      <View
        className={
          variant === 'modal'
            ? 'rounded-tag bg-bg-tint px-2.5 py-1'
            : 'rounded-tag bg-bg-tint px-2 py-0.5'
        }
        style={{
          borderWidth: 1,
          borderColor: platedOutline ?? bandColor,
        }}
      >
        <Text className="text-xs font-semibold" style={{ color: bandColor }}>
          {t(DIET_BALANCE_BAND_KEYS[summary.band])}
        </Text>
      </View>

      <View
        className={
          variant === 'modal'
            ? 'rounded-tag bg-bg-tint px-2.5 py-1'
            : 'rounded-tag bg-bg-tint px-2 py-0.5'
        }
        style={
          platedOutline
            ? {
                borderWidth: 1,
                borderColor: platedOutline,
              }
            : undefined
        }
      >
        <Text className="text-xs font-medium text-text-secondary">{coverageLabel}</Text>
      </View>
    </View>
  );

  const opportunityCallout =
    summary.topOpportunity !== null ? (
      <View className="gap-0.5 rounded-control bg-bg-tint p-3" style={calloutBorderStyle}>
        <Text className="text-xs font-semibold text-text-primary">
          {t('dietBalance.opportunityPrefix')}
        </Text>
        <Text className="text-xs leading-relaxed text-text-secondary">
          {t(DIET_BALANCE_OPPORTUNITY_KEYS[summary.topOpportunity])}
        </Text>
      </View>
    ) : null;

  if (variant === 'modal') {
    return (
      <View className="gap-3">
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          {scoreReadout}
          {pills}
        </View>

        {trend !== null ? (
          <Text className="text-xs font-medium text-text-secondary">
            {formatTrendText(trend, t, formatInteger)}
          </Text>
        ) : null}

        <Text className="text-xs text-text-secondary">
          {t('dietBalance.detail.scoredSummary', {
            days: formatInteger(summary.eligibleDayCount),
            judged: formatInteger(Math.round(summary.judgedPoints)),
            total: formatInteger(Math.round(summary.totalPossiblePoints)),
          })}
        </Text>

        {children}
        {opportunityCallout}
      </View>
    );
  }

  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap items-center gap-4">
        {scoreReadout}

        <View className="min-w-0 flex-1 gap-1.5">
          {pills}

          <View className="flex-row flex-wrap items-center gap-x-2 gap-y-0.5">
            {trend !== null ? (
              <Text className="text-xs text-text-secondary">
                {formatTrendText(trend, t, formatInteger)}
              </Text>
            ) : null}
            <Text className="text-xs text-text-tertiary">
              {t('dietBalance.daysCount', { count: summary.eligibleDayCount })}
            </Text>
          </View>
        </View>
      </View>

      {children}
      {opportunityCallout}
    </View>
  );
}

export function DietBalanceMissingFoodsList({
  missingComponents,
  topMissingFoods,
  platedOutline,
}: {
  missingComponents: DietQualityComponentId[];
  topMissingFoods: DietQualityMissingFood[];
  platedOutline?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const topMissing = topMissingFoods.slice(0, 3);

  if (missingComponents.length === 0 && topMissing.length === 0) {
    return null;
  }

  const calloutBorderStyle = platedOutline
    ? {
        borderWidth: theme.skin.outline.regular,
        borderColor: platedOutline,
      }
    : undefined;

  return (
    <>
      {missingComponents.length > 0 ? (
        <View className="gap-0.5">
          <Text className="text-xs font-semibold text-text-primary">
            {t('dietBalance.insufficientCoverage.missingNutrientsLabel')}
          </Text>
          <Text className="text-xs text-text-secondary">
            {missingComponents
              .map((componentId) => t(DIET_BALANCE_COMPONENT_KEYS[componentId]))
              .join(', ')}
          </Text>
        </View>
      ) : null}

      {topMissing.length > 0 ? (
        <View className="gap-1.5">
          <Text className="text-xs font-semibold text-text-primary">
            {t('dietBalance.insufficientCoverage.missingFoodsLabel')}
          </Text>
          {topMissing.map((food, index) => (
            <View
              key={`${food.foodId ?? food.foodName}:${index}`}
              className="rounded-control bg-bg-tint px-2.5 py-1.5"
              style={calloutBorderStyle}
            >
              <Text className="text-xs font-medium text-text-primary">{food.foodName}</Text>
              <Text className="text-xs text-text-tertiary">
                {food.missingComponents
                  .map((componentId) => t(DIET_BALANCE_COMPONENT_KEYS[componentId]))
                  .join(', ')}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </>
  );
}
