import { GenericCard } from 'platework/src/components/GenericCard';
import { FlexRules } from 'platework/src/skin/FlexRules';
import { isPlated } from 'platework/src/theme/skin';
import { Fragment, type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { type HomeScoreReading, HomeScoreTile } from '@/components/home/HomeScoreTile';
import {
  BALANCE_SCORE_COPY,
  type BalanceReading,
  dietBalanceReading,
  trainingBalanceReading,
} from '@/components/progress/balance/balanceReadings';
import { DietBalanceDetailModal } from '@/components/progress/DietBalanceDetailModal';
import { TrainingBalanceDetailModal } from '@/components/progress/TrainingBalanceDetailModal';
import { BALANCE_SCORE_SOURCES, type BalanceScoreSource } from '@/constants/settings';
import type { TrackingFocus } from '@/constants/trackingFocus';
import { useAppLock } from '@/context/AppLockContext';
import { useDietQuality } from '@/hooks/useDietQuality';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useHidesIntake } from '@/hooks/useHidesIntake';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useTrainingBalance } from '@/hooks/useTrainingBalance';
import {
  belongsOnBalanceCard,
  enabledBalanceScores,
  hasDietBalanceData,
  hasTrainingBalanceData,
  unlockedBalanceScores,
} from '@/utils/balanceScores';
import type { DietQualityWeeklyComparison } from '@/utils/dietQuality/types';
import type { TrainingBalanceGroup, TrainingBalanceSummary } from '@/utils/trainingBalance/types';

type ShownTraining = Exclude<TrainingBalanceSummary, { status: 'hidden' }>;

function useTileProps(source: BalanceScoreSource, reading: BalanceReading) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { labelKey, titleKey, outOfKey, tilt } = BALANCE_SCORE_COPY[source];
  const shown: HomeScoreReading =
    reading.kind === 'score'
      ? {
          kind: 'score',
          score: reading.score,
          outOfLabel: t(outOfKey, { max: formatInteger(100) }),
          bandLabel: t(reading.bandKey),
        }
      : { kind: 'state', label: t(reading.noteKey) };

  return { label: t(labelKey), title: t(titleKey), tilt, reading: shown };
}

function HomeTrainingScore({
  summary,
  excludedGroups,
  wide,
}: {
  summary: ShownTraining;
  excludedGroups: readonly TrainingBalanceGroup[];
  wide: boolean;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const tileProps = useTileProps('training', trainingBalanceReading(summary));
  const detailed = summary.status === 'scored' || summary.status === 'building';

  return (
    <View>
      <HomeScoreTile
        {...tileProps}
        wide={wide}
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

function HomeDietScore({
  comparison,
  wide,
}: {
  comparison: DietQualityWeeklyComparison;
  wide: boolean;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const tileProps = useTileProps('diet', dietBalanceReading(comparison.current));

  return (
    <View>
      <HomeScoreTile
        {...tileProps}
        wide={wide}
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

function HomeBalanceCard({
  sources,
  trackingFocus,
}: {
  sources: readonly BalanceScoreSource[];
  trackingFocus: TrackingFocus;
}) {
  const theme = useTheme();
  const training = useTrainingBalance({ enabled: sources.includes('training') });
  const diet = useDietQuality({ enabled: sources.includes('diet') });

  const trainingSummary =
    sources.includes('training') &&
    training.summary &&
    training.summary.status !== 'hidden' &&
    belongsOnBalanceCard('training', trackingFocus, hasTrainingBalanceData(training.summary))
      ? training.summary
      : null;
  const dietComparison =
    sources.includes('diet') &&
    diet.comparison &&
    belongsOnBalanceCard('diet', trackingFocus, hasDietBalanceData(diet.comparison.current))
      ? diet.comparison
      : null;
  const alone = !trainingSummary || !dietComparison;
  const sections: ReactElement[] = [];

  if (trainingSummary) {
    sections.push(
      <HomeTrainingScore
        key="training"
        summary={trainingSummary}
        excludedGroups={training.excludedGroups}
        wide={alone}
      />
    );
  }

  if (dietComparison) {
    sections.push(<HomeDietScore key="diet" comparison={dietComparison} wide={alone} />);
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
  const enabled = enabledBalanceScores({ showTrainingBalance, showDietBalance, isIntakeHidden });
  const sources = unlockedBalanceScores(
    enabled.filter((source) => chosen.includes(source)),
    isLocked
  );

  return sources.length === 0 ? null : (
    <HomeBalanceCard sources={sources} trackingFocus={trackingFocus} />
  );
}
