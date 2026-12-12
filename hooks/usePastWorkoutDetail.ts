import { Q } from '@nozbe/watermelondb';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { combineLatest, from, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';

import { database } from '@/database';
import Exercise from '@/database/models/Exercise';
import WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { type EnrichedWorkoutLogSet, WorkoutService } from '@/database/services/WorkoutService';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { transformWorkoutToDetailData, type WorkoutDetailData } from '@/utils/workoutDetail';

import { useDateFnsLocale } from './useDateFnsLocale';
import { useExerciseUserSettings } from './useExerciseUserSettings';
import { useSettings } from './useSettings';
import { useTheme } from './useTheme';

const WORKOUT_LOG_SET_COLUMNS = [
  'reps',
  'weight',
  'partials',
  'notes',
  'rest_time_after',
  'reps_in_reserve',
  'difficulty_level',
  'completion_status',
  'set_type',
  'set_order',
  'deleted_at',
  'rep_data_json',
] as const;

export interface UsePastWorkoutDetailParams {
  visible: boolean;
  workoutId?: string;
}

export function usePastWorkoutDetail({ visible, workoutId }: UsePastWorkoutDetailParams) {
  const { t, i18n } = useTranslation();
  const appNumberLocale = i18n.resolvedLanguage ?? i18n.language;
  const { units } = useSettings();
  const { unitsFor } = useExerciseUserSettings();
  const theme = useTheme();
  const dateFnsLocale = useDateFnsLocale();
  const [isMenuVisible, setIsMenuVisible] = useSubModalVisibility(visible);
  const [workout, setWorkout] = useState<WorkoutDetailData | null>(null);
  const [rawSets, setRawSets] = useState<EnrichedWorkoutLogSet[] | null>(null);
  const [logExercises, setLogExercises] = useState<WorkoutLogExercise[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [externalId, setExternalId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!visible || !workoutId) {
      return;
    }

    const id = workoutId;
    // eslint-disable-next-line react-hooks/set-state-in-effect, react-you-might-not-need-an-effect/no-adjust-state-on-prop-change, react-you-might-not-need-an-effect/no-external-store-subscription -- the loading flag must restart when its inputs change; the live WatermelonDB pipeline clears it
    setIsLoading(true);

    const logQuery = database
      .get<WorkoutLog>('workout_logs')
      .query(Q.where('id', id), Q.where('deleted_at', Q.eq(null)));

    const logExercisesQuery = database
      .get<WorkoutLogExercise>('workout_log_exercises')
      .query(
        Q.where('workout_log_id', id),
        Q.where('deleted_at', Q.eq(null)),
        Q.sortBy('exercise_order', Q.asc)
      );

    const logObs = logQuery.observe().pipe(map((rows) => (rows.length > 0 ? rows[0] : null)));
    const logExercisesObs = logExercisesQuery.observe();
    const setsObs = logExercisesObs.pipe(
      switchMap((les) => {
        const ids = les.map((le) => le.id);
        if (ids.length === 0) {
          return of([]);
        }

        return database
          .get<WorkoutLogSet>('workout_log_sets')
          .query(
            Q.where('log_exercise_id', Q.oneOf(ids)),
            Q.where('deleted_at', Q.eq(null)),
            Q.sortBy('set_order', Q.asc)
          )
          .observeWithColumns([...WORKOUT_LOG_SET_COLUMNS]);
      })
    );

    const exercisesObs = logExercisesObs.pipe(
      switchMap((les) => {
        const ids = [...new Set(les.map((le) => le.exerciseId).filter(Boolean))];
        if (ids.length === 0) {
          return of([]);
        }

        return database
          .get<Exercise>('exercises')
          .query(Q.where('id', Q.oneOf(ids)), Q.where('deleted_at', Q.eq(null)))
          .observe();
      })
    );

    const subscription = combineLatest([logObs, logExercisesObs, setsObs, exercisesObs])
      .pipe(
        switchMap(([log, logExs, rawSetsArr, exercisesArr]) => {
          if (!log || log.deletedAt) {
            return of({
              transformed: null,
              rawSets: null,
              logExercises: [],
              exercises: [],
              externalId: null,
            });
          }

          const leMap = logExs.map((le) => ({
            id: le.id,
            exerciseId: le.exerciseId,
            supersetSlotId: le.supersetSlotId,
            groupId: le.groupId,
            notes: le.notes,
          }));

          const enrichedSets = WorkoutService.buildEnrichedSetsFromRecords(leMap, rawSetsArr);

          return from(
            transformWorkoutToDetailData(
              log,
              enrichedSets,
              exercisesArr,
              t,
              units,
              dateFnsLocale,
              theme,
              appNumberLocale,
              logExs.map((le) => le.exerciseId),
              unitsFor
            )
          ).pipe(
            map((transformed) => ({
              transformed,
              rawSets: enrichedSets,
              logExercises: logExs,
              exercises: exercisesArr,
              externalId: log.externalId ?? null,
            })),
            catchError((err) => {
              console.error('Error transforming workout detail:', err);
              return of({
                transformed: null,
                rawSets: null,
                logExercises: [],
                exercises: [],
                externalId: null,
              });
            })
          );
        })
      )
      .subscribe({
        next: ({
          transformed,
          rawSets: sets,
          logExercises: logExs,
          exercises: exercisesArr,
          externalId: eid,
        }) => {
          setWorkout(transformed);
          setRawSets(sets);
          setLogExercises(logExs);
          setExercises(exercisesArr);
          setExternalId(eid);
          setIsLoading(false);
        },
        error: (err) => {
          console.error('Past workout detail pipeline error:', err);
          setWorkout(null);
          setRawSets(null);
          setExternalId(null);
          setIsLoading(false);
        },
      });

    return () => subscription.unsubscribe();
  }, [visible, workoutId, t, units, unitsFor, dateFnsLocale, appNumberLocale, theme]);

  const reload = () => {
    if (!workoutId) {
      return;
    }

    setWorkout(null);
    setRawSets(null);
    setIsLoading(true);
    WorkoutService.getWorkoutWithDetails(workoutId)
      .then(({ workoutLog: log, sets: s, exercises: ex, logExercises: logExs }) => {
        setRawSets(s);
        setLogExercises(logExs);
        setExercises(ex);
        setExternalId(log.externalId ?? null);
        return transformWorkoutToDetailData(
          log,
          s,
          ex,
          t,
          units,
          dateFnsLocale,
          theme,
          appNumberLocale,
          logExs.map((le) => le.exerciseId),
          unitsFor
        );
      })
      .then(setWorkout)
      .catch((err) => {
        console.error('Error reloading workout details:', err);
        setWorkout(null);
      })
      .finally(() => setIsLoading(false));
  };

  const active = !!visible && !!workoutId;
  return {
    workout: active ? workout : null,
    isLoading: active ? isLoading : false,
    isMenuVisible,
    setIsMenuVisible,
    rawSets: active ? rawSets : null,
    logExercises,
    exercises,
    externalId,
    reload,
  };
}
