import type { Units } from '@/constants/settings';
import { ExerciseUserSettingsService } from '@/database/services/ExerciseUserSettingsService';
import { GymService } from '@/database/services/GymService';
import { type CompletedSetHistory, fetchCompletedSetHistory } from '@/database/workoutSetHistory';
import { historyReach } from '@/services/coachContext/sharedHistory';
import { attempt } from '@/utils/attempt';
import { formatLiftHistory, type LiftSession } from '@/utils/coachContext/formatLiftHistory';
import type { Retriever } from '@/utils/coachContext/types';
import { coachRules } from '@/utils/rules/coach';
import { bestEstimated1RmKg } from '@/utils/strengthLevel';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';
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

export const retrieveLiftHistory: Retriever = async (request) => {
  const exercise = request.exercise;
  if (!exercise) {
    return null;
  }

  const reach = await historyReach(request, 'workout');
  if (reach.kind === 'none') {
    return null;
  }

  const history = await fetchCompletedSetHistory({ exerciseIds: new Set([exercise.exerciseId]) });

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

  const bestKg = bestEstimated1RmKg(
    shown.flatMap((session) =>
      session.sets.map((set) => ({
        weightKg: set.weight,
        reps: set.reps,
        repsInReserve: set.repsInReserve,
        rirRecorded: set.rirRecorded === true,
        isWorkingSet: true,
      }))
    )
  );

  const text = formatLiftHistory({
    exerciseName: exercise.name,
    unit: getWeightUnit(units),
    loaded,
    sessions,
    totalSessions: allSessions.length,
    bestE1rm: bestKg === null ? null : kgToDisplay(bestKg, units),
    shortCount: coachRules.retrieval.liftSessionsShort,
  });

  return text
    ? {
        ...text,
        sources: {
          short: {
            kind: 'liftSessions',
            exercise: exercise.name,
            count: Math.min(coachRules.retrieval.liftSessionsShort, sessions.length),
          },
          long: { kind: 'liftSessions', exercise: exercise.name, count: sessions.length },
        },
      }
    : null;
};
