import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { FieldError } from '@/components/theme/FieldError';
import { FormFooter } from '@/components/theme/FormFooter';
import { WorkoutPlanDraftReview } from '@/components/workout/WorkoutPlanDraftReview';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useTheme } from '@/hooks/useTheme';
import type { GenerateWorkoutPlanResponse } from '@/utils/coachAI';
import { handleError } from '@/utils/handleError';
import { type PreparedWorkoutPlan, prepareWorkoutPlan } from '@/utils/workoutAI';

import { FullScreenModal } from './FullScreenModal';

type WorkoutPlanReviewModalProps = {
  draft: GenerateWorkoutPlanResponse;
  onClose: () => void;
  onSave: (plan: PreparedWorkoutPlan) => Promise<void>;
};

export function WorkoutPlanReviewModal({ draft, onClose, onSave }: WorkoutPlanReviewModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [isSaving, setIsSaving] = useState(false);
  const { value: plan, isLoading } = useKeyedAsync<
    GenerateWorkoutPlanResponse,
    PreparedWorkoutPlan | null
  >(draft, prepareWorkoutPlan, null, { scope: 'WorkoutPlanReviewModal.prepare' });
  const usablePlan = plan && plan.templates.length > 0 ? plan : null;

  const handleSave = async () => {
    if (!usablePlan) {
      return;
    }

    setIsSaving(true);
    try {
      await onSave(usablePlan);
      onClose();
    } catch (error) {
      handleError(error, 'WorkoutPlanReviewModal.save', {
        snackbarMessage: t('coach.plan.saveFailed'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <FullScreenModal
      visible
      onClose={onClose}
      title={t('coach.plan.review')}
      closable={!isSaving}
      footer={
        usablePlan ? (
          <FormFooter
            label={t('workouts.aiGeneration.saveButton')}
            onPress={handleSave}
            loading={isSaving}
          />
        ) : undefined
      }
    >
      {isLoading ? (
        <View className="items-center py-12">
          <ActivityIndicator color={theme.colors.accent.primary} />
        </View>
      ) : null}
      {usablePlan ? <WorkoutPlanDraftReview plan={usablePlan} /> : null}
      {!isLoading && !usablePlan ? (
        <View className="p-4">
          <FieldError message={t('coach.plan.openFailed')} />
        </View>
      ) : null}
    </FullScreenModal>
  );
}
