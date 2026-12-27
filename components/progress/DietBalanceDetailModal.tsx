import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { HealthDisclaimer } from '@/components/HealthDisclaimer';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import {
  DIET_BALANCE_BAND_KEYS,
  DIET_BALANCE_COMPONENT_KEYS,
  DIET_BALANCE_MICRO_KEYS,
  DIET_BALANCE_OPPORTUNITY_KEYS,
  DIET_BALANCE_UNIT_KEYS,
  formatMicroAmount,
  formatTrendText,
  getBandToneColor,
} from '@/components/progress/dietBalanceCopy';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';
import type {
  DietQualityComponentResult,
  DietQualityMicroResult,
  DietQualityWeeklyComparison,
} from '@/utils/dietQuality/types';
import { nutritionRules } from '@/utils/rules/nutrition';
import { isPlated } from '@/utils/skin';

type DietBalanceDetailModalProps = {
  visible: boolean;
  onClose: () => void;
  comparison: DietQualityWeeklyComparison;
};

type Formatters = {
  formatInteger: (value: number) => string;
  formatGroupedInteger: (value: number) => string;
  formatRoundedDecimal: (value: number, fractionDigits: number) => string;
  energy1000: string;
};

function formatComponentTargetLine(
  component: DietQualityComponentResult,
  microsTotal: number,
  t: TFunction,
  fmt: Formatters
): string | null {
  if (!component.known || component.value === null) {
    return null;
  }

  const { thresholds } = nutritionRules.dietQuality;

  switch (component.id) {
    case 'fiber':
      return t('dietBalance.componentTargets.fiber', {
        value: fmt.formatRoundedDecimal(component.value, 1),
        energy: fmt.energy1000,
        target: fmt.formatInteger(thresholds.fiberGramsPer1000Kcal.full),
      });
    case 'micros':
      return t('dietBalance.componentTargets.micros', {
        value: fmt.formatInteger(Math.round(component.value)),
        tracked: fmt.formatInteger(component.microsTrackedCount ?? 0),
        total: fmt.formatInteger(component.microsTotalCount ?? microsTotal),
      });
    case 'saturatedFat':
      return t('dietBalance.componentTargets.saturatedFat', {
        value: fmt.formatRoundedDecimal(component.value, 1),
        target: fmt.formatInteger(thresholds.saturatedFatPctEnergy.full),
      });
    case 'sodium':
      return t('dietBalance.componentTargets.sodium', {
        value: fmt.formatGroupedInteger(Math.round(component.value)),
        energy: fmt.energy1000,
        target: fmt.formatGroupedInteger(thresholds.sodiumMgPer1000Kcal.full),
      });
    case 'sugar':
      return t('dietBalance.componentTargets.sugar', {
        value: fmt.formatRoundedDecimal(component.value, 1),
        target: fmt.formatInteger(thresholds.sugarPctEnergy.full),
      });
    case 'protein':
      if (component.proteinBasis === 'percent_energy') {
        return t('dietBalance.componentTargets.proteinPct', {
          value: fmt.formatRoundedDecimal(component.value, 1),
          target: fmt.formatInteger(thresholds.proteinPctEnergyFallback.full),
        });
      }

      return t('dietBalance.componentTargets.proteinPerKg', {
        value: fmt.formatRoundedDecimal(component.value, 1),
        target: fmt.formatRoundedDecimal(thresholds.proteinGramsPerKg.full, 1),
      });
  }
}

function ComponentDetailRow({
  component,
  microsTotal,
  fmt,
  minCoveragePercent,
  platedOutline,
}: {
  component: DietQualityComponentResult;
  microsTotal: number;
  fmt: Formatters;
  minCoveragePercent: number;
  platedOutline?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  const known = component.known && component.earnedPoints !== null;
  const fillPercent =
    known && component.earnedPoints !== null && component.maxPoints > 0
      ? Math.min(100, Math.max(0, (component.earnedPoints / component.maxPoints) * 100))
      : 0;

  const targetLine = formatComponentTargetLine(component, microsTotal, t, fmt);
  const coverageLine =
    component.id === 'micros'
      ? t('dietBalance.componentMicrosCoverage', {
          tracked: fmt.formatInteger(component.microsTrackedCount ?? 0),
          total: fmt.formatInteger(component.microsTotalCount ?? microsTotal),
          minPercent: fmt.formatInteger(minCoveragePercent),
        })
      : t('dietBalance.componentCoverage', {
          percent: fmt.formatInteger(Math.round(component.coverageShare * 100)),
        });

  return (
    <View className="gap-1.5">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="min-w-0 flex-1 text-sm font-semibold text-text-primary">
          {t(DIET_BALANCE_COMPONENT_KEYS[component.id])}
        </Text>
        <Text
          className={`shrink-0 text-sm font-medium tabular-nums ${
            known ? 'text-text-primary' : 'text-text-tertiary'
          }`}
        >
          {known && component.earnedPoints !== null
            ? t('dietBalance.pointsPair', {
                earned: fmt.formatRoundedDecimal(component.earnedPoints, 1),
                max: fmt.formatInteger(component.maxPoints),
              })
            : t('dietBalance.notTracked')}
        </Text>
      </View>

      {known ? (
        <View
          className="h-2 w-full overflow-hidden rounded-full bg-bg-tint"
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
              width: `${fillPercent}%`,
              backgroundColor: theme.colors.accent.primary,
            }}
          />
        </View>
      ) : (
        <View
          className="h-2 w-full rounded-full"
          style={{
            backgroundColor: theme.colors.background.ink5,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: theme.colors.border.default,
          }}
        />
      )}

      {targetLine ? <Text className="text-xs text-text-secondary">{targetLine}</Text> : null}
      <Text className="text-xs text-text-tertiary">{coverageLine}</Text>
    </View>
  );
}

function MicroDetailRow({
  micro,
  fmt,
  platedOutline,
}: {
  micro: DietQualityMicroResult;
  fmt: Formatters;
  platedOutline?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const known = micro.known && micro.dailyIntakeDisplay !== null;
  const percent = known ? Math.round((micro.adequacyRatio ?? 0) * 100) : 0;
  const barWidth = Math.min(100, Math.max(0, percent));

  return (
    <View className="gap-1">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text className="min-w-0 flex-1 text-xs font-medium text-text-primary">
          {t(DIET_BALANCE_MICRO_KEYS[micro.key])}
        </Text>
        <Text
          className={`shrink-0 text-xs tabular-nums ${
            known ? 'text-text-secondary' : 'text-text-tertiary'
          }`}
        >
          {known && micro.dailyIntakeDisplay !== null
            ? t('dietBalance.detail.microValue', {
                intake: formatMicroAmount(
                  micro.dailyIntakeDisplay,
                  fmt.formatGroupedInteger,
                  fmt.formatRoundedDecimal
                ),
                target: formatMicroAmount(
                  micro.targetDisplay,
                  fmt.formatGroupedInteger,
                  fmt.formatRoundedDecimal
                ),
                unit: t(DIET_BALANCE_UNIT_KEYS[micro.unit]),
                percent: fmt.formatInteger(percent),
              })
            : t('dietBalance.notTracked')}
        </Text>
      </View>

      {known ? (
        <View
          className="h-1.5 w-full overflow-hidden rounded-full bg-bg-tint"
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
              width: `${barWidth}%`,
              backgroundColor:
                percent >= Math.round(nutritionRules.dietQuality.lowNutrientAlertShare * 100)
                  ? theme.colors.accent.primary
                  : theme.colors.status.info,
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

export function DietBalanceDetailModal({
  visible,
  onClose,
  comparison,
}: DietBalanceDetailModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger, formatGroupedInteger, formatRoundedDecimal } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const hidesIntake = useHidesIntake();

  if (hidesIntake) {
    return null;
  }

  const platedOutline = isPlated(theme.skin) ? theme.skin.tones.dark.outline : undefined;
  const { current, trend } = comparison;
  const rules = nutritionRules.dietQuality;
  const minCoveragePercent = Math.round(rules.minCoverageShare * 100);
  const lowAlertPercent = Math.round(rules.lowNutrientAlertShare * 100);
  const minEnergyLabel = `${formatEnergy(rules.minDayCalories)} ${unitLabel}`;
  const energy1000 = `${formatEnergy(1000)} ${unitLabel}`;

  const fmt: Formatters = {
    formatInteger,
    formatGroupedInteger,
    formatRoundedDecimal,
    energy1000,
  };

  const cardSurfaceStyle = platedOutline
    ? {
        borderWidth: theme.skin.outline.regular,
        borderColor: platedOutline,
      }
    : undefined;

  const trackedMicrosCount = current.micros.filter((micro) => micro.known).length;

  const renderSummarySection = () => {
    if (
      current.status === 'scored' &&
      current.score !== null &&
      current.band !== null &&
      current.coverageBadge !== null
    ) {
      const bandColor = getBandToneColor(current.band, theme);
      const coverageLabel =
        current.coverageBadge === 'high'
          ? t('dietBalance.coverage.high')
          : t('dietBalance.coverage.partial', {
              judged: formatInteger(Math.round(current.judgedPoints)),
              total: formatInteger(Math.round(current.totalPossiblePoints)),
            });

      return (
        <View
          className="gap-3 rounded-card border border-border-light bg-bg-card p-4"
          style={cardSurfaceStyle}
        >
          <View className="flex-row flex-wrap items-center justify-between gap-3">
            <View className="flex-row items-baseline gap-1">
              <Text className="text-4xl font-bold tabular-nums text-text-primary">
                {formatInteger(Math.round(current.score))}
              </Text>
              <Text className="text-sm font-medium text-text-secondary">
                {t('dietBalance.outOf100', { max: formatInteger(100) })}
              </Text>
            </View>

            <View className="flex-row flex-wrap items-center gap-1.5">
              <View
                className="rounded-tag px-2.5 py-1"
                style={{
                  backgroundColor: addOpacityToHex(bandColor, 0.14),
                  borderWidth: 1,
                  borderColor: platedOutline ?? addOpacityToHex(bandColor, 0.35),
                }}
              >
                <Text className="text-xs font-semibold" style={{ color: bandColor }}>
                  {t(DIET_BALANCE_BAND_KEYS[current.band])}
                </Text>
              </View>

              <View
                className="rounded-tag bg-bg-tint px-2.5 py-1"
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
          </View>

          {trend !== null ? (
            <Text className="text-xs font-medium text-text-secondary">
              {formatTrendText(trend, t, formatInteger)}
            </Text>
          ) : null}

          <Text className="text-xs text-text-secondary">
            {t('dietBalance.detail.scoredSummary', {
              days: formatInteger(current.eligibleDayCount),
              judged: formatInteger(Math.round(current.judgedPoints)),
              total: formatInteger(Math.round(current.totalPossiblePoints)),
            })}
          </Text>

          {current.topOpportunity !== null ? (
            <View className="gap-0.5 rounded-control bg-bg-tint p-3" style={cardSurfaceStyle}>
              <Text className="text-xs font-semibold text-text-primary">
                {t('dietBalance.opportunityPrefix')}
              </Text>
              <Text className="text-xs leading-relaxed text-text-secondary">
                {t(DIET_BALANCE_OPPORTUNITY_KEYS[current.topOpportunity])}
              </Text>
            </View>
          ) : null}
        </View>
      );
    }

    if (current.status === 'insufficient_days') {
      return (
        <View
          className="gap-2 rounded-card border border-border-light bg-bg-card p-4"
          style={cardSurfaceStyle}
        >
          <Text className="text-base font-semibold text-text-primary">
            {t('dietBalance.insufficientDays.title')}
          </Text>
          <Text className="text-xs font-medium text-text-secondary">
            {t('dietBalance.insufficientDays.progress', {
              current: formatInteger(current.eligibleDayCount),
              required: formatInteger(current.minEligibleDays),
              minEnergy: minEnergyLabel,
            })}
          </Text>
          <Text className="text-xs leading-relaxed text-text-secondary">
            {t('dietBalance.insufficientDays.body', {
              required: formatInteger(current.minEligibleDays),
              minEnergy: minEnergyLabel,
            })}
          </Text>
        </View>
      );
    }

    const topMissing = current.topMissingFoods.slice(0, 3);

    return (
      <View
        className="gap-2.5 rounded-card border border-border-light bg-bg-card p-4"
        style={cardSurfaceStyle}
      >
        <Text className="text-base font-semibold text-text-primary">
          {t('dietBalance.insufficientCoverage.title')}
        </Text>
        <Text className="text-xs font-medium text-text-secondary">
          {t('dietBalance.insufficientCoverage.progress', {
            judged: formatInteger(Math.round(current.judgedPoints)),
            required: formatInteger(rules.minJudgedPoints),
          })}
        </Text>
        <Text className="text-xs leading-relaxed text-text-secondary">
          {t('dietBalance.insufficientCoverage.body')}
        </Text>

        {current.missingComponents.length > 0 ? (
          <View className="gap-0.5">
            <Text className="text-xs font-semibold text-text-primary">
              {t('dietBalance.insufficientCoverage.missingNutrientsLabel')}
            </Text>
            <Text className="text-xs text-text-secondary">
              {current.missingComponents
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

        <Text className="text-xs leading-relaxed text-text-secondary">
          {t('dietBalance.insufficientCoverage.tip')}
        </Text>
      </View>
    );
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('dietBalance.detailsTitle')}
      subtitle={t('dietBalance.detailsSubtitle')}
    >
      <View className="gap-5 px-4 pb-8 pt-2">
        {renderSummarySection()}

        <View
          className="gap-4 rounded-card border border-border-light bg-bg-card p-4"
          style={cardSurfaceStyle}
        >
          <Text className="text-base font-semibold text-text-primary">
            {t('dietBalance.componentsHeading')}
          </Text>
          {current.components.map((component) => (
            <ComponentDetailRow
              key={component.id}
              component={component}
              microsTotal={current.micros.length}
              fmt={fmt}
              minCoveragePercent={minCoveragePercent}
              platedOutline={platedOutline}
            />
          ))}
        </View>

        {current.lowMicroCallouts.length > 0 ? (
          <View
            className="gap-2 rounded-card border border-border-light bg-bg-tint p-4"
            style={cardSurfaceStyle}
          >
            <Text className="text-base font-semibold text-text-primary">
              {t('dietBalance.detail.lowCalloutsHeading')}
            </Text>
            <Text className="text-xs leading-relaxed text-text-secondary">
              {t('dietBalance.detail.lowCalloutsNote', {
                percent: formatInteger(lowAlertPercent),
              })}
            </Text>
            <View className="gap-1.5 pt-1">
              {current.lowMicroCallouts.map((callout) => (
                <Text key={callout.key} className="text-xs leading-relaxed text-text-primary">
                  {t('dietBalance.detail.lowCalloutRow', {
                    name: t(DIET_BALANCE_MICRO_KEYS[callout.key]),
                    percent: formatInteger(Math.round(callout.adequacyPercent)),
                    intake: formatMicroAmount(
                      callout.dailyIntakeDisplay,
                      formatGroupedInteger,
                      formatRoundedDecimal
                    ),
                    target: formatMicroAmount(
                      callout.targetDisplay,
                      formatGroupedInteger,
                      formatRoundedDecimal
                    ),
                    unit: t(DIET_BALANCE_UNIT_KEYS[callout.unit]),
                  })}
                </Text>
              ))}
            </View>
          </View>
        ) : null}

        <View
          className="gap-3 rounded-card border border-border-light bg-bg-card p-4"
          style={cardSurfaceStyle}
        >
          <Text className="text-base font-semibold text-text-primary">
            {t('dietBalance.detail.microsHeading', {
              tracked: formatInteger(trackedMicrosCount),
              total: formatInteger(current.micros.length),
            })}
          </Text>

          {trackedMicrosCount === 0 ? (
            <Text className="text-xs leading-relaxed text-text-secondary">
              {t('dietBalance.detail.microsEmpty', {
                percent: formatInteger(minCoveragePercent),
              })}
            </Text>
          ) : (
            <View className="gap-2.5">
              {current.micros.map((micro) => (
                <MicroDetailRow
                  key={micro.key}
                  micro={micro}
                  fmt={fmt}
                  platedOutline={platedOutline}
                />
              ))}
            </View>
          )}
        </View>

        <View
          className="gap-2 rounded-card border border-border-light bg-bg-card p-4"
          style={cardSurfaceStyle}
        >
          <Text className="text-base font-semibold text-text-primary">
            {t('dietBalance.detail.howItWorksTitle')}
          </Text>
          <Text className="text-xs leading-relaxed text-text-secondary">
            {t('dietBalance.detail.howItWorksBody')}
          </Text>
          <Text className="text-xs text-text-tertiary">{t('dietBalance.detail.hideHint')}</Text>
        </View>

        <HealthDisclaimer />
      </View>
    </FullScreenModal>
  );
}
