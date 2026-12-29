import { GenericCard } from 'platework/src/components/GenericCard';
import { FlexRules } from 'platework/src/skin/FlexRules';
import { isPlated } from 'platework/src/theme/skin';
import { Fragment, type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { HomeScoreTile } from '@/components/home/HomeScoreTile';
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
import { useTheme } from '@/hooks/useTheme';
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
      <HomeScoreTile
        label={t('widgets.balance.training')}
        title={t('trainingBalance.title')}
        reading={reading}
        tilt={-8}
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
      <HomeScoreTile
        label={t('widgets.balance.diet')}
        title={t('dietBalance.title')}
        reading={reading}
        tilt={-12}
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

  const divider = isPlated(theme.skin)
    ? { width: theme.skin.outline.regular, backgroundColor: theme.skin.tones.dark.outline }
    : { width: 1, backgroundColor: theme.colors.border.light };

  return (
    <View className="mx-4 mb-4">
      <GenericCard>
        <FlexRules mode="strict">
          <View className="flex-row">
            {sections.map((section, index) => (
              <Fragment key={section.key}>
                {index > 0 ? <View style={divider} /> : null}
                <View className="min-w-0 flex-1 justify-center">{section}</View>
              </Fragment>
            ))}
          </View>
        </FlexRules>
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
