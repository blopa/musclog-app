import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BalanceCallout } from '@/components/progress/balance/BalanceCallout';
import { BalancePills } from '@/components/progress/balance/BalancePills';
import { BalanceScoreReadout } from '@/components/progress/balance/BalanceScoreReadout';
import { getBandToneColor } from '@/components/progress/balance/bandToneColor';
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

function Score({ summary }: { summary: TrainingBalanceScored }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();

  return (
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
  );
}

function Details({ summary, withParts }: { summary: TrainingBalanceScored; withParts: boolean }) {
  const covered = useCoveredText(summary.groups);

  return (
    <>
      {withParts ? (
        <View className="gap-2.5">
          <TrainingPartRows summary={summary} />
        </View>
      ) : null}
      {covered ? <Text className="text-xs text-text-secondary">{covered}</Text> : null}
    </>
  );
}

function Suggestion({
  suggestion,
  weeklySetsTarget,
}: {
  suggestion: TrainingBalanceSuggestion;
  weeklySetsTarget: number;
}) {
  const { t } = useTranslation();
  const text = useSuggestionText(suggestion, weeklySetsTarget);

  return <BalanceCallout title={t('trainingBalance.suggestionTitle')} text={text} />;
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

function FlatBlock({ block }: { block: TrainingSummaryBlock }) {
  switch (block.kind) {
    case 'score':
      return <Score summary={block.summary} />;
    case 'details':
      return <Details summary={block.summary} withParts={block.withParts} />;
    case 'suggestion':
      return <Suggestion suggestion={block.suggestion} weeklySetsTarget={block.weeklySetsTarget} />;
    case 'building':
      return <TrainingBuildingBody summary={block.summary} />;
    case 'activity':
      return <TrainingActivityBody activity={block.activity} />;
    case 'easing':
      return <Easing />;
  }
}

export function TrainingSummaryFlat({
  summary,
  placement,
}: {
  summary: ShownTrainingSummary;
  placement: TrainingSummaryPlacement;
}) {
  return (
    <View className="gap-4">
      {trainingSummaryBlocks(summary, placement).map((block) => (
        <FlatBlock key={block.kind} block={block} />
      ))}
    </View>
  );
}
