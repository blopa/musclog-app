import { StatStrip } from 'platework/src/components/StatStrip';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { getBandToneColor } from '@/components/progress/balance/bandToneColor';
import { PlatedBalanceAdviceRow } from '@/components/progress/balance/PlatedBalanceAdviceRow';
import { PlatedBalanceScoreRow } from '@/components/progress/balance/PlatedBalanceScoreRow';
import {
  TRAINING_BALANCE_BAND_KEYS,
  wellCoveredGroups,
} from '@/components/progress/trainingBalanceCopy';
import type { ShownTrainingSummary } from '@/components/progress/TrainingBalanceFlat';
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

type BuildingSummary = Extract<TrainingBalanceSummary, { status: 'building' }>;

function ScoreRow({ summary }: { summary: TrainingBalanceScored }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();

  return (
    <PlatedBalanceScoreRow
      score={summary.score}
      outOfLabel={t('trainingBalance.outOf100', { max: formatInteger(100) })}
      bandLabel={t(TRAINING_BALANCE_BAND_KEYS[summary.band])}
      bandColor={getBandToneColor(summary.band, theme)}
    >
      <Text className="text-xs text-text-tertiary">
        {t('trainingBalance.sessions', { count: summary.sessions })}
      </Text>
    </PlatedBalanceScoreRow>
  );
}

function DetailsRow({
  summary,
  withParts,
}: {
  summary: TrainingBalanceScored;
  withParts: boolean;
}) {
  const covered = useCoveredText(summary.groups);

  return (
    <View className="gap-2.5 p-3">
      {withParts ? <TrainingPartRows summary={summary} /> : null}
      {covered ? <Text className="text-xs text-text-secondary">{covered}</Text> : null}
    </View>
  );
}

function SuggestionRow({ summary }: { summary: TrainingBalanceScored }) {
  const { t } = useTranslation();
  const suggestion = useSuggestionText(summary.suggestion);

  return (
    <PlatedBalanceAdviceRow title={t('trainingBalance.suggestionTitle')} text={suggestion ?? ''} />
  );
}

function BuildingRow({ summary }: { summary: BuildingSummary }) {
  const { t } = useTranslation();
  const displayFont = useDisplayFont();
  const { formatInteger } = useFormatAppNumber();
  const trained = useTrainedSoFarText(summary.groups);

  return (
    <View className="gap-3 p-3">
      <View className="gap-1">
        <Text className="pr-1 text-base font-semibold text-text-primary" style={displayFont}>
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

function ActivityRows({ activity }: { activity: TrainingBalanceActivity }) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const items = useActivityItems(activity);

  return (
    <View className="gap-3 p-3">
      <StatStrip items={items} />
      <Text className="text-xs leading-relaxed text-text-secondary">
        {t('trainingBalance.activity.guideline', {
          minutes: formatInteger(trainingRules.trainingBalance.activity.weeklyMinutes),
        })}
      </Text>
    </View>
  );
}

function EasingRow() {
  const { t } = useTranslation();

  return (
    <PlatedBalanceAdviceRow
      title={t('trainingBalance.easing.title')}
      text={t('trainingBalance.easing.body')}
    />
  );
}

export function platedTrainingRows(summary: ShownTrainingSummary, withParts = true) {
  switch (summary.status) {
    case 'scored':
      return [
        <ScoreRow key="score" summary={summary} />,
        ...(withParts || wellCoveredGroups(summary.groups).length > 0
          ? [<DetailsRow key="details" summary={summary} withParts={withParts} />]
          : []),
        ...(summary.suggestion ? [<SuggestionRow key="suggestion" summary={summary} />] : []),
      ];
    case 'building':
      return [<BuildingRow key="building" summary={summary} />];
    case 'activity':
      return [<ActivityRows key="activity" activity={summary.activity} />];
    case 'easing':
      return [<EasingRow key="easing" />];
  }
}
