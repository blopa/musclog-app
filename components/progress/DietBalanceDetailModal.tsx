import type { TFunction } from 'i18next';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { HealthDisclaimer } from '@/components/HealthDisclaimer';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import {
  DIET_BALANCE_MICRO_KEYS,
  DIET_BALANCE_UNIT_KEYS,
  formatMicroAmount,
  formatTrendText,
} from '@/components/progress/dietBalanceCopy';
import {
  platedDietSummaryRows,
  PlatedShortfallSticker,
} from '@/components/progress/DietBalancePlated';
import {
  DietAiEstimatesNote,
  DietBalanceBar,
  DietBalanceMissingFoodsList,
  DietComponentRow,
  DietOpportunityCallout,
  DietScorePills,
  DietScoreReadout,
  DietShortfallCopy,
  useDietShortfallCopy,
} from '@/components/progress/DietBalanceShared';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { PlatedList } from '@/components/skin/PlatedList';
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
import { isPlated, listCardTones } from '@/utils/skin';

type DietBalanceDetailModalProps = {
  visible: boolean;
  onClose: () => void;
  comparison: DietQualityWeeklyComparison;
};

type Formatters = ReturnType<typeof useFormatAppNumber>;

function formatComponentTargetLine(
  component: DietQualityComponentResult,
  microsTotal: number,
  t: TFunction,
  fmt: Formatters,
  energy1000: string
): string | null {
  if (!component.known) {
    return null;
  }

  const { thresholds } = nutritionRules.dietQuality;

  switch (component.id) {
    case 'fiber':
      return t('dietBalance.componentTargets.fiber', {
        value: fmt.formatRoundedDecimal(component.value, 1),
        energy: energy1000,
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
        energy: energy1000,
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

function MicroDetailRow({ micro }: { micro: DietQualityMicroResult }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger, formatGroupedInteger, formatRoundedDecimal } = useFormatAppNumber();
  const { known } = micro;
  const percent = micro.known ? Math.round(micro.adequacyRatio * 100) : 0;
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
          {micro.known
            ? t('dietBalance.detail.microValue', {
                intake: formatMicroAmount(
                  micro.dailyIntakeDisplay,
                  formatGroupedInteger,
                  formatRoundedDecimal
                ),
                target: formatMicroAmount(
                  micro.targetDisplay,
                  formatGroupedInteger,
                  formatRoundedDecimal
                ),
                unit: t(DIET_BALANCE_UNIT_KEYS[micro.unit]),
                percent: formatInteger(percent),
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
        />
      ) : null}
    </View>
  );
}

function DietSection({
  title,
  toneIndex,
  rows,
  flatClassName = 'gap-4 p-4',
  flatRowsClassName,
}: {
  title: string;
  toneIndex: number;
  rows: ReactElement[];
  flatClassName?: string;
  flatRowsClassName?: string;
}) {
  const { skin } = useTheme();

  if (isPlated(skin)) {
    return (
      <PlatedBandCard {...listCardTones(toneIndex)} title={title} ruled>
        {rows.map((row) => (
          <View key={row.key} className="gap-1.5 p-3">
            {row}
          </View>
        ))}
      </PlatedBandCard>
    );
  }

  return (
    <GenericCard variant="flat">
      <View className={flatClassName}>
        <Text className="text-base font-semibold text-text-primary">{title}</Text>
        {flatRowsClassName ? <View className={flatRowsClassName}>{rows}</View> : rows}
      </View>
    </GenericCard>
  );
}

function SummarySection({ comparison }: { comparison: DietQualityWeeklyComparison }) {
  const { t } = useTranslation();
  const { skin } = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const { current, trend } = comparison;
  const shortfall = useDietShortfallCopy(current);
  const scoredSummaryLine =
    current.status === 'scored'
      ? t('dietBalance.detail.scoredSummary', {
          days: formatInteger(current.eligibleDayCount),
          judged: formatInteger(Math.round(current.judgedPoints)),
          total: formatInteger(Math.round(current.totalPossiblePoints)),
        })
      : null;

  if (isPlated(skin)) {
    const rows = platedDietSummaryRows({
      summary: current,
      trend,
      placement: 'screen',
      caption: scoredSummaryLine ?? '',
      t,
    });

    return current.status === 'scored' ? (
      <PlatedList plateTone={listCardTones(0).plateTone}>{rows}</PlatedList>
    ) : (
      <PlatedBandCard
        {...listCardTones(0)}
        title={shortfall.title}
        leading={<PlatedShortfallSticker status={current.status} />}
        ruled
      >
        {rows}
      </PlatedBandCard>
    );
  }

  if (current.status === 'scored') {
    return (
      <GenericCard variant="flat">
        <View className="gap-3 p-4">
          <View className="flex-row flex-wrap items-center justify-between gap-3">
            <DietScoreReadout score={current.score} />
            <DietScorePills summary={current} roomy />
          </View>

          {trend !== null ? (
            <Text className="text-xs font-medium text-text-secondary">
              {formatTrendText(trend, t, formatInteger)}
            </Text>
          ) : null}

          <DietAiEstimatesNote summary={current} />

          <Text className="text-xs text-text-secondary">{scoredSummaryLine}</Text>

          <DietOpportunityCallout componentId={current.topOpportunity} />
        </View>
      </GenericCard>
    );
  }

  if (current.status === 'insufficient_days') {
    return (
      <GenericCard variant="flat">
        <View className="gap-2 p-4">
          <DietShortfallCopy summary={current} />
        </View>
      </GenericCard>
    );
  }

  return (
    <GenericCard variant="flat">
      <View className="gap-2.5 p-4">
        <DietShortfallCopy summary={current} />

        <DietBalanceMissingFoodsList
          missingComponents={current.missingComponents}
          topMissingFoods={current.topMissingFoods}
        />

        <Text className="text-xs leading-relaxed text-text-secondary">
          {t('dietBalance.insufficientCoverage.tip')}
        </Text>
      </View>
    </GenericCard>
  );
}

export function DietBalanceDetailModal({
  visible,
  onClose,
  comparison,
}: DietBalanceDetailModalProps) {
  const { t } = useTranslation();
  const fmt = useFormatAppNumber();
  const { formatInteger, formatGroupedInteger, formatRoundedDecimal } = fmt;
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const hidesIntake = useHidesIntake();

  if (hidesIntake) {
    return null;
  }

  const { current } = comparison;
  const rules = nutritionRules.dietQuality;
  const minCoveragePercent = Math.round(rules.minCoverageShare * 100);
  const lowAlertPercent = Math.round(rules.lowNutrientAlertShare * 100);
  const energy1000 = `${formatEnergy(1000)} ${unitLabel}`;
  const trackedMicrosCount = current.micros.filter((micro) => micro.known).length;

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('dietBalance.detailsTitle')}
      subtitle={t('dietBalance.detailsSubtitle')}
    >
      <View className="gap-5 px-4 pb-8 pt-2">
        <SummarySection comparison={comparison} />

        <DietSection
          title={t('dietBalance.componentsHeading')}
          toneIndex={1}
          rows={current.components.map((component) => (
            <DietComponentRow
              key={component.id}
              component={component}
              compact={false}
              targetLine={formatComponentTargetLine(
                component,
                current.micros.length,
                t,
                fmt,
                energy1000
              )}
              coverageLine={formatComponentCoverageLine(
                component,
                current.micros.length,
                t,
                fmt,
                minCoveragePercent
              )}
            />
          ))}
        />

        {current.lowMicroCallouts.length > 0 ? (
          <DietSection
            title={t('dietBalance.detail.lowCalloutsHeading')}
            toneIndex={2}
            flatClassName="gap-2 bg-bg-tint p-4"
            rows={[
              <Text key="note" className="text-xs leading-relaxed text-text-secondary">
                {t('dietBalance.detail.lowCalloutsNote', {
                  percent: formatInteger(lowAlertPercent),
                })}
              </Text>,
              <View key="callouts" className="gap-1.5 pt-1">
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
              </View>,
            ]}
          />
        ) : null}

        <DietSection
          title={t('dietBalance.detail.microsHeading', {
            tracked: formatInteger(trackedMicrosCount),
            total: formatInteger(current.micros.length),
          })}
          toneIndex={3}
          flatClassName="gap-3 p-4"
          flatRowsClassName="gap-2.5"
          rows={
            trackedMicrosCount === 0
              ? [
                  <Text key="empty" className="text-xs leading-relaxed text-text-secondary">
                    {t('dietBalance.detail.microsEmpty', {
                      percent: formatInteger(minCoveragePercent),
                    })}
                  </Text>,
                ]
              : current.micros.map((micro) => <MicroDetailRow key={micro.key} micro={micro} />)
          }
        />

        <DietSection
          title={t('dietBalance.detail.howItWorksTitle')}
          toneIndex={0}
          flatClassName="gap-2 p-4"
          rows={[
            <View key="about" className="gap-2">
              <Text className="text-xs leading-relaxed text-text-secondary">
                {t('dietBalance.detail.howItWorksBody')}
              </Text>
              {current.includesAiEstimates ? (
                <Text className="text-xs leading-relaxed text-text-secondary">
                  {t('dietBalance.aiEstimates.share', {
                    percent: formatInteger(Math.round(current.aiEstimatedShare * 100)),
                  })}
                </Text>
              ) : null}
              <Text className="text-xs text-text-tertiary">{t('dietBalance.detail.hideHint')}</Text>
            </View>,
          ]}
        />

        <HealthDisclaimer />
      </View>
    </FullScreenModal>
  );
}
