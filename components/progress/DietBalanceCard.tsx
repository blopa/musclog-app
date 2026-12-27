import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import {
  DIET_BALANCE_BAND_KEYS,
  DIET_BALANCE_COMPONENT_KEYS,
  DIET_BALANCE_OPPORTUNITY_KEYS,
  formatTrendText,
  getBandToneColor,
} from '@/components/progress/dietBalanceCopy';
import { DietBalanceDetailModal } from '@/components/progress/DietBalanceDetailModal';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { SkinPressable } from '@/components/skin/SkinBox';
import { tracksNutrition } from '@/constants/trackingFocus';
import { useDietQuality } from '@/hooks/useDietQuality';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';
import type { DietQualityComponentResult } from '@/utils/dietQuality/types';
import { nutritionRules } from '@/utils/rules/nutrition';
import { isPlated } from '@/utils/skin';

function CompactComponentRow({
  component,
  platedOutline,
  formatInteger,
  formatRoundedDecimal,
}: {
  component: DietQualityComponentResult;
  platedOutline?: string;
  formatInteger: (value: number) => string;
  formatRoundedDecimal: (value: number, fractionDigits: number) => string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const known = component.known && component.earnedPoints !== null;
  const fillPercent =
    known && component.earnedPoints !== null && component.maxPoints > 0
      ? Math.min(100, Math.max(0, (component.earnedPoints / component.maxPoints) * 100))
      : 0;

  return (
    <View className="gap-1">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="min-w-0 flex-1 text-xs font-medium text-text-primary">
          {t(DIET_BALANCE_COMPONENT_KEYS[component.id])}
        </Text>
        <Text
          className={`shrink-0 text-xs tabular-nums ${
            known ? 'text-text-secondary' : 'text-text-tertiary'
          }`}
        >
          {known && component.earnedPoints !== null
            ? t('dietBalance.pointsPair', {
                earned: formatRoundedDecimal(component.earnedPoints, 1),
                max: formatInteger(component.maxPoints),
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
              width: `${fillPercent}%`,
              backgroundColor: theme.colors.accent.primary,
            }}
          />
        </View>
      ) : (
        <View
          className="h-1.5 w-full rounded-full"
          style={{
            backgroundColor: theme.colors.background.ink5,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: theme.colors.border.default,
          }}
        />
      )}
    </View>
  );
}

export function DietBalanceCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { showDietBalance, trackingFocus } = useSettings();
  const hidesIntake = useHidesIntake();
  const enabled = showDietBalance && !hidesIntake && tracksNutrition(trackingFocus);
  const { comparison, isLoading } = useDietQuality({ enabled });
  const { formatInteger, formatRoundedDecimal } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const [detailsOpen, setDetailsOpen] = useState(false);

  if (!enabled || isLoading || !comparison) {
    return null;
  }

  const plated = isPlated(theme.skin);
  const platedOutline = isPlated(theme.skin) ? theme.skin.tones.dark.outline : undefined;
  const { current, trend } = comparison;
  const rules = nutritionRules.dietQuality;
  const minEnergyLabel = `${formatEnergy(rules.minDayCalories)} ${unitLabel}`;

  const platedDividerStyle = platedOutline
    ? {
        borderTopWidth: theme.skin.outline.regular,
        borderTopColor: platedOutline,
      }
    : undefined;
  const calloutBorderStyle = platedOutline
    ? {
        borderWidth: theme.skin.outline.regular,
        borderColor: platedOutline,
      }
    : undefined;

  const detailsButton = (
    <SkinPressable
      tone="neutral"
      accessibilityRole="button"
      onPress={() => setDetailsOpen(true)}
      className="flex-row items-center gap-1 rounded-control bg-bg-tint px-2.5 py-1.5 active:opacity-70"
      testID="diet-balance-details-button"
    >
      <Text className="text-xs font-semibold text-text-primary">
        {t('dietBalance.viewDetails')}
      </Text>
      <ChevronRight size={14} color={theme.colors.text.secondary} />
    </SkinPressable>
  );

  const renderScoredBody = () => {
    if (
      current.status !== 'scored' ||
      current.score === null ||
      current.band === null ||
      current.coverageBadge === null
    ) {
      return null;
    }

    const bandColor = getBandToneColor(current.band, theme);
    const coverageLabel =
      current.coverageBadge === 'high'
        ? t('dietBalance.coverage.high')
        : t('dietBalance.coverage.partial', {
            judged: formatInteger(Math.round(current.judgedPoints)),
            total: formatInteger(Math.round(current.totalPossiblePoints)),
          });

    return (
      <View className="gap-4">
        <View className="flex-row flex-wrap items-center gap-4">
          <View className="flex-row items-baseline gap-1">
            <Text className="text-4xl font-bold tabular-nums text-text-primary">
              {formatInteger(Math.round(current.score))}
            </Text>
            <Text className="text-sm font-medium text-text-secondary">
              {t('dietBalance.outOf100', { max: formatInteger(100) })}
            </Text>
          </View>

          <View className="min-w-0 flex-1 gap-1.5">
            <View className="flex-row flex-wrap items-center gap-1.5">
              <View
                className="rounded-tag px-2 py-0.5"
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
                className="rounded-tag bg-bg-tint px-2 py-0.5"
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

            <View className="flex-row flex-wrap items-center gap-x-2 gap-y-0.5">
              {trend !== null ? (
                <Text className="text-xs text-text-secondary">
                  {formatTrendText(trend, t, formatInteger)}
                </Text>
              ) : null}
              <Text className="text-xs text-text-tertiary">
                {t('dietBalance.daysCount', { count: current.eligibleDayCount })}
              </Text>
            </View>
          </View>
        </View>

        <View className="gap-2.5">
          {current.components.map((component) => (
            <CompactComponentRow
              key={component.id}
              component={component}
              platedOutline={platedOutline}
              formatInteger={formatInteger}
              formatRoundedDecimal={formatRoundedDecimal}
            />
          ))}
        </View>

        {current.topOpportunity !== null ? (
          <View className="gap-0.5 rounded-control bg-bg-tint p-3" style={calloutBorderStyle}>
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
  };

  const renderInsufficientDaysBody = () => {
    const knownComponents = current.components.filter((component) => component.known);
    const segmentCount = Math.max(1, current.minEligibleDays);

    return (
      <View className="gap-3.5">
        <View className="gap-2">
          <Text className="text-base font-semibold text-text-primary">
            {t('dietBalance.insufficientDays.title')}
          </Text>

          <View className="flex-row gap-1.5">
            {Array.from({ length: segmentCount }, (_, index) => {
              const filled = index < current.eligibleDayCount;
              return (
                <View
                  key={index}
                  className="h-2 flex-1 rounded-full"
                  style={{
                    backgroundColor: filled
                      ? theme.colors.accent.primary
                      : theme.colors.background.tint,
                    ...(platedOutline
                      ? {
                          borderWidth: 1,
                          borderColor: platedOutline,
                        }
                      : {}),
                  }}
                />
              );
            })}
          </View>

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

        {knownComponents.length > 0 ? (
          <View
            className={plated ? 'gap-2.5 pt-3' : 'gap-2.5 border-t border-border-light pt-3'}
            style={platedDividerStyle}
          >
            <Text className="text-xs font-semibold text-text-primary">
              {t('dietBalance.insufficientDays.knownSoFar')}
            </Text>
            {knownComponents.map((component) => (
              <CompactComponentRow
                key={component.id}
                component={component}
                platedOutline={platedOutline}
                formatInteger={formatInteger}
                formatRoundedDecimal={formatRoundedDecimal}
              />
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  const renderInsufficientCoverageBody = () => {
    const coveragePercent =
      rules.minJudgedPoints > 0
        ? Math.min(100, Math.max(0, (current.judgedPoints / rules.minJudgedPoints) * 100))
        : 0;
    const topMissing = current.topMissingFoods.slice(0, 3);

    return (
      <View className="gap-3.5">
        <View className="gap-2">
          <Text className="text-base font-semibold text-text-primary">
            {t('dietBalance.insufficientCoverage.title')}
          </Text>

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
                width: `${coveragePercent}%`,
                backgroundColor: theme.colors.status.info,
              }}
            />
          </View>

          <Text className="text-xs font-medium text-text-secondary">
            {t('dietBalance.insufficientCoverage.progress', {
              judged: formatInteger(Math.round(current.judgedPoints)),
              required: formatInteger(rules.minJudgedPoints),
            })}
          </Text>

          <Text className="text-xs leading-relaxed text-text-secondary">
            {t('dietBalance.insufficientCoverage.body')}
          </Text>
        </View>

        <View className="gap-2.5">
          {current.components.map((component) => (
            <CompactComponentRow
              key={component.id}
              component={component}
              platedOutline={platedOutline}
              formatInteger={formatInteger}
              formatRoundedDecimal={formatRoundedDecimal}
            />
          ))}
        </View>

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

        <Text className="text-xs leading-relaxed text-text-secondary">
          {t('dietBalance.insufficientCoverage.tip')}
        </Text>
      </View>
    );
  };

  let stateBody = null;
  if (current.status === 'scored') {
    stateBody = renderScoredBody();
  } else if (current.status === 'insufficient_days') {
    stateBody = renderInsufficientDaysBody();
  } else {
    stateBody = renderInsufficientCoverageBody();
  }

  const cardBody = (
    <View className="gap-4 p-4">
      {!plated ? (
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <View className="min-w-0 flex-1">
            <Text className="text-lg font-semibold text-text-primary">
              {t('dietBalance.title')}
            </Text>
            <Text className="text-xs text-text-tertiary">{t('dietBalance.lastSevenDays')}</Text>
          </View>
          {detailsButton}
        </View>
      ) : null}

      {stateBody}
    </View>
  );

  return (
    <>
      {plated ? (
        <PlatedBandCard
          tone="cyan"
          title={t('dietBalance.title')}
          subtitle={t('dietBalance.lastSevenDays')}
          trailing={detailsButton}
          trailingStaysBeside
        >
          {cardBody}
        </PlatedBandCard>
      ) : (
        <GenericCard variant="flat">{cardBody}</GenericCard>
      )}

      <DietBalanceDetailModal
        visible={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        comparison={comparison}
      />
    </>
  );
}
