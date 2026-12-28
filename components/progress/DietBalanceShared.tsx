import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  DIET_BALANCE_BAND_KEYS,
  DIET_BALANCE_COMPONENT_KEYS,
  DIET_BALANCE_COVERAGE_KEYS,
  DIET_BALANCE_OPPORTUNITY_KEYS,
  getBandToneColor,
} from '@/components/progress/dietBalanceCopy';
import { ProgressBar } from '@/components/theme/ProgressBar';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type {
  DietQualityComponentId,
  DietQualityComponentResult,
  DietQualityMissingFood,
  DietQualityScoredSummary,
  DietQualityScoreSummary,
} from '@/utils/dietQuality/types';
import { nutritionRules } from '@/utils/rules/nutrition';
import { isPlated } from '@/utils/skin';

export function useMinDayEnergyLabel(): string {
  const { formatEnergy, unitLabel } = useEnergyUnit();

  return `${formatEnergy(nutritionRules.dietQuality.minDayCalories)} ${unitLabel}`;
}

export function DietBalanceBar({
  height = 'sm',
  fillPercent,
  known = true,
  fillColor,
}: {
  height?: 'sm' | 'md';
  fillPercent: number;
  known?: boolean;
  fillColor?: string;
}) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);

  if (!known) {
    return plated ? null : (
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

  if (plated) {
    return <ProgressBar percent={clampedPercent} size={height} fillColor={fillColor} />;
  }

  return (
    <View
      className={
        height === 'md'
          ? 'h-2 w-full overflow-hidden rounded-full bg-bg-tint'
          : 'h-1.5 w-full overflow-hidden rounded-full bg-bg-tint'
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
}: {
  component: DietQualityComponentResult;
  compact?: boolean;
  targetLine?: string | null;
  coverageLine?: string | null;
}) {
  const { t } = useTranslation();
  const { formatInteger, formatRoundedDecimal } = useFormatAppNumber();
  const { known } = component;
  const fillPercent =
    component.known && component.maxPoints > 0
      ? Math.min(100, Math.max(0, (component.earnedPoints / component.maxPoints) * 100))
      : 0;

  const pointsText = component.known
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

      <DietBalanceBar height={compact ? 'sm' : 'md'} fillPercent={fillPercent} known={known} />

      {targetLine ? <Text className="text-xs text-text-secondary">{targetLine}</Text> : null}
      {coverageLine ? <Text className="text-xs text-text-tertiary">{coverageLine}</Text> : null}
    </View>
  );
}

export function DietScoreReadout({ score }: { score: number }) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  return (
    <View className="flex-row items-baseline gap-1">
      <Text className="text-4xl font-bold tabular-nums text-text-primary">
        {formatInteger(Math.round(score))}
      </Text>
      <Text className="text-sm font-medium text-text-secondary">
        {t('dietBalance.outOf100', { max: formatInteger(100) })}
      </Text>
    </View>
  );
}

export function DietScorePills({
  summary,
  roomy = false,
}: {
  summary: DietQualityScoredSummary;
  roomy?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const bandColor = getBandToneColor(summary.band, theme);
  const pillClass = roomy
    ? 'rounded-tag bg-bg-tint px-2.5 py-1'
    : 'rounded-tag bg-bg-tint px-2 py-0.5';

  return (
    <View className="flex-row flex-wrap items-center gap-1.5">
      <View className={pillClass} style={{ borderWidth: 1, borderColor: bandColor }}>
        <Text className="text-xs font-semibold" style={{ color: bandColor }}>
          {t(DIET_BALANCE_BAND_KEYS[summary.band])}
        </Text>
      </View>

      <View className={pillClass}>
        <Text className="text-xs font-medium text-text-secondary">
          {t(DIET_BALANCE_COVERAGE_KEYS[summary.coverageBadge], {
            judged: formatInteger(Math.round(summary.judgedPoints)),
            total: formatInteger(Math.round(summary.totalPossiblePoints)),
          })}
        </Text>
      </View>
    </View>
  );
}

export function DietAiEstimatesNote({ summary }: { summary: DietQualityScoredSummary }) {
  const { t } = useTranslation();

  if (!summary.includesAiEstimates || summary.coverageBadge === 'estimated') {
    return null;
  }

  return (
    <Text className="text-xs text-text-secondary">{t('dietBalance.aiEstimates.included')}</Text>
  );
}

export function DietOpportunityCallout({
  componentId,
}: {
  componentId: DietQualityComponentId | null;
}) {
  const { t } = useTranslation();

  if (componentId === null) {
    return null;
  }

  return (
    <View className="gap-0.5 rounded-control bg-bg-tint p-3">
      <Text className="text-xs font-semibold text-text-primary">
        {t('dietBalance.opportunityPrefix')}
      </Text>
      <Text className="text-xs leading-relaxed text-text-secondary">
        {t(DIET_BALANCE_OPPORTUNITY_KEYS[componentId])}
      </Text>
    </View>
  );
}

export function useDietScoredSummaryLine(summary: DietQualityScoredSummary): string {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  return t('dietBalance.detail.scoredSummary', {
    days: formatInteger(summary.eligibleDayCount),
    judged: formatInteger(Math.round(summary.judgedPoints)),
    total: formatInteger(Math.round(summary.totalPossiblePoints)),
  });
}

export function useDietShortfallCopy(summary: DietQualityScoreSummary) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const minEnergy = useMinDayEnergyLabel();

  if (summary.status === 'insufficient_days') {
    const required = formatInteger(summary.minEligibleDays);

    return {
      title: t('dietBalance.insufficientDays.title'),
      progress: t('dietBalance.insufficientDays.progress', {
        current: formatInteger(summary.eligibleDayCount),
        required,
        minEnergy,
      }),
      body: t('dietBalance.insufficientDays.body', { required, minEnergy }),
    };
  }

  return {
    title: t('dietBalance.insufficientCoverage.title'),
    progress: t('dietBalance.insufficientCoverage.progress', {
      judged: formatInteger(Math.round(summary.judgedPoints)),
      required: formatInteger(nutritionRules.dietQuality.minJudgedPoints),
    }),
    body: t('dietBalance.insufficientCoverage.body'),
  };
}

export function DietShortfallCopy({
  summary,
  children,
}: {
  summary: DietQualityScoreSummary;
  children?: ReactNode;
}) {
  const { title, progress, body } = useDietShortfallCopy(summary);

  return (
    <>
      <Text className="text-base font-semibold text-text-primary">{title}</Text>

      {children}

      <Text className="text-xs font-medium text-text-secondary">{progress}</Text>
      <Text className="text-xs leading-relaxed text-text-secondary">{body}</Text>
    </>
  );
}

export function coveragePercentOf(summary: DietQualityScoreSummary): number {
  const { minJudgedPoints } = nutritionRules.dietQuality;

  return minJudgedPoints > 0
    ? Math.min(100, Math.max(0, (summary.judgedPoints / minJudgedPoints) * 100))
    : 0;
}

export function DietBalanceMissingFoodsList({
  missingComponents,
  topMissingFoods,
}: {
  missingComponents: DietQualityComponentId[];
  topMissingFoods: DietQualityMissingFood[];
}) {
  const { t } = useTranslation();

  if (missingComponents.length === 0 && topMissingFoods.length === 0) {
    return null;
  }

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

      {topMissingFoods.length > 0 ? (
        <View className="gap-1.5">
          <Text className="text-xs font-semibold text-text-primary">
            {t('dietBalance.insufficientCoverage.missingFoodsLabel')}
          </Text>
          {topMissingFoods.map((food, index) => (
            <View
              key={`${food.foodId ?? food.foodName}:${index}`}
              className="rounded-control bg-bg-tint px-2.5 py-1.5"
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
