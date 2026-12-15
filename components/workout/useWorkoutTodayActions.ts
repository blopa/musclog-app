import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { useSnackbar } from '@/context/SnackbarContext';
import { WorkoutLog } from '@/database';
import { ActiveWorkoutExistsError, WorkoutService } from '@/database/services/WorkoutService';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useWorkoutTemplateDetails } from '@/hooks/useWorkoutTemplateDetails';
import { clearActiveWorkoutLogId } from '@/utils/activeWorkoutStorage';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';

export type WorkoutPreviewTarget = {
  templateId: string;
  planId?: string;
};

export type UseWorkoutTodayActionsOptions = {
  initialPreviewTemplateId?: string;
};

export function useWorkoutTodayActions({
  initialPreviewTemplateId,
}: UseWorkoutTodayActionsOptions = {}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const { triggerConfetti, showConfetti } = useConfettiTrigger();

  const [previewTarget, setPreviewTarget] = useKeyedState<WorkoutPreviewTarget | null>(
    (previous) => {
      const id = initialPreviewTemplateId?.trim();
      return id ? { templateId: id } : (previous?.value ?? null);
    },
    [initialPreviewTemplateId]
  );
  const previewTemplateId = previewTarget?.templateId ?? null;
  const isPreviewModalVisible = previewTemplateId !== null;

  const {
    template: previewTemplate,
    templateSets: previewTemplateSets,
    templateExercises: previewTemplateExercises,
    exercises: previewExercises,
    isLoading: isLoadingPreview,
  } = useWorkoutTemplateDetails(previewTemplateId);

  const [interruptedWorkoutLog, setInterruptedWorkoutLog] = useState<WorkoutLog | null>(null);
  const [isDiscardInterruptedConfirmVisible, setIsDiscardInterruptedConfirmVisible] =
    useState(false);
  const [isDiscardingInterrupted, setIsDiscardingInterrupted] = useState(false);
  const [todayCardRefreshKey, setTodayCardRefreshKey] = useState(0);

  useFocusEffect(
    useCallback(() => {
      inBackground(
        WorkoutService.getActiveWorkout().then(setInterruptedWorkoutLog),
        'useWorkoutTodayActions.getActiveWorkout'
      );
    }, [])
  );

  const openPreview = useCallback(
    (templateId: string, planId?: string) => {
      setPreviewTarget({ planId, templateId });
    },
    [setPreviewTarget]
  );

  const closePreview = useCallback(() => {
    setPreviewTarget(null);
  }, [setPreviewTarget]);

  const openDiscardConfirm = useCallback(() => {
    setIsDiscardInterruptedConfirmVisible(true);
  }, []);

  const closeDiscardConfirm = useCallback(() => {
    setIsDiscardInterruptedConfirmVisible(false);
  }, []);

  const confirmDiscardInterrupted = useCallback(async () => {
    if (!interruptedWorkoutLog) {
      return;
    }

    setIsDiscardingInterrupted(true);
    try {
      await clearActiveWorkoutLogId();
      await WorkoutService.deleteWorkoutLog(interruptedWorkoutLog.id);
      setInterruptedWorkoutLog(null);
      setTodayCardRefreshKey((key) => key + 1);
    } catch (err) {
      console.error('Error discarding interrupted workout:', err);
      handleError(err, 'workouts.discardInterrupted');
      showSnackbar('error', t('errors.somethingWentWrong'));
    } finally {
      setIsDiscardingInterrupted(false);
      setIsDiscardInterruptedConfirmVisible(false);
    }
  }, [interruptedWorkoutLog, showSnackbar, t]);

  const handleActiveWorkoutExists = useCallback(() => {
    showSnackbar('error', t('workouts.interruptedSession.alreadyActive'));
    inBackground(
      WorkoutService.getActiveWorkout().then(setInterruptedWorkoutLog),
      'useWorkoutTodayActions.getActiveWorkout'
    );
  }, [showSnackbar, t]);

  const handleStartWorkout = useCallback(
    async (templateId: string, planId?: string) => {
      try {
        const workoutLog = await WorkoutService.startWorkoutFromTemplate(templateId, planId);
        router.navigate(`/app/workout/workout-session?workoutLogId=${workoutLog.id}`);
        triggerConfetti(ConfettiActivity.FIRST_WORKOUT_CREATED);
      } catch (err) {
        if (err instanceof ActiveWorkoutExistsError) {
          handleActiveWorkoutExists();
          return;
        }

        handleError(err, 'workouts.handleStartWorkout', {
          snackbarMessage: t('errors.somethingWentWrong'),
        });
      }
    },
    [handleActiveWorkoutExists, router, t, triggerConfetti]
  );

  const handleStartFreeTraining = useCallback(
    async (onBeforeNavigateOrError?: () => void) => {
      try {
        const workoutLog = await WorkoutService.startFreeWorkout(t('freeTraining.workoutName'));
        if (typeof onBeforeNavigateOrError === 'function') {
          onBeforeNavigateOrError();
        }

        router.navigate(`/app/workout/workout-session?workoutLogId=${workoutLog.id}`);
      } catch (err) {
        if (err instanceof ActiveWorkoutExistsError) {
          if (typeof onBeforeNavigateOrError === 'function') {
            onBeforeNavigateOrError();
          }

          handleActiveWorkoutExists();
          return;
        }

        console.error('Error starting free workout:', err);
        showSnackbar('error', err instanceof Error ? err.message : t('common.error'));
      }
    },
    [handleActiveWorkoutExists, router, showSnackbar, t]
  );

  const handleStartWorkoutFromPreview = useCallback(async () => {
    if (!previewTarget) {
      return;
    }

    const { planId, templateId } = previewTarget;
    setPreviewTarget(null);
    try {
      await handleStartWorkout(templateId, planId);
    } catch (err) {
      console.error('Error starting workout from preview:', err);
      showSnackbar('error', t('common.error'));
    }
  }, [handleStartWorkout, previewTarget, setPreviewTarget, showSnackbar, t]);

  const startEmpty = useCallback(() => {
    void handleStartFreeTraining();
  }, [handleStartFreeTraining]);

  const todayCardProps = useMemo(
    () => ({
      onDiscard: openDiscardConfirm,
      refreshKey: todayCardRefreshKey,
      onStartEmpty: startEmpty,
      onPreview: openPreview,
    }),
    [openDiscardConfirm, openPreview, startEmpty, todayCardRefreshKey]
  );

  return {
    previewTarget,
    isPreviewModalVisible,
    openPreview,
    closePreview,
    previewTemplate,
    previewTemplateSets,
    previewTemplateExercises,
    previewExercises,
    isLoadingPreview,
    interruptedWorkoutLog,
    isDiscardInterruptedConfirmVisible,
    isDiscardingInterrupted,
    openDiscardConfirm,
    closeDiscardConfirm,
    confirmDiscardInterrupted,
    todayCardRefreshKey,
    handleActiveWorkoutExists,
    handleStartWorkout,
    handleStartFreeTraining,
    handleStartWorkoutFromPreview,
    todayCardProps,
    showConfetti,
  };
}

export type WorkoutTodayActions = ReturnType<typeof useWorkoutTodayActions>;
