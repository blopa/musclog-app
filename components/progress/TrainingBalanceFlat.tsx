import { StatStrip } from 'platework/src/components/StatStrip';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BalanceCallout } from '@/components/progress/balance/BalanceCallout';
import { BalancePills } from '@/components/progress/balance/BalancePills';
import { BalanceScoreReadout } from '@/components/progress/balance/BalanceScoreReadout';
import { getBandToneColor } from '@/components/progress/balance/bandToneColor';
import { TRAINING_BALANCE_BAND_KEYS } from '@/components/progress/trainingBalanceCopy';
import {
  TrainingBuildingRows,
  TrainingPartRows,
  useActivityItems,
  useCoveredText,
  useSuggestionText,
  useTrainedSoFarText,
} from '@/components/progress/TrainingBalanceShared';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { trainingRules } from '@/utils/rules/training';
import type {
  TrainingBalanceActivity,
  TrainingBalanceScored,
  TrainingBalanceSummary,
} from '@/utils/trainingBalance/types';

export type ShownTrainingSummary = Exclude<TrainingBalanceSummary, { status: 'hidden' }>;

function Scored({ summary, withParts }: { summary: TrainingBalanceScored; withParts: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const covered = useCoveredText(summary.groups);
  const suggestion = useSuggestionText(summary.suggestion);

  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap items-center gap-4">
        <BalanceScoreReadout
          score={summary.score}
          outOfLabel={t('trainingBalance.outOf100', { max: formatInteger(100) })}
        />
        <View className="min-w-0 flex-1 gap-1.5">
          <BalancePills
            bandLabel={t(TRAINING_BALANCE_BAND_KEYS[summary.band])}
            bandColor={getBandToneColor(summary.band, theme)}
          />
          <Text className="text-xs text-text-tertiary">
            {t('trainingBalance.sessions', { count: summary.sessions })}
          </Text>
        </View>
      </View>

      {withParts ? (
        <View className="gap-2.5">
          <TrainingPartRows summary={summary} />
        </View>
      ) : null}

      {covered ? <Text className="text-xs text-text-secondary">{covered}</Text> : null}
      {suggestion ? (
        <BalanceCallout title={t('trainingBalance.suggestionTitle')} text={suggestion} />
      ) : null}
    </View>
  );
}

function Building({
  summary,
}: {
  summary: Extract<TrainingBalanceSummary, { status: 'building' }>;
}) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const trained = useTrainedSoFarText(summary.groups);

  return (
    <View className="gap-3">
      <View className="gap-1">
        <Text className="text-base font-semibold text-text-primary">
          {t('trainingBalance.building.title')}
        </Text>
        <Text className="text-xs leading-relaxed text-text-secondary">
          {t('trainingBalance.building.body')}
        </Text>
      </View>
      <View className="gap-2.5">
        <TrainingBuildingRows sessions={summary.sessions} trainedWeeks={summary.trainedWeeks} />
      </View>
      {trained ? <Text className="text-xs text-text-secondary">{trained}</Text> : null}
      {summary.activity ? (
        <Text className="text-xs text-text-tertiary">
          {t('trainingBalance.activityDetail', {
            minutes: formatInteger(Math.round(summary.activity.weeklyMinutes)),
          })}
        </Text>
      ) : null}
    </View>
  );
}

function Activity({ activity }: { activity: TrainingBalanceActivity }) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const items = useActivityItems(activity);

  return (
    <View className="gap-3">
      <StatStrip items={items} />
      <Text className="text-xs leading-relaxed text-text-secondary">
        {t('trainingBalance.activity.guideline', {
          minutes: formatInteger(trainingRules.trainingBalance.activity.weeklyMinutes),
        })}
      </Text>
    </View>
  );
}

function Easing() {
  const { t } = useTranslation();

  return (
    <View className="gap-1">
      <Text className="text-base font-semibold text-text-primary">
        {t('trainingBalance.easing.title')}
      </Text>
      <Text className="text-xs leading-relaxed text-text-secondary">
        {t('trainingBalance.easing.body')}
      </Text>
    </View>
  );
}

export function TrainingSummaryFlat({
  summary,
  withParts = true,
}: {
  summary: ShownTrainingSummary;
  withParts?: boolean;
}) {
  switch (summary.status) {
    case 'scored':
      return <Scored summary={summary} withParts={withParts} />;
    case 'building':
      return <Building summary={summary} />;
    case 'activity':
      return <Activity activity={summary.activity} />;
    case 'easing':
      return <Easing />;
  }
}
