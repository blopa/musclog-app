import type { Units } from '@/constants/settings';
import { ExerciseUserSettingsService } from '@/database/services/ExerciseUserSettingsService';
import { GymService } from '@/database/services/GymService';
import { type CompletedSetHistory, fetchCompletedSetHistory } from '@/database/workoutSetHistory';
import { historyReach } from '@/services/coachContext/sharedHistory';
import { attempt } from '@/services/coachSnapshot';
import { formatLiftHistory, type LiftSession } from '@/utils/coachContext/formatLiftHistory';
import type { ContextBlock, Retriever } from '@/utils/coachContext/types';
import { MAX_E1RM_REPS } from '@/utils/relativeStrength';
import { coachRules } from '@/utils/rules/coach';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';
import { calculateAverage1RM } from '@/utils/workoutCalculator';
import { isWorkingSet } from '@/utils/workoutSetCompletion';

type SessionDraft = { startedAt: number; sets: CompletedSetHistory['sets'] };

function sessionsOf(history: CompletedSetHistory): SessionDraft[] {
  const sessions: SessionDraft[] = [];

  for (const log of history.logs) {
    const logExerciseIds = new Set(
      history.logExercises
        .filter((logExercise) => logExercise.workoutLogId === log.id)
        .map((logExercise) => logExercise.id)
    );
    const sets = history.sets
      .filter((set) => logExerciseIds.has(set.logExerciseId) && isWorkingSet(set))
      .sort((a, b) => a.setOrder - b.setOrder);

    if (sets.length > 0) {
      sessions.push({ startedAt: log.startedAt, sets });
    }
  }

  return sessions.sort((a, b) => b.startedAt - a.startedAt);
}

export const retrieveLiftHistory: Retriever = async (request): Promise<ContextBlock | null> => {
  const exercise = request.exercise;
  if (!exercise) {
    return null;
  }

  const reach = await historyReach(request, 'workout');
  if (reach.kind === 'none') {
    return null;
  }

  const history = await attempt(
    'liftHistory.sets',
    () => fetchCompletedSetHistory({ exerciseIds: new Set([exercise.exerciseId]) }),
    null
  );
  if (!history) {
    return null;
  }

  const units: Units = await attempt(
    'liftHistory.units',
    async () => {
      const gym = await GymService.getActiveGym();
      const unitsFor = await ExerciseUserSettingsService.getWeightUnitsResolver(gym);
      return unitsFor(exercise.exerciseId);
    },
    request.units
  );

  const allSessions = sessionsOf(history).filter(
    (session) => reach.kind === 'all' || session.startedAt >= reach.earliest.getTime()
  );
  const shown = allSessions.slice(0, coachRules.retrieval.liftSessionsLong);
  const loaded = shown.some((session) => session.sets.some((set) => set.weight > 0));

  const sessions: LiftSession[] = shown.map((session) => ({
    day: new Date(session.startedAt),
    sets: session.sets.map((set) => ({
      weight: kgToDisplay(set.weight, units),
      reps: set.reps,
      rir: set.rirRecorded ? set.repsInReserve : null,
    })),
  }));

  let bestKg: number | null = null;
  for (const session of shown) {
    for (const set of session.sets) {
      if (set.weight <= 0 || set.reps < 1 || set.reps > MAX_E1RM_REPS) {
        continue;
      }

      const estimate = calculateAverage1RM(
        set.weight,
        set.reps,
        set.rirRecorded ? set.repsInReserve : 0
      );
      bestKg = bestKg === null ? estimate : Math.max(bestKg, estimate);
    }
  }

  const block = formatLiftHistory({
    exerciseName: exercise.name,
    unit: getWeightUnit(units),
    loaded,
    sessions,
    totalSessions: allSessions.length,
    bestE1rm: bestKg === null ? null : kgToDisplay(bestKg, units),
    shortCount: coachRules.retrieval.liftSessionsShort,
  });

  return block ? { label: 'lift_history', ...block } : null;
};
