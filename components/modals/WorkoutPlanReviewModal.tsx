import { FieldError } from 'platework/src/components/FieldError';
import { FormFooter } from 'platework/src/components/FormFooter';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { WorkoutPlanDraftReview } from '@/components/workout/WorkoutPlanDraftReview';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useTheme } from '@/hooks/useTheme';
import { handleError } from '@/utils/handleError';
import type { PreparedWorkoutPlan } from '@/utils/workoutAI';

import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';

type WorkoutPlanReviewModalProps<Source extends object> = {
  source: Source;
  prepare: (source: Source) => Promise<PreparedWorkoutPlan>;
  onClose: () => void;
  onSave: (plan: PreparedWorkoutPlan) => Promise<void>;
  intro?: string;
  saveLabel?: string;
  aiGenerated?: boolean;
};

export function WorkoutPlanReviewModal<Source extends object>({
  source,
  prepare,
  onClose,
  onSave,
  intro,
  saveLabel,
  aiGenerated,
}: WorkoutPlanReviewModalProps<Source>) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [isSaving, setIsSaving] = useState(false);
  const { value: prepared, isLoading } = useKeyedAsync<Source, PreparedWorkoutPlan | null>(
    source,
    prepare,
    null,
    { scope: 'WorkoutPlanReviewModal.prepare' }
  );
  const [plan, setPlan] = useKeyedState<PreparedWorkoutPlan | null>(() => prepared, [prepared]);
  const usablePlan = plan && plan.templates.length > 0 ? plan : null;
  const guard = useDiscardGuard({ visible: true, isDirty: plan !== prepared, onDiscard: onClose });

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
      onClose={guard.requestClose}
      title={t('coach.plan.review')}
      closable={!isSaving}
      footer={
        plan && prepared?.templates.length ? (
          <FormFooter
            label={saveLabel ?? t('workouts.aiGeneration.saveButton')}
            onPress={handleSave}
            loading={isSaving}
            disabled={!usablePlan}
          />
        ) : undefined
      }
    >
      {isLoading ? (
        <View className="items-center py-12">
          <ActivityIndicator color={theme.colors.accent.primary} />
        </View>
      ) : null}
      {plan && prepared?.templates.length ? (
        <WorkoutPlanDraftReview
          plan={plan}
          onChange={setPlan}
          intro={intro}
          aiGenerated={aiGenerated}
        />
      ) : null}
      {!isLoading && !prepared?.templates.length ? (
        <View className="p-4">
          <FieldError message={t('coach.plan.openFailed')} />
        </View>
      ) : null}
      <DiscardChangesModal {...guard.confirmationProps} />
    </FullScreenModal>
  );
}
