import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { getBandToneColor } from '@/components/progress/balance/bandToneColor';
import { PlatedBalanceAdviceRow } from '@/components/progress/balance/PlatedBalanceAdviceRow';
import { PlatedBalanceScoreRow } from '@/components/progress/balance/PlatedBalanceScoreRow';
import { TRAINING_BALANCE_BAND_KEYS } from '@/components/progress/trainingBalanceCopy';
import {
  TrainingActivityBody,
  TrainingBuildingBody,
  TrainingPartRows,
  useCoveredText,
  useSuggestionText,
} from '@/components/progress/TrainingBalanceShared';
import {
  type ShownTrainingSummary,
  type TrainingSummaryBlock,
  trainingSummaryBlocks,
  type TrainingSummaryPlacement,
} from '@/components/progress/trainingSummaryBlocks';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type {
  TrainingBalanceScored,
  TrainingBalanceSuggestion,
} from '@/utils/trainingBalance/types';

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

function SuggestionRow({
  suggestion,
  weeklySetsTarget,
}: {
  suggestion: TrainingBalanceSuggestion;
  weeklySetsTarget: number;
}) {
  const { t } = useTranslation();
  const text = useSuggestionText(suggestion, weeklySetsTarget);

  return <PlatedBalanceAdviceRow title={t('trainingBalance.suggestionTitle')} text={text} />;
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

function platedRow(block: TrainingSummaryBlock) {
  switch (block.kind) {
    case 'score':
      return <ScoreRow key="score" summary={block.summary} />;
    case 'details':
      return <DetailsRow key="details" summary={block.summary} withParts={block.withParts} />;
    case 'suggestion':
      return (
        <SuggestionRow
          key="suggestion"
          suggestion={block.suggestion}
          weeklySetsTarget={block.weeklySetsTarget}
        />
      );
    case 'building':
      return (
        <View key="building" className="p-3">
          <TrainingBuildingBody summary={block.summary} />
        </View>
      );
    case 'activity':
      return (
        <View key="activity" className="p-3">
          <TrainingActivityBody activity={block.activity} />
        </View>
      );
    case 'easing':
      return <EasingRow key="easing" />;
  }
}

export function platedTrainingRows(
  summary: ShownTrainingSummary,
  placement: TrainingSummaryPlacement
) {
  return trainingSummaryBlocks(summary, placement).map(platedRow);
}
