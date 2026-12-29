import { Home, Share2, Trophy } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { TextButton } from 'platework/src/components/TextButton';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { WorkoutSummaryStatsCard } from '@/components/cards/WorkoutSummaryStatsCard';
import { LoggyPose, useLoggyVisible } from '@/components/LoggyPose';
import { WorkoutSummaryHeader } from '@/components/WorkoutSummaryHeader';
import { SUMMARY_POSE_HEIGHT, summaryPoseFor } from '@/components/workoutSummaryPose';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';

type GoalProgress = { exerciseName: string; current: number; target: number; unit: string };

type WorkoutSummaryCelebrationProps = {
  children?: ReactNode;
  onGoHome: () => void;
  onShareSummary?: () => void;
  onGetFeedback?: () => void;
  isGetFeedbackLoading?: boolean;
  sessionFeedback?: ReactNode;
  totalTime: string;
  volume: string;
  volumeUnit: string;
  personalRecords: number;
  caloriesBurned?: number;
  goalProgress?: GoalProgress[];
};

function GoalProgressCard({ exerciseName, current, target, unit }: GoalProgress) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatDecimal, formatInteger } = useFormatAppNumber();
  const percent = Math.min(100, Math.round((current / target) * 100));

  return (
    <GenericCard variant="flat">
      <View className="p-4">
        <View className="mb-3 flex-row items-center gap-3">
          <Trophy size={theme.iconSize.lg} color={theme.colors.accent.primary} />
          <View className="min-w-0 flex-1">
            <Text className="font-bold text-text-primary">
              {t('workoutSummary.goalTitle', { name: exerciseName })}
            </Text>
            <Text className="text-xs text-text-secondary">
              {`${formatDecimal(current, 1)} / ${formatDecimal(target, 1)} ${unit}`}
            </Text>
          </View>
        </View>
        <View className="h-2 w-full overflow-hidden rounded-full bg-bg-tint">
          <View className="h-full bg-accent-primary" style={{ width: `${percent}%` }} />
        </View>
        <Text className="mt-2 text-center text-xs font-semibold text-accent-primary">
          {percent === 100
            ? t('exerciseGoals.card.congratulations')
            : t('workoutSummary.goalProgress', { percent: formatInteger(percent) })}
        </Text>
      </View>
    </GenericCard>
  );
}

export function WorkoutSummaryCelebration({
  children,
  onGoHome,
  onShareSummary,
  onGetFeedback,
  isGetFeedbackLoading = false,
  sessionFeedback,
  totalTime,
  volume,
  volumeUnit,
  personalRecords,
  caloriesBurned,
  goalProgress = [],
}: WorkoutSummaryCelebrationProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const showLoggy = useLoggyVisible();
  const insets = useAppSafeAreaInsets();

  return (
    <ScrollView
      className="flex-1 bg-bg-primary"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <View
        className="w-full flex-1 justify-center gap-6 px-6"
        style={{
          paddingTop: insets.top + theme.spacing.padding['2xl'],
          paddingBottom: insets.bottom + theme.spacing.padding.xl,
        }}
      >
        <View className="items-center gap-4">
          {showLoggy ? (
            <LoggyPose pose={summaryPoseFor(personalRecords)} height={SUMMARY_POSE_HEIGHT} />
          ) : null}
          <WorkoutSummaryHeader />
        </View>

        <WorkoutSummaryStatsCard
          totalTime={totalTime}
          volume={volume}
          volumeUnit={volumeUnit}
          personalRecords={personalRecords}
          caloriesBurned={caloriesBurned}
        />

        {goalProgress.map((goal) => (
          <GoalProgressCard key={`${goal.exerciseName}-${goal.target}`} {...goal} />
        ))}

        {children}

        <View className="gap-3">
          {sessionFeedback || onGetFeedback ? (
            <View className="flex-row flex-wrap gap-3">
              {sessionFeedback ? (
                <View className="grow basis-[150px]">{sessionFeedback}</View>
              ) : null}
              {onGetFeedback ? (
                <View className="grow basis-[150px]">
                  <Button
                    label={
                      isGetFeedbackLoading
                        ? t('workoutSummary.gettingFeedback')
                        : t('workoutSummary.getFeedback')
                    }
                    variant="outline"
                    size="sm"
                    width="full"
                    onPress={onGetFeedback}
                    disabled={isGetFeedbackLoading}
                    loading={isGetFeedbackLoading}
                  />
                </View>
              ) : null}
            </View>
          ) : null}

          <Button
            label={t('workoutSummary.goHome')}
            icon={Home}
            variant="accent"
            size="md"
            width="full"
            onPress={onGoHome}
          />

          {onShareSummary ? (
            <TextButton
              icon={Share2}
              tone="muted"
              align="center"
              label={t('workoutSummary.shareSummary')}
              onPress={onShareSummary}
            />
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}
