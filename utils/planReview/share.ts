import { randomUUID } from 'expo-crypto';

import type Exercise from '@/database/models/Exercise';
import { parseProgressionRule, serializeProgressionRule } from '@/utils/progressionRuleSchema';
import type { ShareRow, WorkoutShareEnvelope } from '@/utils/share/shareEnvelope';

import {
  newReviewExercise,
  patchReviewExercise,
  type ReviewAddTarget,
  type ReviewExercise,
  type ReviewPatch,
  type ReviewPosition,
  type ReviewWorkout,
} from './model';

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);
const num = (value: unknown, fallback = 0) => (typeof value === 'number' ? value : fallback);

function rowsOf(envelope: WorkoutShareEnvelope, table: string): ShareRow[] {
  return envelope.records[table] ?? [];
}

function orderedTemplates(envelope: WorkoutShareEnvelope): ShareRow[] {
  const templates = rowsOf(envelope, 'workout_templates');
  const position = new Map(
    rowsOf(envelope, 'workout_plan_templates').map((row) => [row.template_id, num(row.position)])
  );

  return [...templates].sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0));
}

function templateExercisesOf(envelope: WorkoutShareEnvelope, templateId: unknown): ShareRow[] {
  return rowsOf(envelope, 'workout_template_exercises')
    .filter((row) => row.template_id === templateId)
    .sort((a, b) => num(a.exercise_order) - num(b.exercise_order));
}

function setsOf(envelope: WorkoutShareEnvelope, templateExerciseId: unknown): ShareRow[] {
  return rowsOf(envelope, 'workout_template_sets')
    .filter((row) => row.template_exercise_id === templateExerciseId)
    .sort((a, b) => num(a.set_order) - num(b.set_order));
}

function toReviewExercise(
  envelope: WorkoutShareEnvelope,
  row: ShareRow,
  exercisesById: Map<unknown, ShareRow>
): ReviewExercise {
  const exercise = exercisesById.get(row.exercise_id);

  return {
    exerciseId: String(row.exercise_id),
    name: text(exercise?.name) ?? '',
    isBodyweight: String(exercise?.equipment_type ?? '')
      .toLowerCase()
      .includes('bodyweight'),
    groupId: text(row.group_id),
    notes: text(row.notes),
    progression: parseProgressionRule(text(row.progression_json)),
    sets: setsOf(envelope, row.id).map((set) => ({
      reps: num(set.target_reps),
      weight: num(set.target_weight),
      restTimeAfter: typeof set.rest_time_after === 'number' ? set.rest_time_after : undefined,
      setType: text(set.set_type),
    })),
  };
}

export function reviewWorkoutsFromShare(envelope: WorkoutShareEnvelope): ReviewWorkout[] {
  const exercisesById = new Map(rowsOf(envelope, 'exercises').map((row) => [row.id, row]));

  return orderedTemplates(envelope).map((template) => ({
    name: text(template.name) ?? '',
    exercises: templateExercisesOf(envelope, template.id).map((row) =>
      toReviewExercise(envelope, row, exercisesById)
    ),
  }));
}

export function addWorkoutShare(
  envelope: WorkoutShareEnvelope,
  target: ReviewAddTarget,
  exercise: Pick<Exercise, 'id' | 'name' | 'equipmentType'>
): WorkoutShareEnvelope {
  const templates = orderedTemplates(envelope);
  if ('name' in target && (envelope.kind !== 'workoutPlan' || !target.name.trim())) {
    return envelope;
  }

  const template =
    'workout' in target
      ? templates[target.workout]
      : { id: randomUUID(), name: target.name.trim() };
  if (!template || typeof template.id !== 'string') {
    return envelope;
  }

  const templateExercises = templateExercisesOf(envelope, template.id);
  const exerciseId = randomUUID();
  const templateIds = new Set(templateExercises.map((row) => row.id));
  const lastSetOrder = Math.max(
    -1,
    ...rowsOf(envelope, 'workout_template_sets')
      .filter((row) => templateIds.has(row.template_exercise_id))
      .map((row) => num(row.set_order))
  );
  const newExercise = newReviewExercise(exercise);
  const existingExercise = rowsOf(envelope, 'exercises').find((row) => row.id === exercise.id);
  const records: Record<string, ShareRow[]> = {
    ...envelope.records,
    exercises: [
      ...rowsOf(envelope, 'exercises').filter((row) => row.id !== exercise.id),
      {
        ...existingExercise,
        id: exercise.id,
        name: exercise.name,
        equipment_type: exercise.equipmentType,
      },
    ],
    workout_templates:
      'name' in target
        ? [...rowsOf(envelope, 'workout_templates'), template]
        : rowsOf(envelope, 'workout_templates'),
    workout_template_exercises: [
      ...rowsOf(envelope, 'workout_template_exercises'),
      {
        id: exerciseId,
        template_id: template.id,
        exercise_id: exercise.id,
        exercise_order:
          Math.max(-1, ...templateExercises.map((row) => num(row.exercise_order))) + 1,
      },
    ],
    workout_template_sets: [
      ...rowsOf(envelope, 'workout_template_sets'),
      ...newExercise.sets.map((set, index) =>
        withoutUndefined({
          id: randomUUID(),
          template_exercise_id: exerciseId,
          target_reps: set.reps,
          target_weight: set.weight,
          rest_time_after: set.restTimeAfter,
          set_type: set.setType,
          set_order: lastSetOrder + index + 1,
        })
      ),
    ],
  };
  if ('name' in target) {
    const memberships = rowsOf(envelope, 'workout_plan_templates');
    records.workout_plan_templates = [
      ...memberships,
      {
        id: randomUUID(),
        plan_id: envelope.rootId,
        template_id: template.id,
        position: Math.max(-1, ...memberships.map((row) => num(row.position))) + 1,
      },
    ];
  }

  const updated = { ...envelope, records };

  return {
    ...updated,
    summary: {
      ...envelope.summary,
      workouts: reviewWorkoutsFromShare(updated).map((workout) => ({
        name: workout.name,
        exerciseCount: workout.exercises.length,
      })),
    },
  };
}

function withoutUndefined(row: ShareRow): ShareRow {
  return Object.fromEntries(
    Object.entries(row).filter(([, value]) => value !== undefined && value !== '')
  ) as ShareRow;
}

/**
 * Applies a receiver-side edit to the received rows before they are imported; what the sender put on
 * the wire is unchanged. A `null` patch removes the exercise. `replacement` is the local exercise a
 * swap points at, imported as a reference to it rather than as a new row.
 */
export function editWorkoutShare(
  envelope: WorkoutShareEnvelope,
  position: ReviewPosition,
  patch: ReviewPatch | null,
  replacement?: ShareRow
): WorkoutShareEnvelope {
  const template = orderedTemplates(envelope)[position.workout];
  const target = template && templateExercisesOf(envelope, template.id)[position.exercise];
  if (!target) {
    return envelope;
  }

  const exercisesById = new Map(rowsOf(envelope, 'exercises').map((row) => [row.id, row]));
  const next = patch
    ? patchReviewExercise(toReviewExercise(envelope, target, exercisesById), patch)
    : null;

  const templateExercises = rowsOf(envelope, 'workout_template_exercises').flatMap((row) => {
    if (row.id !== target.id) {
      return [row];
    }

    return next
      ? [
          withoutUndefined({
            ...row,
            exercise_id: next.exerciseId,
            notes: next.notes,
            progression_json: next.progression
              ? serializeProgressionRule(next.progression)
              : undefined,
          }),
        ]
      : [];
  });

  const oldSets = setsOf(envelope, target.id);
  const newSets: ShareRow[] = (next?.sets ?? []).map((set, index) =>
    withoutUndefined({
      ...(oldSets[index] ?? {}),
      id: text(oldSets[index]?.id) ?? randomUUID(),
      template_exercise_id: target.id,
      target_reps: set.reps,
      target_weight: set.weight,
      rest_time_after: set.restTimeAfter,
      set_type: set.setType,
    })
  );
  const allSets: ShareRow[] = [
    ...rowsOf(envelope, 'workout_template_sets').filter(
      (row) => row.template_exercise_id !== target.id
    ),
    ...newSets.map((row, index) => ({
      ...row,
      set_order: num(oldSets[0]?.set_order) + index / 1000,
    })),
  ];

  const order = new Map(templateExercises.map((row) => [row.id, num(row.exercise_order)]));
  const templateOf = new Map(templateExercises.map((row) => [row.id, row.template_id]));
  const counters = new Map<unknown, number>();
  const renumbered = allSets
    .sort(
      (a, b) =>
        num(order.get(String(a.template_exercise_id))) -
          num(order.get(String(b.template_exercise_id))) || num(a.set_order) - num(b.set_order)
    )
    .map((row) => {
      const owner = templateOf.get(String(row.template_exercise_id));
      const count = (counters.get(owner) ?? 0) + 1;
      counters.set(owner, count);

      return { ...row, set_order: count };
    });

  const rootId = envelope.rootId;
  const emptied = new Set(
    rowsOf(envelope, 'workout_templates')
      .map((row) => row.id)
      .filter((id) => id !== rootId && !templateExercises.some((row) => row.template_id === id))
  );
  const used = new Set(templateExercises.map((row) => row.exercise_id));
  const exercises = [
    ...rowsOf(envelope, 'exercises').filter((row) => used.has(row.id)),
    ...(replacement && used.has(replacement.id) && !exercisesById.has(replacement.id)
      ? [replacement]
      : []),
  ];

  const records: Record<string, ShareRow[]> = {
    ...envelope.records,
    exercises,
    workout_template_exercises: templateExercises,
    workout_template_sets: renumbered,
    workout_templates: rowsOf(envelope, 'workout_templates').filter((row) => !emptied.has(row.id)),
  };
  for (const table of ['exercise_muscles', 'exercise_aliases']) {
    if (envelope.records[table]) {
      records[table] = rowsOf(envelope, table).filter((row) => used.has(row.exercise_id));
    }
  }

  for (const table of ['schedules', 'workout_plan_templates']) {
    if (envelope.records[table]) {
      records[table] = rowsOf(envelope, table).filter(
        (row) => !emptied.has(String(row.template_id))
      );
    }
  }

  return {
    ...envelope,
    records,
    summary: {
      ...envelope.summary,
      workouts: records.workout_templates.map((row) => ({
        name: text(row.name) ?? '',
        exerciseCount: templateExercises.filter((item) => item.template_id === row.id).length,
      })),
    },
  };
}
