import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { PlanReview } from '@/components/planReview/PlanReview';
import { FieldError } from '@/components/theme/FieldError';
import type { ShareEdit } from '@/hooks/useShareEdit';
import { countReviewExercises } from '@/utils/planReview/model';
import { reviewWorkoutsFromShare } from '@/utils/planReview/share';
import type { WorkoutShareEnvelope } from '@/utils/share/shareEnvelope';

type Props = {
  envelope: WorkoutShareEnvelope;
  onEdit: ShareEdit;
  readOnly?: boolean;
};

export function WorkoutShareReview({ envelope, onEdit, readOnly }: Props) {
  const { t } = useTranslation();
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
      <FieldError
        message={countReviewExercises(workouts) === 0 ? t('workouts.planReview.empty') : null}
      />
      <PlanReview
        readOnly={readOnly}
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
