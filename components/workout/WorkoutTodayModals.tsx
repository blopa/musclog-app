import { useTranslation } from 'react-i18next';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { WorkoutSessionHistoryModal } from '@/components/modals/WorkoutSessionHistoryModal';
import type { WorkoutTodayActions } from '@/components/workout/useWorkoutTodayActions';

type WorkoutTodayModalsProps = {
  actions: WorkoutTodayActions;
};

export function WorkoutTodayModals({ actions }: WorkoutTodayModalsProps) {
  const { t } = useTranslation();

  if (actions.isDiscardInterruptedConfirmVisible) {
    return (
      <ConfirmationModal
        visible={true}
        onClose={actions.closeDiscardConfirm}
        onConfirm={actions.confirmDiscardInterrupted}
        title={t('workouts.interruptedSession.discardConfirmTitle')}
        message={t('workouts.interruptedSession.discardConfirmMessage')}
        confirmLabel={t('workouts.interruptedSession.discardConfirm')}
        cancelLabel={t('workouts.interruptedSession.discardCancel')}
        variant="destructive"
        isLoading={actions.isDiscardingInterrupted}
      />
    );
  }

  return (
    <WorkoutSessionHistoryModal
      visible={
        actions.isPreviewModalVisible && !!actions.previewTemplate
          ? !actions.isLoadingPreview
          : false
      }
      onClose={actions.closePreview}
      isPreview={true}
      workoutTemplate={actions.previewTemplate || undefined}
      templateSets={actions.previewTemplateSets}
      templateExercises={actions.previewTemplateExercises}
      exercises={actions.previewExercises}
      onStartWorkout={() => void actions.handleStartWorkoutFromPreview()}
    />
  );
}
