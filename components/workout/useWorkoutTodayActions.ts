import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { useSnackbar } from '@/context/SnackbarContext';
import { WorkoutLog } from '@/database';
import { ActiveWorkoutExistsError, WorkoutService } from '@/database/services/WorkoutService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useWorkoutTemplateDetails } from '@/hooks/useWorkoutTemplateDetails';
import { clearActiveWorkoutLogId } from '@/utils/activeWorkoutStorage';
import { QuickComebackUnavailableError } from '@/utils/comeback/quickComeback';
import type { WorkoutTimeBudget } from '@/utils/comeback/timeBudget';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';

export type WorkoutPreviewTarget = {
  templateId: string;
  planId?: string;
};

export type UseWorkoutTodayActionsOptions = {
  triggerConfetti: (activity: ConfettiActivity) => void;
  initialPreviewTemplateId?: string;
};

export function useWorkoutTodayActions({
  triggerConfetti,
  initialPreviewTemplateId,
}: UseWorkoutTodayActionsOptions) {
  const { t } = useTranslation();
  const router = useRouter();
  const { showSnackbar } = useSnackbar();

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
      handleError(err, 'workouts.discardInterrupted', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      setIsDiscardingInterrupted(false);
      setIsDiscardInterruptedConfirmVisible(false);
    }
  }, [interruptedWorkoutLog, t]);

  const handleActiveWorkoutExists = useCallback(() => {
    showSnackbar('error', t('workouts.interruptedSession.alreadyActive'));
    inBackground(
      WorkoutService.getActiveWorkout().then(setInterruptedWorkoutLog),
      'useWorkoutTodayActions.getActiveWorkout'
    );
  }, [showSnackbar, t]);

  const handleStartWorkout = useCallback(
    async (
      templateId: string,
      planId?: string,
      quickName?: string,
      timeBudget?: WorkoutTimeBudget
    ) => {
      try {
        const workoutLog = quickName
          ? await WorkoutService.startWorkoutFromTemplate(templateId, planId, {
              quickComebackName: quickName,
              ...(timeBudget ? { timeBudget } : {}),
            })
          : await WorkoutService.startWorkoutFromTemplate(templateId, planId);
        router.navigate(`/app/workout/workout-session?workoutLogId=${workoutLog.id}`);
        triggerConfetti(ConfettiActivity.FIRST_WORKOUT_CREATED);
      } catch (err) {
        if (err instanceof ActiveWorkoutExistsError) {
          handleActiveWorkoutExists();
          return;
        }

        if (err instanceof QuickComebackUnavailableError) {
          showSnackbar('error', t('comeback.quick.unavailable'));
          return;
        }

        handleError(err, 'workouts.handleStartWorkout', {
          snackbarMessage: t('errors.somethingWentWrong'),
        });
      }
    },
    [handleActiveWorkoutExists, router, showSnackbar, t, triggerConfetti]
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

        handleError(err, 'workouts.handleStartFreeTraining', {
          snackbarMessage: err instanceof Error ? err.message : t('common.error'),
        });
      }
    },
    [handleActiveWorkoutExists, router, t]
  );

  const handleStartWorkoutFromPreview = useCallback(async () => {
    if (!previewTarget) {
      return;
    }

    const { planId, templateId } = previewTarget;
    setPreviewTarget(null);
    await handleStartWorkout(templateId, planId);
  }, [handleStartWorkout, previewTarget, setPreviewTarget]);

  const handleStartQuickComebackFromPreview = useCallback(async () => {
    if (!previewTarget || !previewTemplate) {
      return;
    }

    const { planId, templateId } = previewTarget;
    const name = t('comeback.quick.sessionName', { name: previewTemplate.name });
    setPreviewTarget(null);
    await handleStartWorkout(templateId, planId, name);
  }, [handleStartWorkout, previewTarget, previewTemplate, setPreviewTarget, t]);

  const handleStartTimeBudgetFromPreview = useCallback(
    async (minutes: WorkoutTimeBudget) => {
      if (!previewTarget || !previewTemplate) {
        return;
      }

      const { planId, templateId } = previewTarget;
      const name = t('comeback.budget.sessionName', { name: previewTemplate.name, minutes });
      setPreviewTarget(null);
      await handleStartWorkout(templateId, planId, name, minutes);
    },
    [handleStartWorkout, previewTarget, previewTemplate, setPreviewTarget, t]
  );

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
    handleStartQuickComebackFromPreview,
    handleStartTimeBudgetFromPreview,
    todayCardProps,
  };
}

export type WorkoutTodayActions = ReturnType<typeof useWorkoutTodayActions>;
