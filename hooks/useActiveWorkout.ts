import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useCallback, useEffect, useMemo, useState } from 'react';

import Exercise from '@/database/models/Exercise';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { handleError } from '@/utils/handleError';
import { isPlannedWorkoutSet } from '@/utils/workoutSetCompletion';
import {
  getEffectiveOrder,
  getFirstUnloggedInEffectiveOrder,
  getNextSetInEffectiveOrder,
} from '@/utils/workoutSupersetOrder';

import { useWorkoutSessionState } from './useWorkoutSessionState';

export type CurrentSetData = {
  set: EnrichedWorkoutLogSet;
  exercise: Exercise;
  setNumber: number;
  totalSetsInExercise: number;
  exerciseNumber: number;
  notes?: string;
  previousSet?: {
    weight: number;
    reps: number;
    exerciseId: string;
  };
  nextSet?: {
    set: EnrichedWorkoutLogSet;
    exercise: Exercise;
  };
};

export type WorkoutProgress = {
  totalSets: number;
  completedSets: number;
  currentSetOrder: number | null;
  isComplete: boolean;
};

export function useActiveWorkout(workoutLogId?: string) {
  const [resolvedLogId, setResolvedLogId] = useKeyedState<string | null | undefined>(
    (previous) =>
      previous === undefined ? workoutLogId || undefined : workoutLogId || previous.value,
    [workoutLogId]
  );
  const [targetLogExerciseId, setTargetLogExerciseId] = useState<string | null>(null);
  const [noActiveError, setNoActiveError] = useKeyedState<string | null>(
    () => null,
    [workoutLogId]
  );

  const effectiveLogId = workoutLogId ?? resolvedLogId ?? undefined;
  const sessionState = useWorkoutSessionState(effectiveLogId);

  const {
    workoutLog,
    sets,
    exercises,
    logExercises,
    previousSet: sessionPreviousSet,
    progress: sessionProgress,
    isLoading: sessionLoading,
    error: sessionError,
    refresh,
    retry: retrySession,
  } = sessionState;
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (workoutLogId) {
      return;
    }

    WorkoutService.getActiveWorkout()
      .then((active) => {
        setResolvedLogId(active?.id ?? null);
        if (!active) {
          setNoActiveError('No active workout found');
        }
      })
      .catch((err) => {
        console.error('Error getting active workout:', err);
        handleError(err, 'useActiveWorkout.getActiveWorkout');
        setResolvedLogId(null);
        setNoActiveError(err instanceof Error ? err.message : 'Failed to get active workout');
      });
  }, [attempt, setNoActiveError, setResolvedLogId, workoutLogId]);

  const retry = useCallback(() => {
    setNoActiveError(null);
    setAttempt((previous) => previous + 1);
    retrySession();
  }, [retrySession, setNoActiveError]);

  const isLoading =
    workoutLogId !== undefined || resolvedLogId !== undefined ? sessionLoading : true;
  const error = sessionError ?? noActiveError;

  const currentSetData = useMemo((): CurrentSetData | null => {
    if (!sets.length || !exercises.length) {
      return null;
    }

    const effectiveOrder = getEffectiveOrder(sets);
    let currentSet: EnrichedWorkoutLogSet | null = null;

    if (targetLogExerciseId) {
      currentSet =
        effectiveOrder.find(
          (s) => s.logExerciseId === targetLogExerciseId && isPlannedWorkoutSet(s)
        ) ?? null;
    }

    if (!currentSet) {
      currentSet = getFirstUnloggedInEffectiveOrder(sets);
    }

    if (!currentSet) {
      return null;
    }

    const exerciseMap = new Map<string, Exercise>();
    exercises.forEach((ex) => exerciseMap.set(ex.id, ex));
    const currentExercise = exerciseMap.get(currentSet.exerciseId ?? '');
    if (!currentExercise) {
      return null;
    }

    const exerciseGroups = new Map<string, EnrichedWorkoutLogSet[]>();
    sets.forEach((s) => {
      const eid = s.logExerciseId;
      if (!exerciseGroups.has(eid)) {
        exerciseGroups.set(eid, []);
      }

      exerciseGroups.get(eid)!.push(s);
    });
    exerciseGroups.forEach((exerciseSets) => {
      exerciseSets.sort((a, b) => (a.setOrder ?? 0) - (b.setOrder ?? 0));
    });

    const currentExerciseSets = exerciseGroups.get(currentSet.logExerciseId) ?? [];
    const setNumber = currentExerciseSets.findIndex((s) => s.id === currentSet!.id) + 1 || 1;
    const totalSetsInExercise = currentExerciseSets.length;

    const exerciseOrder = [...new Set(effectiveOrder.map((s) => s.logExerciseId).filter(Boolean))];
    const exerciseNumber =
      exerciseOrder.indexOf(currentSet.logExerciseId) >= 0
        ? exerciseOrder.indexOf(currentSet.logExerciseId) + 1
        : 1;

    let nextSetData: CurrentSetData['nextSet'] | undefined;
    const next = getNextSetInEffectiveOrder(sets, currentSet.setOrder ?? 0);
    if (next) {
      const nextExercise = exerciseMap.get(next.exerciseId ?? '');
      if (nextExercise) {
        nextSetData = { set: next, exercise: nextExercise };
      }
    }

    return {
      set: currentSet,
      exercise: currentExercise,
      setNumber,
      totalSetsInExercise,
      exerciseNumber,
      notes: currentSet.notes,
      previousSet: sessionPreviousSet ?? undefined,
      nextSet: nextSetData,
    };
  }, [sets, exercises, targetLogExerciseId, sessionPreviousSet]);

  const progress: WorkoutProgress = useMemo(
    () => ({
      totalSets: sessionProgress.totalSets,
      completedSets: sessionProgress.completedSets,
      currentSetOrder: sessionProgress.currentSetOrder,
      isComplete: sessionProgress.isComplete,
    }),
    [sessionProgress]
  );

  const getCurrentSet = useCallback((): CurrentSetData | null => currentSetData, [currentSetData]);
  const getNextSet = useCallback(
    (): CurrentSetData['nextSet'] | null => currentSetData?.nextSet ?? null,
    [currentSetData]
  );
  const isWorkoutComplete = useCallback(() => progress.isComplete, [progress.isComplete]);
  const setCurrentLogExercise = useCallback((logExerciseId: string | null) => {
    setTargetLogExerciseId(logExerciseId);
  }, []);
  const getLogExerciseSets = useCallback(
    (logExerciseId: string): EnrichedWorkoutLogSet[] =>
      sets.filter((s) => s.logExerciseId === logExerciseId),
    [sets]
  );

  return {
    workoutLog: workoutLog ?? null,
    sets,
    exercises,
    logExercises,
    currentSetData,
    progress,
    isLoading,
    error,
    retry,
    getCurrentSet,
    getNextSet,
    isWorkoutComplete,
    getLogExerciseSets,
    setCurrentLogExercise,
    refresh,
  };
}
