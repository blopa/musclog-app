import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { HealthDisclaimer } from '@/components/HealthDisclaimer';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import {
  DIET_BALANCE_MICRO_KEYS,
  DIET_BALANCE_UNIT_KEYS,
  formatMicroAmount,
} from '@/components/progress/dietBalanceCopy';
import {
  DietBalanceBar,
  DietBalanceMissingFoodsList,
  DietBalanceScoreHero,
  DietComponentRow,
} from '@/components/progress/DietBalanceShared';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useTheme } from '@/hooks/useTheme';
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

function formatComponentCoverageLine(
  component: DietQualityComponentResult,
  microsTotal: number,
  t: TFunction,
  fmt: Formatters,
  minCoveragePercent: number
): string {
  return component.id === 'micros'
    ? t('dietBalance.componentMicrosCoverage', {
        tracked: fmt.formatInteger(component.microsTrackedCount ?? 0),
        total: fmt.formatInteger(component.microsTotalCount ?? microsTotal),
        minPercent: fmt.formatInteger(minCoveragePercent),
      })
    : t('dietBalance.componentCoverage', {
        percent: fmt.formatInteger(Math.round(component.coverageShare * 100)),
      });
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
        <DietBalanceBar
          height="sm"
          fillPercent={barWidth}
          fillColor={
            percent >= Math.round(nutritionRules.dietQuality.lowNutrientAlertShare * 100)
              ? theme.colors.accent.primary
              : theme.colors.status.info
          }
          platedOutline={platedOutline}
        />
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

  const trackedMicrosCount = current.micros.filter((micro) => micro.known).length;

  const renderSummarySection = () => {
    if (
      current.status === 'scored' &&
      current.score !== null &&
      current.band !== null &&
      current.coverageBadge !== null
    ) {
      return (
        <GenericCard variant="flat">
          <View className="gap-3 p-4">
            <DietBalanceScoreHero
              summary={current}
              trend={trend}
              variant="modal"
              formatInteger={formatInteger}
              platedOutline={platedOutline}
            />
          </View>
        </GenericCard>
      );
    }

    if (current.status === 'insufficient_days') {
      return (
        <GenericCard variant="flat">
          <View className="gap-2 p-4">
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
        </GenericCard>
      );
    }

    return (
      <GenericCard variant="flat">
        <View className="gap-2.5 p-4">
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

          <DietBalanceMissingFoodsList
            missingComponents={current.missingComponents}
            topMissingFoods={current.topMissingFoods}
            platedOutline={platedOutline}
          />

          <Text className="text-xs leading-relaxed text-text-secondary">
            {t('dietBalance.insufficientCoverage.tip')}
          </Text>
        </View>
      </GenericCard>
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

        <GenericCard variant="flat">
          <View className="gap-4 p-4">
            <Text className="text-base font-semibold text-text-primary">
              {t('dietBalance.componentsHeading')}
            </Text>
            {current.components.map((component) => (
              <DietComponentRow
                key={component.id}
                component={component}
                compact={false}
                targetLine={formatComponentTargetLine(component, current.micros.length, t, fmt)}
                coverageLine={formatComponentCoverageLine(
                  component,
                  current.micros.length,
                  t,
                  fmt,
                  minCoveragePercent
                )}
                platedOutline={platedOutline}
                formatInteger={formatInteger}
                formatRoundedDecimal={formatRoundedDecimal}
              />
            ))}
          </View>
        </GenericCard>

        {current.lowMicroCallouts.length > 0 ? (
          <GenericCard variant="flat">
            <View className="gap-2 bg-bg-tint p-4">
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
          </GenericCard>
        ) : null}

        <GenericCard variant="flat">
          <View className="gap-3 p-4">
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
        </GenericCard>

        <GenericCard variant="flat">
          <View className="gap-2 p-4">
            <Text className="text-base font-semibold text-text-primary">
              {t('dietBalance.detail.howItWorksTitle')}
            </Text>
            <Text className="text-xs leading-relaxed text-text-secondary">
              {t('dietBalance.detail.howItWorksBody')}
            </Text>
            <Text className="text-xs text-text-tertiary">{t('dietBalance.detail.hideHint')}</Text>
          </View>
        </GenericCard>

        <HealthDisclaimer />
      </View>
    </FullScreenModal>
  );
}
