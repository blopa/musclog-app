import { FormFooter } from 'platework/src/components/FormFooter';
import { TextInput } from 'platework/src/components/TextInput';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { DiscardChangesModal } from '@/components/modals/DiscardChangesModal';
import { exercisePickerModalProps } from '@/components/modals/exercisePicker/exercisePickerModalProps';
import { useExercisePicker } from '@/components/modals/exercisePicker/useExercisePicker';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { handleError } from '@/utils/handleError';
import type { ReviewAddTarget } from '@/utils/planReview/model';

type Props = {
  workoutIndex: number | null;
  defaultName: string;
  onAdd: (target: ReviewAddTarget, exercise: Exercise) => void;
  onClose: () => void;
};

export function PlanReviewAddModal({ workoutIndex, defaultName, onAdd, onClose }: Props) {
  const { t } = useTranslation();
  const picker = useExercisePicker({ visible: true });
  const [name, setName] = useState(defaultName);
  const [selectedId, setSelectedId] = useSubModalState<string | null>(true, null);
  const [saving, setSaving] = useState(false);
  const isNewWorkout = workoutIndex === null;
  const nested = useCloseAfterNestedModals(onClose);
  const guard = useDiscardGuard({
    visible: true,
    isDirty: (isNewWorkout && name !== defaultName) || selectedId !== null,
    onDiscard: nested.closeAfterNested,
  });

  const add = async () => {
    if (!selectedId || (isNewWorkout && !name.trim()) || saving) {
      return;
    }

    setSaving(true);
    try {
      const exercise = await database.get<Exercise>('exercises').find(selectedId);
      onAdd(isNewWorkout ? { name: name.trim() } : { workout: workoutIndex }, exercise);
      nested.closeAfterNested();
    } catch (error) {
      handleError(error, 'PlanReview.add', {
        snackbarMessage: t('createWorkout.addExerciseError'),
      });
    } finally {
      setSaving(false);
    }
  };

  const pickerProps = exercisePickerModalProps({
    picker,
    selectedId: selectedId ?? undefined,
    onSelect: setSelectedId,
    tabsHeading: t('workouts.addExercise.targetMuscle'),
    intro: isNewWorkout ? (
      <View className="mb-4 gap-4">
        <Text className="text-sm text-text-secondary">
          {t('workouts.planReview.newWorkoutHint')}
        </Text>
        <TextInput label={t('createWorkout.workoutTitle')} value={name} onChangeText={setName} />
      </View>
    ) : null,
    onCreated: (exercise) => setSelectedId(exercise.id),
  });

  return (
    <FullScreenModal
      visible
      title={t(isNewWorkout ? 'workouts.planReview.addWorkout' : 'workouts.planReview.addExercise')}
      onClose={guard.requestClose}
      closable={!saving}
      renderScroller={pickerProps.renderScroller}
      footer={
        <FormFooter
          label={t(
            isNewWorkout ? 'workouts.planReview.addWorkout' : 'workouts.planReview.addExercise'
          )}
          disabled={!selectedId || (isNewWorkout && !name.trim())}
          loading={saving}
          onPress={() => void add()}
        />
      }
      modals={
        <NestedModalScope closer={nested}>
          {pickerProps.modals}
          <DiscardChangesModal {...guard.confirmationProps} />
        </NestedModalScope>
      }
    />
  );
}
