import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { ReplaceExerciseData } from '@/components/modals/ReplaceExerciseModal';
import type { ExerciseNotesSaveData } from '@/components/workout/ExerciseNotesSheet';
import { useSnackbar } from '@/context/SnackbarContext';
import type Exercise from '@/database/models/Exercise';
import {
  ExerciseRestrictionService,
  MAX_EXERCISE_RESTRICTIONS,
} from '@/database/services/ExerciseRestrictionService';
import { ExerciseUserSettingsService } from '@/database/services/ExerciseUserSettingsService';
import { GymService } from '@/database/services/GymService';
import { WorkoutLogExerciseService } from '@/database/services/WorkoutLogExerciseService';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { WorkoutSessionService } from '@/database/services/WorkoutSessionService';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import type { SubstitutionOutcome } from '@/utils/exerciseSubstitution';
import type { GymSnapshot } from '@/utils/gym';
import { handleError } from '@/utils/handleError';
import { normalizeNote } from '@/utils/noteText';
import { WARMUP_REST_SECONDS, type WarmupSetPrescription } from '@/utils/warmupSets';

export type SessionExerciseTarget = { set: EnrichedWorkoutLogSet; exercise: Exercise };

type SessionExerciseActionsInput = {
  target: SessionExerciseTarget | null;
  gym: GymSnapshot | null;
  exerciseNote: string | undefined;
  refresh: () => Promise<void> | void;
  setIsSaving: (saving: boolean) => void;
};

export function useSessionExerciseActions({
  target,
  gym,
  exerciseNote,
  refresh,
  setIsSaving,
}: SessionExerciseActionsInput) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const logExerciseId = target?.set.logExerciseId;

  const savingRef = useRef(false);

  const runSaving = async (label: string, work: () => Promise<unknown>): Promise<boolean> => {
    if (savingRef.current) {
      return false;
    }

    savingRef.current = true;
    try {
      setIsSaving(true);
      await work();
      await refresh();
      return true;
    } catch (err) {
      handleError(err, `workout-session.${label}`, {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
      return false;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const replaceExercise = async (
    exercise: ReplaceExerciseData,
    outcome: SubstitutionOutcome
  ): Promise<boolean> => {
    if (!target) {
      return false;
    }

    const replaced = target.exercise;
    const id = target.set.logExerciseId;

    return runSaving('handleReplaceExercise', async () => {
      const { weightKg } = await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise(
        exercise.id
      );
      await WorkoutLogExerciseService.replaceLogExercise(id, exercise.id, {
        reason: outcome.reason,
        plannedWeightKg: weightKg,
      });

      try {
        if (outcome.restriction) {
          const saved = await ExerciseRestrictionService.set(
            replaced.id,
            outcome.restriction.kind,
            { expiresAt: outcome.restriction.expiresAt }
          );
          if (!saved.ok) {
            showSnackbar(
              'error',
              t('workoutSettings.restrictions.limit', { count: MAX_EXERCISE_RESTRICTIONS })
            );
          }
        }

        if (outcome.removeEquipmentFromGym && gym && replaced.equipmentType) {
          await GymService.removeEquipment(gym.id, replaced.equipmentType);
        }
      } catch (err) {
        handleError(err, 'workout-session.rememberSwapChoice', {
          snackbarMessage: t('errors.somethingWentWrong'),
        });
        return;
      }
    });
  };

  const warmups = (logExerciseId: string, next: readonly WarmupSetPrescription[] | 'remove') =>
    runSaving('warmups', () =>
      next === 'remove'
        ? WorkoutLogExerciseService.removePlannedWarmupSets(logExerciseId)
        : WorkoutLogExerciseService.addWarmupSets(logExerciseId, next, {
            restTimeAfter: WARMUP_REST_SECONDS,
          })
    );

  const addSet = (logExerciseId: string) =>
    runSaving('addSet', () => WorkoutLogExerciseService.addSet(logExerciseId));

  const removeSet = (setId: string) =>
    runSaving('removeSet', () => WorkoutLogExerciseService.removeExtraSet(setId));

  const saveSetNote = async (setId: string, note: string) => {
    await WorkoutSessionService.saveSetNote(setId, note);
    await refresh();
  };

  const saveNotes = async ({
    sessionNote,
    exerciseNote: nextExerciseNote,
    alsoSaveToTemplate,
  }: ExerciseNotesSaveData) => {
    const exerciseId = target?.exercise.id;
    if (!target || !logExerciseId || !exerciseId) {
      return;
    }

    if (alsoSaveToTemplate || normalizeNote(sessionNote) !== normalizeNote(target.set.notes)) {
      await WorkoutLogExerciseService.saveLogExerciseNote(logExerciseId, sessionNote, {
        alsoSaveToTemplate,
      });
    }

    if (normalizeNote(nextExerciseNote) !== normalizeNote(exerciseNote)) {
      await ExerciseUserSettingsService.setNote(exerciseId, nextExerciseNote);
    }

    await refresh();
  };

  return { replaceExercise, warmups, addSet, removeSet, saveSetNote, saveNotes };
}
