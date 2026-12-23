import { useCallback, useEffect, useReducer, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { WorkoutImportService } from '@/database/services/WorkoutImportService';
import { useSettings } from '@/hooks/useSettings';
import type { ParsedWorkout } from '@/utils/coachAI';
import { pickTextFile } from '@/utils/pickTextFile';
import { getWeightUnit } from '@/utils/units';
import { proposeExerciseMatches } from '@/utils/workoutImport/exerciseMatch';
import {
  canSaveImport,
  type ExerciseChoice,
  importFlowReducer,
  importSourceLabel,
  INITIAL_IMPORT_FLOW,
  resolutionsFor,
} from '@/utils/workoutImport/importFlow';
import { sessionImportKeys } from '@/utils/workoutImport/importKey';
import { pastedWorkoutsToImport } from '@/utils/workoutImport/pasted';
import { parseWorkoutImport } from '@/utils/workoutImport/sessions';
import type { ImportWeightUnit, WorkoutImportResult } from '@/utils/workoutImport/types';

export const MAX_IMPORT_FILE_BYTES = 30 * 1024 * 1024;

export function useWorkoutFileImport() {
  const { t } = useTranslation();
  const { units } = useSettings();
  const [state, dispatch] = useReducer(importFlowReducer, INITIAL_IMPORT_FLOW);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const runRef = useRef(0);

  const reviewParsed = useCallback(async (parsed: WorkoutImportResult) => {
    const run = ++runRef.current;
    if (!parsed.ok) {
      dispatch({ type: 'failed', failure: parsed.failure });
      return;
    }

    try {
      const keys = parsed.sessions.flatMap(sessionImportKeys);
      const existingKeys = await WorkoutImportService.existingKeys(keys);
      if (run === runRef.current) {
        dispatch({ type: 'parsed', result: parsed, existingKeys });
      }
    } catch (error) {
      console.warn('Workout import could not read existing sessions:', error);
      dispatch({ type: 'failed', failure: 'readFailed' });
    }
  }, []);

  const analyse = useCallback(
    (text: string, assumedWeightUnit: ImportWeightUnit) =>
      reviewParsed(parseWorkoutImport(text, { assumedWeightUnit, now: new Date() })),
    [reviewParsed]
  );

  const importPasted = useCallback(
    async (workouts: ParsedWorkout[]) => {
      dispatch({ type: 'textPasted' });
      await reviewParsed(pastedWorkoutsToImport(workouts, new Date(), units));
    },
    [reviewParsed, units]
  );

  const pickFile = useCallback(async () => {
    let picked: Awaited<ReturnType<typeof pickTextFile>>;
    try {
      picked = await pickTextFile({ maxBytes: MAX_IMPORT_FILE_BYTES });
    } catch (error) {
      console.warn('Workout import could not read the file:', error);
      dispatch({ type: 'failed', failure: 'readFailed' });
      return;
    }

    if (picked.status === 'cancelled') {
      return;
    }

    if (picked.status === 'tooLarge') {
      dispatch({ type: 'failed', failure: 'tooLarge' });
      return;
    }

    const assumedWeightUnit = getWeightUnit(units);
    dispatch({ type: 'fileChosen', fileName: picked.name, text: picked.text, assumedWeightUnit });
    if (picked.text.trim() === '') {
      dispatch({ type: 'failed', failure: 'empty' });
      return;
    }

    await analyse(picked.text, assumedWeightUnit);
  }, [analyse, units]);

  const setAssumedUnit = useCallback(
    async (unit: ImportWeightUnit) => {
      dispatch({ type: 'assumedUnitChanged', unit });
      await analyse(stateRef.current.text, unit);
    },
    [analyse]
  );

  const confirmUnit = useCallback(() => dispatch({ type: 'unitConfirmed' }), []);

  const { step, matchesLoading, newSessions } = state;
  useEffect(() => {
    if (step !== 'review' || !matchesLoading) {
      return undefined;
    }

    let cancelled = false;
    const loadMatches = async () => {
      try {
        const inputs = await WorkoutImportService.loadMatchInputs();
        if (!cancelled) {
          dispatch({
            type: 'matchesLoaded',
            matches: proposeExerciseMatches(newSessions, inputs.candidates, inputs.aliases),
          });
        }
      } catch (error) {
        console.warn('Workout import could not load exercises:', error);
        if (!cancelled) {
          dispatch({ type: 'failed', failure: 'readFailed' });
        }
      }
    };

    void loadMatches();

    return () => {
      cancelled = true;
    };
  }, [step, matchesLoading, newSessions]);

  const choose = useCallback(
    (name: string, choice: ExerciseChoice) => dispatch({ type: 'choose', name, choice }),
    []
  );
  const clearChoice = useCallback((name: string) => dispatch({ type: 'clearChoice', name }), []);
  const setRememberAlias = useCallback(
    (name: string, value: boolean) => dispatch({ type: 'setRememberAlias', name, value }),
    []
  );

  const save = useCallback(async () => {
    const current = stateRef.current;
    if (!canSaveImport(current) || !current.source) {
      return;
    }

    dispatch({ type: 'saveStarted' });
    try {
      const summary = await WorkoutImportService.commit({
        source: current.source,
        sessions: current.newSessions,
        resolutions: resolutionsFor(current),
        fallbackWorkoutName:
          current.source === 'pasted'
            ? t('workoutImport.fallbackPastedWorkoutName')
            : t('workoutImport.fallbackWorkoutName', {
                source: importSourceLabel(current.source, t),
              }),
        onProgress: (done, total) => dispatch({ type: 'saveProgress', progress: { done, total } }),
      });
      dispatch({ type: 'saveSucceeded', summary });
    } catch (error) {
      console.warn('Workout import failed:', error);
      dispatch({ type: 'saveFailed' });
    }
  }, [t]);

  const cancel = useCallback(() => dispatch({ type: 'cancel' }), []);

  return {
    state,
    pickFile,
    importPasted,
    setAssumedUnit,
    confirmUnit,
    choose,
    clearChoice,
    setRememberAlias,
    save,
    cancel,
  };
}
