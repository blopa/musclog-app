import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BalanceCallout } from '@/components/progress/balance/BalanceCallout';
import { BalancePills } from '@/components/progress/balance/BalancePills';
import { BalanceRow } from '@/components/progress/balance/BalanceRow';
import { BalanceScoreReadout } from '@/components/progress/balance/BalanceScoreReadout';
import { getBandToneColor } from '@/components/progress/balance/bandToneColor';
import {
  DIET_BALANCE_BAND_KEYS,
  DIET_BALANCE_COMPONENT_KEYS,
  DIET_BALANCE_COVERAGE_KEYS,
  DIET_BALANCE_OPPORTUNITY_KEYS,
} from '@/components/progress/dietBalanceCopy';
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

export function useMinDayEnergyLabel(): string {
  const { formatEnergyWithUnit } = useEnergyUnit();

  return formatEnergyWithUnit(nutritionRules.dietQuality.minDayCalories);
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
      ? (component.earnedPoints / component.maxPoints) * 100
      : 0;

  const pointsText = component.known
    ? t('dietBalance.pointsPair', {
        earned: formatRoundedDecimal(component.earnedPoints, 1),
        max: formatInteger(component.maxPoints),
      })
    : t('dietBalance.notTracked');

  return (
    <BalanceRow
      label={t(DIET_BALANCE_COMPONENT_KEYS[component.id])}
      pointsText={pointsText}
      fillPercent={fillPercent}
      known={known}
      compact={compact}
      targetLine={targetLine}
      coverageLine={coverageLine}
    />
  );
}

export function DietScoreReadout({ score }: { score: number }) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  return (
    <BalanceScoreReadout
      score={score}
      outOfLabel={t('dietBalance.outOf100', { max: formatInteger(100) })}
    />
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

  return (
    <BalancePills
      bandLabel={t(DIET_BALANCE_BAND_KEYS[summary.band])}
      bandColor={getBandToneColor(summary.band, theme)}
      note={t(DIET_BALANCE_COVERAGE_KEYS[summary.coverageBadge], {
        judged: formatInteger(Math.round(summary.judgedPoints)),
        total: formatInteger(Math.round(summary.totalPossiblePoints)),
      })}
      roomy={roomy}
    />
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
    <BalanceCallout
      title={t('dietBalance.opportunityPrefix')}
      text={t(DIET_BALANCE_OPPORTUNITY_KEYS[componentId])}
    />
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
