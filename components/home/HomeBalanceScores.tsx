import { Dumbbell, Utensils } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { HomeScoreRow } from '@/components/home/HomeScoreRow';
import { DIET_BALANCE_BAND_KEYS } from '@/components/progress/dietBalanceCopy';
import { DietBalanceDetailModal } from '@/components/progress/DietBalanceDetailModal';
import { TRAINING_BALANCE_BAND_KEYS } from '@/components/progress/trainingBalanceCopy';
import { TrainingBalanceDetailModal } from '@/components/progress/TrainingBalanceDetailModal';
import { BALANCE_SCORE_SOURCES, type BalanceScoreSource } from '@/constants/settings';
import { useAppLock } from '@/context/AppLockContext';
import { useDietQuality } from '@/hooks/useDietQuality';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useSettings } from '@/hooks/useSettings';
import { useTrainingBalance } from '@/hooks/useTrainingBalance';
import { shownBalanceScores, unlockedBalanceScores } from '@/utils/balanceScores';
import type {
  DietQualityScoreSummary,
  DietQualityWeeklyComparison,
} from '@/utils/dietQuality/types';
import type { TrainingBalanceGroup, TrainingBalanceSummary } from '@/utils/trainingBalance/types';

type ShownTraining = Exclude<TrainingBalanceSummary, { status: 'hidden' }>;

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
      return { kind: 'state', label: t('widgets.balance.takingShape') } as const;
    case 'activity':
      return { kind: 'state', label: t('widgets.balance.cardioOnly') } as const;
    case 'easing':
      return { kind: 'state', label: t('widgets.balance.easingBack') } as const;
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
      <HomeScoreRow
        label={t('widgets.balance.training')}
        title={t('trainingBalance.title')}
        icon={Dumbbell}
        reading={reading}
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

  switch (summary.status) {
    case 'scored':
      return {
        kind: 'score',
        score: summary.score,
        outOfLabel: t('dietBalance.outOf100', { max: formatInteger(100) }),
        band: summary.band,
        bandLabel: t(DIET_BALANCE_BAND_KEYS[summary.band]),
      } as const;
    case 'insufficient_days':
      return { kind: 'state', label: t('widgets.balance.moreDays') } as const;
    case 'insufficient_coverage':
      return { kind: 'state', label: t('widgets.balance.missingData') } as const;
  }
}

function HomeDietScore({ comparison }: { comparison: DietQualityWeeklyComparison }) {
  const { t } = useTranslation();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const reading = useDietReading(comparison.current);

  return (
    <View>
      <HomeScoreRow
        label={t('widgets.balance.diet')}
        title={t('dietBalance.title')}
        icon={Utensils}
        reading={reading}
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
      <GenericCard>
        <View className="py-1.5">{sections}</View>
      </GenericCard>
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
