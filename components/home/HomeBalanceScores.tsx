import { Dumbbell, Utensils } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { PlatedList } from 'platework/src/skin/PlatedList';
import { isPlated } from 'platework/src/theme/skin';
import { Fragment, type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { HomeScoreSection, HomeScoreTip } from '@/components/home/HomeScoreSection';
import {
  DIET_BALANCE_BAND_KEYS,
  DIET_BALANCE_OPPORTUNITY_KEYS,
} from '@/components/progress/dietBalanceCopy';
import { DietBalanceDetailModal } from '@/components/progress/DietBalanceDetailModal';
import { useDietShortfallCopy } from '@/components/progress/DietBalanceShared';
import { TRAINING_BALANCE_BAND_KEYS } from '@/components/progress/trainingBalanceCopy';
import { TrainingBalanceDetailModal } from '@/components/progress/TrainingBalanceDetailModal';
import { useSuggestionText } from '@/components/progress/TrainingBalanceShared';
import { BALANCE_SCORE_SOURCES, type BalanceScoreSource } from '@/constants/settings';
import { useAppLock } from '@/context/AppLockContext';
import { useDietQuality } from '@/hooks/useDietQuality';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useTrainingBalance } from '@/hooks/useTrainingBalance';
import { shownBalanceScores, unlockedBalanceScores } from '@/utils/balanceScores';
import type {
  DietQualityScoreSummary,
  DietQualityWeeklyComparison,
} from '@/utils/dietQuality/types';
import type {
  TrainingBalanceGroup,
  TrainingBalanceSuggestion,
  TrainingBalanceSummary,
} from '@/utils/trainingBalance/types';

type ShownTraining = Exclude<TrainingBalanceSummary, { status: 'hidden' }>;

function TrainingTip({
  suggestion,
  weeklySetsTarget,
}: {
  suggestion: TrainingBalanceSuggestion;
  weeklySetsTarget: number;
}) {
  const { t } = useTranslation();
  const text = useSuggestionText(suggestion, weeklySetsTarget);

  return <HomeScoreTip title={t('trainingBalance.suggestionTitle')} text={text} />;
}

function useTrainingReading(summary: ShownTraining) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  switch (summary.status) {
    case 'scored':
      return {
        kind: 'score',
        score: summary.score,
        outOfLabel: t('trainingBalance.outOf100', { max: formatInteger(100) }),
        band: summary.band,
        bandLabel: t(TRAINING_BALANCE_BAND_KEYS[summary.band]),
      } as const;
    case 'building':
      return {
        kind: 'state',
        headline: t('trainingBalance.building.title'),
        detail: t('trainingBalance.building.body'),
      } as const;
    case 'activity':
      return {
        kind: 'state',
        headline: t('trainingBalance.activity.title'),
        detail: t('trainingBalance.activityDetail', {
          minutes: formatInteger(Math.round(summary.activity.weeklyMinutes)),
        }),
      } as const;
    case 'easing':
      return {
        kind: 'state',
        headline: t('trainingBalance.easing.title'),
        detail: t('trainingBalance.easing.body'),
      } as const;
  }
}

function HomeTrainingScore({
  summary,
  excludedGroups,
}: {
  summary: ShownTraining;
  excludedGroups: readonly TrainingBalanceGroup[];
}) {
  const { t } = useTranslation();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const reading = useTrainingReading(summary);
  const detailed = summary.status === 'scored' || summary.status === 'building';

  return (
    <View>
      <HomeScoreSection
        title={t('trainingBalance.title')}
        icon={Dumbbell}
        reading={reading}
        tip={
          summary.status === 'scored' && summary.suggestion ? (
            <TrainingTip
              suggestion={summary.suggestion}
              weeklySetsTarget={summary.weeklySetsTarget}
            />
          ) : null
        }
        onPress={detailed ? () => setDetailsOpen(true) : undefined}
        testID="home-training-balance-score"
      />
      {detailed ? (
        <TrainingBalanceDetailModal
          visible={detailsOpen}
          onClose={() => setDetailsOpen(false)}
          summary={summary}
          excludedGroups={excludedGroups}
        />
      ) : null}
    </View>
  );
}

function useDietReading(summary: DietQualityScoreSummary) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const shortfall = useDietShortfallCopy(summary);

  return summary.status === 'scored'
    ? ({
        kind: 'score',
        score: summary.score,
        outOfLabel: t('dietBalance.outOf100', { max: formatInteger(100) }),
        band: summary.band,
        bandLabel: t(DIET_BALANCE_BAND_KEYS[summary.band]),
      } as const)
    : ({ kind: 'state', headline: shortfall.title, detail: shortfall.progress } as const);
}

function HomeDietScore({ comparison }: { comparison: DietQualityWeeklyComparison }) {
  const { t } = useTranslation();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const summary = comparison.current;
  const reading = useDietReading(summary);
  const opportunity = summary.status === 'scored' ? summary.topOpportunity : null;

  return (
    <View>
      <HomeScoreSection
        title={t('dietBalance.title')}
        icon={Utensils}
        reading={reading}
        tip={
          opportunity ? (
            <HomeScoreTip
              title={t('dietBalance.opportunityPrefix')}
              text={t(DIET_BALANCE_OPPORTUNITY_KEYS[opportunity])}
            />
          ) : null
        }
        onPress={() => setDetailsOpen(true)}
        testID="home-diet-balance-score"
      />
      <DietBalanceDetailModal
        visible={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        comparison={comparison}
      />
    </View>
  );
}

function HomeBalanceCard({ sources }: { sources: readonly BalanceScoreSource[] }) {
  const theme = useTheme();
  const training = useTrainingBalance({ enabled: sources.includes('training') });
  const diet = useDietQuality({ enabled: sources.includes('diet') });

  const sections: ReactElement[] = [];

  if (sources.includes('training') && training.summary && training.summary.status !== 'hidden') {
    sections.push(
      <HomeTrainingScore
        key="training"
        summary={training.summary}
        excludedGroups={training.excludedGroups}
      />
    );
  }

  if (sources.includes('diet') && diet.comparison) {
    sections.push(<HomeDietScore key="diet" comparison={diet.comparison} />);
  }

  if (sections.length === 0) {
    return null;
  }

  return (
    <View className="mx-4 mb-4">
      {isPlated(theme.skin) ? (
        <PlatedList plateTone="cyan">{sections}</PlatedList>
      ) : (
        <GenericCard>
          {sections.map((section, index) => (
            <Fragment key={section.key}>
              {index > 0 ? <View className="border-t border-border-light" /> : null}
              {section}
            </Fragment>
          ))}
        </GenericCard>
      )}
    </View>
  );
}

export function HomeBalanceScores() {
  const { homeBalanceScores, showTrainingBalance, showDietBalance, trackingFocus } = useSettings();
  const isIntakeHidden = useHidesIntake();
  const { isLocked } = useAppLock();

  const chosen = BALANCE_SCORE_SOURCES.filter(
    (source) => homeBalanceScores === 'both' || homeBalanceScores === source
  );
  const shown = shownBalanceScores({
    showTrainingBalance,
    showDietBalance,
    trackingFocus,
    isIntakeHidden,
  });
  const sources = unlockedBalanceScores(
    shown.filter((source) => chosen.includes(source)),
    isLocked
  );

  return sources.length === 0 ? null : <HomeBalanceCard sources={sources} />;
}
