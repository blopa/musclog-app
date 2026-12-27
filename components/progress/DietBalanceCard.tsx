import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { DietBalanceDetailModal } from '@/components/progress/DietBalanceDetailModal';
import {
  DietBalanceBar,
  DietBalanceMissingFoodsList,
  DietBalanceScoreHero,
  DietComponentRow,
} from '@/components/progress/DietBalanceShared';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { SkinPressable } from '@/components/skin/SkinBox';
import { tracksNutrition } from '@/constants/trackingFocus';
import { useDietQuality } from '@/hooks/useDietQuality';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { nutritionRules } from '@/utils/rules/nutrition';
import { isPlated } from '@/utils/skin';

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

  const renderScoredBody = () => (
    <DietBalanceScoreHero
      summary={current}
      trend={trend}
      variant="card"
      formatInteger={formatInteger}
      platedOutline={platedOutline}
    >
      <View className="gap-2.5">
        {current.components.map((component) => (
          <DietComponentRow
            key={component.id}
            component={component}
            platedOutline={platedOutline}
            formatInteger={formatInteger}
            formatRoundedDecimal={formatRoundedDecimal}
          />
        ))}
      </View>
    </DietBalanceScoreHero>
  );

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
              <DietComponentRow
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

    return (
      <View className="gap-3.5">
        <View className="gap-2">
          <Text className="text-base font-semibold text-text-primary">
            {t('dietBalance.insufficientCoverage.title')}
          </Text>

          <DietBalanceBar
            height="md"
            fillPercent={coveragePercent}
            fillColor={theme.colors.status.info}
            platedOutline={platedOutline}
          />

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
            <DietComponentRow
              key={component.id}
              component={component}
              platedOutline={platedOutline}
              formatInteger={formatInteger}
              formatRoundedDecimal={formatRoundedDecimal}
            />
          ))}
        </View>

        <DietBalanceMissingFoodsList
          missingComponents={current.missingComponents}
          topMissingFoods={current.topMissingFoods}
          platedOutline={platedOutline}
        />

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
      <View style={{ marginBottom: 16 }}>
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
      </View>

      <DietBalanceDetailModal
        visible={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        comparison={comparison}
      />
    </>
  );
}
