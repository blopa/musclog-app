import { useTranslation } from 'react-i18next';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { WorkoutSessionHistoryModal } from '@/components/modals/WorkoutSessionHistoryModal';
import type { WorkoutTodayActions } from '@/components/workout/useWorkoutTodayActions';
import { tracksWorkouts } from '@/constants/trackingFocus';
import { useComebackState } from '@/hooks/useComebackState';

type WorkoutTodayModalsProps = {
  actions: WorkoutTodayActions;
};

export function WorkoutTodayModals({ actions }: WorkoutTodayModalsProps) {
  const { t } = useTranslation();
  const { phase, state, isLoading } = useComebackState();
  const canStartQuick =
    !isLoading &&
    phase === 'ramp' &&
    tracksWorkouts(state.track) &&
    actions.previewTemplate?.type !== 'cardio' &&
    actions.previewTemplate?.type !== 'flexibility';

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
      onStartTimeBudget={
        actions.previewTemplate &&
        ['strength', 'calisthenics', 'free', 'other'].includes(
          actions.previewTemplate.type ?? 'strength'
        )
          ? actions.handleStartTimeBudgetFromPreview
          : undefined
      }
      onStartQuickComeback={
        canStartQuick ? () => void actions.handleStartQuickComebackFromPreview() : undefined
      }
    />
  );
}
