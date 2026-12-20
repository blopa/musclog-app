import { appExerciseId } from '@/utils/exerciseImage';
import {
  OPTICAL_EXPORT_VERSION_SHARE,
  OPTICAL_PAYLOAD_KIND_SHARE,
} from '@/utils/optical/container';
import {
  MUSCLOG_SHARE_ENVELOPE_VERSION,
  type ShareRow,
  type WorkoutShareEnvelope,
  validateShareEnvelope,
} from '@/utils/share/shareEnvelope';
import { WORKOUT_PLAN_SHARE_SPEC, WORKOUT_SHARE_SPEC } from '@/utils/share/shareKinds';
import { LB_TO_KG } from '@/utils/workoutImport/parseNumber';

import { getWorkoutBuilderExercise, getWorkoutBuilderMuscle } from './catalogue';
import {
  readWorkoutBuilderDraft,
  validateWorkoutBuilderDraft,
  type WorkoutBuilderDraft,
  type WorkoutBuilderExercise,
} from './contract';

const CUSTOM_EQUIPMENT = new Set([
  'dumbbell',
  'barbell',
  'bodyweight',
  'plate_machine',
  'cable',
  'kettlebell',
  'smith_machine',
  'medicine_ball',
  'pneumatic_machine',
  'cardio',
  'resistance_band',
  'other',
]);

const CUSTOM_MUSCLE_GROUPS = new Set([
  'abdomen',
  'arms',
  'back',
  'chest',
  'core',
  'full_body',
  'glutes',
  'legs',
  'shoulders',
  'abs',
  'biceps',
  'calves',
  'cardio',
  'forearms',
  'hamstrings',
  'other',
  'quads',
  'triceps',
]);

function customExerciseFields(exercise: WorkoutBuilderExercise) {
  const name = exercise.name.trim();
  const equipment = exercise.equipment?.trim() ?? '';
  const muscle = exercise.muscle?.trim() ?? '';
  if (
    (equipment && !CUSTOM_EQUIPMENT.has(equipment)) ||
    (muscle && !CUSTOM_MUSCLE_GROUPS.has(muscle))
  ) {
    throw new Error('Choose a supported muscle group and equipment type for the custom exercise.');
  }

  return {
    name,
    description: '',
    source: 'user',
    muscle_group: muscle || 'other',
    equipment_type: equipment || 'other',
    mechanic_type: 'other',
    load_multiplier: 1,
  };
}

/** Translate a browser draft into the same validated graph written by the app's QR sender. */
export function buildWorkoutBuilderEnvelope(
  draft: WorkoutBuilderDraft,
  now = Date.now()
): WorkoutShareEnvelope {
  const clean = readWorkoutBuilderDraft(draft);
  if (!clean) {
    throw new Error('This workout draft has unsupported or out-of-range values.');
  }

  const invalid = validateWorkoutBuilderDraft(clean);
  if (invalid) {
    throw new Error(invalid);
  }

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
        throw new Error(
          `The exercise “${exercise.name}” is no longer in the catalogue. Choose it again or add a custom exercise.`
        );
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
          target_weight: (set.weight ?? 0) * (clean.units === 'lb' ? LB_TO_KG : 1),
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

export function buildWorkoutBuilderOpticalPayload(draft: WorkoutBuilderDraft) {
  return {
    exportVersion: OPTICAL_EXPORT_VERSION_SHARE,
    json: JSON.stringify(buildWorkoutBuilderEnvelope(draft)),
    payloadKind: OPTICAL_PAYLOAD_KIND_SHARE,
    photo: 'none' as const,
  };
}
