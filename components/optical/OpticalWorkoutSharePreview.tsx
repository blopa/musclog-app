import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import type { WorkoutShareSummary } from '@/utils/share/shareEnvelope';

interface OpticalWorkoutSharePreviewProps {
  summary: WorkoutShareSummary;
}

export function OpticalWorkoutSharePreview({ summary }: OpticalWorkoutSharePreviewProps) {
  const { t } = useTranslation();

  return (
    <View className="gap-4">
      <View className="gap-1">
        <Text className="text-xl font-bold text-text-primary">{summary.name}</Text>
        {summary.description ? (
          <Text className="text-sm text-text-secondary">{summary.description}</Text>
        ) : null}
      </View>

      <Text className="text-sm text-text-secondary">
        {t('opticalTransfer.workoutShare.workouts', {
          count: summary.workouts.length,
        })}
      </Text>

      {summary.workouts.map((workout, index) => (
        <View className="gap-1" key={`${workout.name}-${index}`}>
          <Text className="text-sm font-semibold text-text-primary">{workout.name}</Text>
          <Text className="text-sm text-text-secondary">
            {t('opticalTransfer.workoutShare.exercises', { count: workout.exerciseCount })}
          </Text>
        </View>
      ))}
    </View>
  );
}
