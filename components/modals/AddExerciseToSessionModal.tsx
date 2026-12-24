import { PlusCircle } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { SelectedExerciseCard } from '@/components/cards/SelectedExerciseCard';
import { Button } from '@/components/theme/Button';
import { StepperInlineInput } from '@/components/theme/StepperInlineInput';
import { database } from '@/database';
import WorkoutLog from '@/database/models/WorkoutLog';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { handleError } from '@/utils/handleError';

import { ExercisePickerCreate } from './exercisePicker/ExercisePickerCreate';
import { ExercisePickerList } from './exercisePicker/ExercisePickerList';
import { ExercisePickerSelection } from './exercisePicker/ExercisePickerSelection';
import { useExercisePicker } from './exercisePicker/useExercisePicker';
import { FullScreenModal } from './FullScreenModal';

type AddExerciseToSessionModalProps = {
  visible: boolean;
  onClose: () => void;
  onShow?: () => void;
  workoutLogId: string;
  onAdded?: () => void;
};

export function AddExerciseToSessionModal({
  visible,
  onClose,
  onShow,
  workoutLogId,
  onAdded,
}: AddExerciseToSessionModalProps) {
  const { t } = useTranslation();
  const [selectedExerciseId, setSelectedExerciseId] = useKeyedState<string | null>(
    (previous) => (previous === undefined || visible ? null : previous.value),
    [visible]
  );
  const [numberOfSets, setNumberOfSets] = useKeyedState<number>(
    (previous) => (previous === undefined || visible ? 3 : previous.value),
    [visible]
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const picker = useExercisePicker({ visible });

  const selectedExercise = useMemo(
    () => picker.exercises.find((ex) => ex.id === selectedExerciseId) ?? null,
    [picker.exercises, selectedExerciseId]
  );

  const handleAddToWorkout = useCallback(async () => {
    if (!selectedExerciseId || !workoutLogId) {
      return;
    }

    try {
      setIsSubmitting(true);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      let suggestedWeightKg: number | undefined;
      let suggestedReps: number | undefined;
      try {
        const suggested =
          await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise(selectedExerciseId);
        suggestedWeightKg = suggested.weightKg;
        suggestedReps = suggested.reps;
      } catch {}

      const log = await database.get<WorkoutLog>('workout_logs').find(workoutLogId);
      await log.addAdHocExerciseSets(selectedExerciseId, numberOfSets, {
        suggestedWeightKg,
        suggestedReps,
      });

      onAdded?.();
      onClose();
    } catch (err) {
      handleError(err, 'AddExerciseToSessionModal.handleSubmit', {
        snackbarMessage: err instanceof Error ? err.message : t('common.error'),
      });
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedExerciseId, workoutLogId, numberOfSets, onAdded, onClose, t]);

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      onShow={onShow}
      title={t('freeTraining.addExercise.title')}
      renderScroller={(scroller) =>
        selectedExercise ? (
          <ExercisePickerSelection scroller={scroller}>
            <View className="mb-6">
              <SelectedExerciseCard
                exerciseName={selectedExercise.name ?? ''}
                exerciseCategory={selectedExercise.muscleGroup ?? undefined}
                exerciseType={selectedExercise.equipmentType ?? undefined}
                onChange={() => setSelectedExerciseId(null)}
              />
              <View className="mt-4">
                <StepperInlineInput
                  label={t('freeTraining.addExercise.numberOfSets')}
                  value={numberOfSets}
                  maxFractionDigits={0}
                  onIncrement={() => setNumberOfSets((prev) => Math.min(prev + 1, 99))}
                  onDecrement={() => setNumberOfSets((prev) => Math.max(1, prev - 1))}
                  onChangeValue={(num) =>
                    setNumberOfSets(Math.max(1, Math.min(99, Math.round(num))))
                  }
                />
              </View>
            </View>
          </ExercisePickerSelection>
        ) : (
          <ExercisePickerList
            scroller={scroller}
            picker={picker}
            selectedId={selectedExerciseId ?? undefined}
            onSelect={setSelectedExerciseId}
          />
        )
      }
      footer={
        <Button
          label={t('freeTraining.addExercise.addToWorkout')}
          variant="gradientCta"
          size="md"
          width="full"
          icon={PlusCircle}
          onPress={handleAddToWorkout}
          disabled={!selectedExerciseId || picker.isLoading || isSubmitting}
          loading={picker.isLoading || isSubmitting}
        />
      }
    >
      <ExercisePickerCreate
        picker={picker}
        onCreated={(exercise) => setSelectedExerciseId(exercise.id)}
      />
    </FullScreenModal>
  );
}
