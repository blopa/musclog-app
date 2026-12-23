import { randomUUID } from 'expo-crypto';

import { parseProgressionRule, serializeProgressionRule } from '@/utils/progressionRuleSchema';
import type { ShareRow, WorkoutShareEnvelope } from '@/utils/share/shareEnvelope';
import { isBodyweightExercise } from '@/utils/workout';

import type { ReviewEdit, ReviewExercise, ReviewWorkout } from './model';

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);
const num = (value: unknown, fallback = 0) => (typeof value === 'number' ? value : fallback);

function rowsOf(envelope: WorkoutShareEnvelope, table: string): ShareRow[] {
  return envelope.records[table] ?? [];
}

const rowsById = (rows: ShareRow[]) => new Map(rows.map((row) => [String(row.id), row]));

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
  exercisesById: Map<string, ShareRow>
): ReviewExercise {
  const exercise = exercisesById.get(String(row.exercise_id));

  return {
    id: String(row.id),
    exerciseId: String(row.exercise_id),
    name: text(exercise?.name) ?? '',
    isBodyweight: isBodyweightExercise(text(exercise?.equipment_type)),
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
  const exercisesById = rowsById(rowsOf(envelope, 'exercises'));

  return orderedTemplates(envelope).map((template) => ({
    id: String(template.id),
    name: text(template.name) ?? '',
    exercises: templateExercisesOf(envelope, template.id).map((row) =>
      toReviewExercise(envelope, row, exercisesById)
    ),
  }));
}

function withoutUndefined(row: ShareRow): ShareRow {
  return Object.fromEntries(
    Object.entries(row).filter(([, value]) => value !== undefined && value !== '')
  ) as ShareRow;
}

function setRows(envelope: WorkoutShareEnvelope, exercise: ReviewExercise): ShareRow[] {
  const received = setsOf(envelope, exercise.id);

  return exercise.sets.map((set, index) =>
    withoutUndefined({
      ...received[index],
      id: text(received[index]?.id) ?? randomUUID(),
      template_exercise_id: exercise.id,
      target_reps: set.reps,
      target_weight: set.weight,
      rest_time_after: set.restTimeAfter,
      set_type: set.setType,
    })
  );
}

export function editWorkoutShare(
  envelope: WorkoutShareEnvelope,
  edit: ReviewEdit
): { envelope: WorkoutShareEnvelope; pickedExerciseIds: string[] } {
  const before = reviewWorkoutsFromShare(envelope);
  const after = edit(before);
  const addsToSingleWorkout =
    envelope.kind === 'workout' && after.some((workout) => workout.id !== envelope.rootId);
  if (after === before || addsToSingleWorkout) {
    return { envelope, pickedExerciseIds: [] };
  }

  const untouched = new Set(before.flatMap((workout) => workout.exercises));
  const workouts = after.filter(
    (workout) => workout.exercises.length > 0 || workout.id === envelope.rootId
  );
  const receivedTemplates = rowsById(rowsOf(envelope, 'workout_templates'));
  const receivedRows = rowsById(rowsOf(envelope, 'workout_template_exercises'));
  const receivedExercises = rowsById(rowsOf(envelope, 'exercises'));
  const templateExercises: ShareRow[] = [];
  const sets: ShareRow[] = [];
  const picked = new Map<string, ShareRow>();

  for (const workout of workouts) {
    let setOrder = 0;
    workout.exercises.forEach((exercise, exerciseOrder) => {
      const received = receivedRows.get(exercise.id);
      const isUntouched = untouched.has(exercise);
      templateExercises.push(
        isUntouched
          ? { ...received, id: exercise.id, exercise_order: exerciseOrder }
          : withoutUndefined({
              ...received,
              id: exercise.id,
              template_id: workout.id,
              exercise_id: exercise.exerciseId,
              exercise_order: exerciseOrder,
              notes: exercise.notes,
              progression_json: exercise.progression
                ? serializeProgressionRule(exercise.progression)
                : undefined,
            })
      );

      const rows = isUntouched ? setsOf(envelope, exercise.id) : setRows(envelope, exercise);
      sets.push(...rows.map((row) => ({ ...row, set_order: ++setOrder })));

      if (exercise.localPick && !isUntouched) {
        picked.set(exercise.exerciseId, {
          ...receivedExercises.get(exercise.exerciseId),
          id: exercise.exerciseId,
          name: exercise.name,
          equipment_type: exercise.localPick.equipmentType,
        });
      }
    });
  }

  const used = new Set(templateExercises.map((row) => row.exercise_id));
  const templates = workouts.map(
    (workout) => receivedTemplates.get(workout.id) ?? { id: workout.id, name: workout.name }
  );
  const kept = new Set(templates.map((row) => row.id));
  const records: Record<string, ShareRow[]> = {
    ...envelope.records,
    exercises: [
      ...rowsOf(envelope, 'exercises').filter(
        (row) => used.has(row.id) && !picked.has(String(row.id))
      ),
      ...picked.values(),
    ],
    workout_templates: templates,
    workout_template_exercises: templateExercises,
    workout_template_sets: sets,
  };
  for (const table of ['exercise_muscles', 'exercise_aliases']) {
    if (envelope.records[table]) {
      records[table] = rowsOf(envelope, table).filter((row) => used.has(row.exercise_id));
    }
  }

  for (const table of ['schedules', 'workout_plan_templates']) {
    if (envelope.records[table]) {
      records[table] = rowsOf(envelope, table).filter((row) => kept.has(String(row.template_id)));
    }
  }

  const added = templates.filter((row) => !receivedTemplates.has(String(row.id)));
  if (added.length > 0) {
    const memberships = records.workout_plan_templates ?? [];
    const last = Math.max(-1, ...memberships.map((row) => num(row.position)));
    records.workout_plan_templates = [
      ...memberships,
      ...added.map((template, index) => ({
        id: randomUUID(),
        plan_id: envelope.rootId,
        template_id: template.id,
        position: last + index + 1,
      })),
    ];
  }

  return {
    envelope: {
      ...envelope,
      records,
      summary: {
        ...envelope.summary,
        workouts: workouts.map((workout) => ({
          name: workout.name,
          exerciseCount: workout.exercises.length,
        })),
      },
    },
    pickedExerciseIds: [...picked.keys()],
  };
}
