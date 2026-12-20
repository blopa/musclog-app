import { appExerciseId } from '@/utils/exerciseImage';
import {
  MUSCLOG_SHARE_ENVELOPE_VERSION,
  type ShareRow,
  validateShareEnvelope,
  type WorkoutShareEnvelope,
} from '@/utils/share/shareEnvelope';
import { WORKOUT_PLAN_SHARE_SPEC, WORKOUT_SHARE_SPEC } from '@/utils/share/shareKinds';

import { getWorkoutBuilderExercise, getWorkoutBuilderMuscle } from './catalogue';
import {
  validateWorkoutBuilderDraft,
  type WorkoutBuilderDraft,
  workoutBuilderDraftSchema,
  WorkoutBuilderError,
  type WorkoutBuilderExercise,
} from './contract';

function customExerciseFields(exercise: WorkoutBuilderExercise) {
  return {
    name: exercise.name.trim(),
    description: '',
    source: 'user',
    muscle_group: exercise.muscle ?? 'other',
    equipment_type: exercise.equipment ?? 'other',
    mechanic_type: 'other',
    load_multiplier: 1,
  };
}

/** Translate a browser draft into the same validated graph written by the app's QR sender. */
export function buildWorkoutBuilderEnvelope(
  draft: WorkoutBuilderDraft,
  now = Date.now()
): WorkoutShareEnvelope {
  const issue = validateWorkoutBuilderDraft(draft);
  if (issue) {
    throw new WorkoutBuilderError(issue);
  }

  const clean = workoutBuilderDraftSchema.parse(draft);
  const isPlan = clean.mode !== 'workout';
  const spec = isPlan ? WORKOUT_PLAN_SHARE_SPEC : WORKOUT_SHARE_SPEC;
  const rootId = isPlan ? 'browser-plan' : 'browser-workout-0';
  const name = clean.name.trim() || clean.workouts[0].name.trim();
  const records = Object.fromEntries(spec.tables.map((table): [string, ShareRow[]] => [table, []]));
  const muscleIds = new Map<string, string>();
  const customIds = new Map<string, string>();
  const writtenExerciseIds = new Set<string>();

  if (isPlan) {
    records.workout_plans.push({
      id: rootId,
      name,
      cycle_type: clean.mode === 'rotation' ? 'rotating' : 'weekly',
      is_archived: false,
    });
  }

  function buildExercise(exercise: WorkoutBuilderExercise): string {
    if (exercise.slug) {
      const match = getWorkoutBuilderExercise(exercise.slug);
      if (!match) {
        throw new WorkoutBuilderError({ code: 'unknownExercise', name: exercise.name });
      }

      const id = appExerciseId(match.slug);
      if (writtenExerciseIds.has(id)) {
        return id;
      }

      writtenExerciseIds.add(id);
      records.exercises.push({
        id,
        name: match.name,
        description: match.description,
        source: 'app',
        muscle_group: match.muscleGroup,
        equipment_type: match.equipment,
        mechanic_type: match.mechanic,
        load_multiplier: match.loadMultiplier,
        order_index: match.index - 1,
      });

      const secondary = new Set(match.secondaryMuscles);
      for (const muscleName of new Set(match.targetMuscles)) {
        let muscleId = muscleIds.get(muscleName);
        if (!muscleId) {
          muscleId = `browser-muscle-${muscleIds.size}`;
          muscleIds.set(muscleName, muscleId);
          const muscle = getWorkoutBuilderMuscle(muscleName);
          records.muscles.push({
            id: muscleId,
            name: muscleName,
            muscle_group: muscle.group,
            display_name: muscle.displayName,
          });
        }

        records.exercise_muscles.push({
          id: `browser-muscle-link-${records.exercise_muscles.length}`,
          exercise_id: id,
          muscle_id: muscleId,
          role: secondary.has(muscleName) ? 'secondary' : 'primary',
        });
      }

      return id;
    }

    const fields = customExerciseFields(exercise);
    const key = JSON.stringify([fields.name, fields.muscle_group, fields.equipment_type]);
    const existing = customIds.get(key);
    if (existing) {
      return existing;
    }

    const id = `browser-custom-${customIds.size}`;
    customIds.set(key, id);
    records.exercises.push({ ...fields, id });
    return id;
  }

  const workouts = clean.workouts.map((workout, position) => {
    const id = `browser-workout-${position}`;
    const workoutName = isPlan ? workout.name.trim() : name;
    records.workout_templates.push({ id, name: workoutName, type: 'strength', is_archived: false });
    if (isPlan) {
      records.workout_plan_templates.push({
        id: `browser-membership-${position}`,
        plan_id: rootId,
        template_id: id,
        position,
        ...(clean.mode === 'weekly'
          ? { week_days_json: JSON.stringify([...workout.days].sort((a, b) => a - b)) }
          : {}),
      });
    }

    workout.exercises.forEach((exercise, order) => {
      const exerciseId = buildExercise(exercise);
      const blockId = `browser-exercise-block-${position}-${order}`;
      records.workout_template_exercises.push({
        id: blockId,
        template_id: id,
        exercise_id: exerciseId,
        notes: exercise.notes,
        exercise_order: order,
        // A group label only applies within the workout that owns it.
        ...(exercise.group?.trim() ? { group_id: `${id}:${exercise.group.trim()}` } : {}),
      });

      exercise.sets.forEach((set, setOrder) => {
        records.workout_template_sets.push({
          id: `browser-set-${position}-${order}-${setOrder}`,
          template_exercise_id: blockId,
          target_reps: set.reps,
          target_weight: set.weightKg ?? 0,
          ...(set.restSeconds === undefined ? {} : { rest_time_after: set.restSeconds }),
          set_order: setOrder,
          set_type: 'normal',
        });
      });
    });

    return { name: workoutName, exerciseCount: workout.exercises.length };
  });

  const envelope: WorkoutShareEnvelope = {
    _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
    kind: isPlan ? 'workoutPlan' : 'workout',
    kindVersion: spec.kindVersion,
    rootTable: spec.rootTable,
    rootId,
    createdAtMs: now,
    records,
    summary: { name, workouts },
  };
  validateShareEnvelope(envelope);
  return envelope;
}
