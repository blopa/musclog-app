import { Text, View } from 'react-native';

import { PlanReview } from '@/components/planReview/PlanReview';
import type { ShareAdd, ShareEdit } from '@/hooks/useShareEdit';
import { reviewWorkoutsFromShare } from '@/utils/planReview/share';
import type { WorkoutShareEnvelope } from '@/utils/share/shareEnvelope';

type Props = {
  envelope: WorkoutShareEnvelope;
  onEdit: ShareEdit;
  onAdd: ShareAdd;
  readOnly?: boolean;
};

export function WorkoutShareReview({ envelope, onEdit, onAdd, readOnly }: Props) {
  const workouts = reviewWorkoutsFromShare(envelope);

  return (
    <View className="gap-4">
      <View className="gap-1">
        {workouts.length === 1 && workouts[0].name === envelope.summary.name ? null : (
          <Text className="text-xl font-bold text-text-primary">{envelope.summary.name}</Text>
        )}
        {envelope.summary.description ? (
          <Text className="text-sm text-text-secondary">{envelope.summary.description}</Text>
        ) : null}
      </View>
      <PlanReview
        readOnly={readOnly}
        allowAddWorkout={envelope.kind === 'workoutPlan'}
        onAdd={onAdd}
        workouts={workouts}
        onEdit={(position, patch, replacement) =>
          onEdit(
            position,
            patch,
            replacement
              ? {
                  id: replacement.id,
                  name: replacement.name,
                  equipment_type: replacement.equipmentType,
                }
              : undefined
          )
        }
      />
    </View>
  );
}
