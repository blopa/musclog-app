import { Clock, Flame, Trophy } from 'lucide-react-native';
import { AnimatedContent } from 'platework/src/components/AnimatedContent';
import { SkeletonLoader } from 'platework/src/components/SkeletonLoader';
import { TextButton } from 'platework/src/components/TextButton';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { DetailedItemCard } from '@/components/cards/DetailedItemCard';
import { WorkoutFoodEmptyState } from '@/components/WorkoutFoodEmptyState';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useTheme } from '@/hooks/useTheme';
import type { UseWorkoutHistoryResultFlat } from '@/hooks/useWorkoutHistory';

type HomeRecentWorkoutEntry = UseWorkoutHistoryResultFlat['workouts'][number];

type HomeRecentWorkoutsProps = {
  workouts: HomeRecentWorkoutEntry[];
  isLoading: boolean;
  onStartWorkout: () => void;
  onSelectWorkout: (workoutId: string) => void;
  showStartWorkoutLink: boolean;
};

export function HomeRecentWorkouts({
  workouts,
  isLoading,
  onStartWorkout,
  onSelectWorkout,
  showStartWorkoutLink,
}: HomeRecentWorkoutsProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatEnergy } = useEnergyUnit();

  if (isLoading) {
    return (
      <View className="gap-3">
        {[1, 2].map((i) => (
          <SkinBox
            key={i}
            className="rounded-card border bg-bg-card p-4"
            style={{ borderColor: theme.colors.background.ink5 }}
          >
            <View className="flex-row items-center gap-3">
              <SkeletonLoader
                width={theme.size['12']}
                height={theme.size['12']}
                borderRadius={theme.borderRadius.md}
              />
              <View className="flex-1 gap-2">
                <SkeletonLoader width="70%" height={theme.size['4']} />
                <SkeletonLoader width="50%" height={theme.size['3']} />
              </View>
            </View>
          </SkinBox>
        ))}
      </View>
    );
  }

  if (workouts.length === 0) {
    return (
      <AnimatedContent>
        <WorkoutFoodEmptyState type="workout" onButtonPress={onStartWorkout} />
      </AnimatedContent>
    );
  }

  return (
    <AnimatedContent>
      <View className="gap-3">
        {workouts.map((workout) => (
          <DetailedItemCard
            key={workout.id}
            item={{
              name: workout.name,
              media: workout.image,
              itemOne: { value: formatEnergy(workout.calories), icon: Flame },
              itemTwo: { value: workout.duration, icon: Clock },
              itemThree: {
                value: workout.prs !== null ? workout.prs : '--',
                icon: Trophy,
              },
            }}
            description={t('common.joinBullet', { first: workout.date, second: workout.duration })}
            onPress={() => onSelectWorkout(workout.id)}
          />
        ))}

        {showStartWorkoutLink ? (
          <TextButton label={t('startWorkout.label')} onPress={onStartWorkout} />
        ) : null}
      </View>
    </AnimatedContent>
  );
}
