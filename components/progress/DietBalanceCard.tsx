import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { formatTrendText } from '@/components/progress/dietBalanceCopy';
import { DietBalanceDetailModal } from '@/components/progress/DietBalanceDetailModal';
import {
  DietAiEstimatesNote,
  DietBalanceBar,
  DietBalanceMissingFoodsList,
  DietComponentRow,
  DietInsufficientCoverageCopy,
  DietInsufficientDaysCopy,
  DietOpportunityCallout,
  DietScorePills,
  DietScoreReadout,
  usePlatedOutline,
} from '@/components/progress/DietBalanceShared';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { SkinPressable } from '@/components/skin/SkinBox';
import { tracksNutrition } from '@/constants/trackingFocus';
import { useDietQuality } from '@/hooks/useDietQuality';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import type {
  DietQualityScoredSummary,
  DietQualityScoreSummary,
  DietQualityTrend,
  DietQualityWeeklyComparison,
} from '@/utils/dietQuality/types';
import { nutritionRules } from '@/utils/rules/nutrition';
import { isPlated } from '@/utils/skin';

function ScoredBody({
  summary,
  trend,
}: {
  summary: DietQualityScoredSummary;
  trend: DietQualityTrend | null;
}) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap items-center gap-4">
        <DietScoreReadout score={summary.score} />

        <View className="min-w-0 flex-1 gap-1.5">
          <DietScorePills summary={summary} />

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

          <DietAiEstimatesNote summary={summary} />
        </View>
      </View>

      <View className="gap-2.5">
        {summary.components.map((component) => (
          <DietComponentRow key={component.id} component={component} />
        ))}
      </View>

      <DietOpportunityCallout componentId={summary.topOpportunity} />
    </View>
  );
}

function InsufficientDaysBody({ summary }: { summary: DietQualityScoreSummary }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const outline = usePlatedOutline();
  const knownComponents = summary.components.filter((component) => component.known);
  const segmentCount = Math.max(1, summary.minEligibleDays);

  return (
    <View className="gap-3.5">
      <View className="gap-2">
        <DietInsufficientDaysCopy summary={summary}>
          <View className="flex-row gap-1.5">
            {Array.from({ length: segmentCount }, (_, index) => (
              <View
                key={index}
                className="h-2 flex-1 rounded-full"
                style={{
                  backgroundColor:
                    index < summary.eligibleDayCount
                      ? theme.colors.accent.primary
                      : theme.colors.background.tint,
                  ...outline?.thin,
                }}
              />
            ))}
          </View>
        </DietInsufficientDaysCopy>
      </View>

      {knownComponents.length > 0 ? (
        <View
          className={outline ? 'gap-2.5 pt-3' : 'gap-2.5 border-t border-border-light pt-3'}
          style={outline?.divider}
        >
          <Text className="text-xs font-semibold text-text-primary">
            {t('dietBalance.insufficientDays.knownSoFar')}
          </Text>
          {knownComponents.map((component) => (
            <DietComponentRow key={component.id} component={component} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function InsufficientCoverageBody({ summary }: { summary: DietQualityScoreSummary }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { minJudgedPoints } = nutritionRules.dietQuality;
  const coveragePercent =
    minJudgedPoints > 0
      ? Math.min(100, Math.max(0, (summary.judgedPoints / minJudgedPoints) * 100))
      : 0;

  return (
    <View className="gap-3.5">
      <View className="gap-2">
        <DietInsufficientCoverageCopy summary={summary}>
          <DietBalanceBar
            height="md"
            fillPercent={coveragePercent}
            fillColor={theme.colors.status.info}
          />
        </DietInsufficientCoverageCopy>
      </View>

      <View className="gap-2.5">
        {summary.components.map((component) => (
          <DietComponentRow key={component.id} component={component} />
        ))}
      </View>

      <DietBalanceMissingFoodsList
        missingComponents={summary.missingComponents}
        topMissingFoods={summary.topMissingFoods}
      />

      <Text className="text-xs leading-relaxed text-text-secondary">
        {t('dietBalance.insufficientCoverage.tip')}
      </Text>
    </View>
  );
}

function CardStateBody({ comparison }: { comparison: DietQualityWeeklyComparison }) {
  const { current, trend } = comparison;

  if (current.status === 'scored') {
    return <ScoredBody summary={current} trend={trend} />;
  }

  return current.status === 'insufficient_days' ? (
    <InsufficientDaysBody summary={current} />
  ) : (
    <InsufficientCoverageBody summary={current} />
  );
}

export function DietBalanceCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { showDietBalance, trackingFocus } = useSettings();
  const hidesIntake = useHidesIntake();
  const enabled = showDietBalance && !hidesIntake && tracksNutrition(trackingFocus);
  const { comparison, isLoading } = useDietQuality({ enabled });
  const [detailsOpen, setDetailsOpen] = useState(false);

  if (!enabled || isLoading || !comparison) {
    return null;
  }

  const plated = isPlated(theme.skin);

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

      <CardStateBody comparison={comparison} />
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
