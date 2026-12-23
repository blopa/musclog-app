import { randomUUID } from 'expo-crypto';

import { parseProgressionRule, serializeProgressionRule } from '@/utils/progressionRuleSchema';
import type { ShareRow, WorkoutShareEnvelope } from '@/utils/share/shareEnvelope';
import { isBodyweightExercise, type TemplateSetDetail } from '@/utils/workout';

import {
  defaultTemplateSets,
  patchReviewExercise,
  type PickedExercise,
  type ReviewEdit,
  type ReviewExercise,
  type ReviewWorkout,
} from './model';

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

function indexRowsByKey(
  rows: ShareRow[],
  keyField: string,
  orderField: string
): Map<string, ShareRow[]> {
  const indexed = new Map<string, ShareRow[]>();
  for (const row of rows) {
    const key = String(row[keyField]);
    const list = indexed.get(key);
    if (list) {
      list.push(row);
    } else {
      indexed.set(key, [row]);
    }
  }

  for (const list of indexed.values()) {
    list.sort((a, b) => num(a[orderField]) - num(b[orderField]));
  }

  return indexed;
}

function toSetDetails(setRows: ShareRow[]): TemplateSetDetail[] {
  return setRows.map((set) => ({
    reps: num(set.target_reps),
    weight: num(set.target_weight),
    restTimeAfter: typeof set.rest_time_after === 'number' ? set.rest_time_after : undefined,
    setType: text(set.set_type),
  }));
}

function toReviewExercise(
  row: ShareRow,
  exercisesById: Map<string, ShareRow>,
  setsByExercise: Map<string, ShareRow[]>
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
    sets: toSetDetails(setsByExercise.get(String(row.id)) ?? []),
  };
}

export function reviewWorkoutsFromShare(envelope: WorkoutShareEnvelope): ReviewWorkout[] {
  const exercisesById = rowsById(rowsOf(envelope, 'exercises'));
  const exercisesByTemplate = indexRowsByKey(
    rowsOf(envelope, 'workout_template_exercises'),
    'template_id',
    'exercise_order'
  );
  const setsByExercise = indexRowsByKey(
    rowsOf(envelope, 'workout_template_sets'),
    'template_exercise_id',
    'set_order'
  );

  return orderedTemplates(envelope).map((template) => ({
    id: String(template.id),
    name: text(template.name) ?? '',
    exercises: (exercisesByTemplate.get(String(template.id)) ?? []).map((row) =>
      toReviewExercise(row, exercisesById, setsByExercise)
    ),
  }));
}

function withoutUndefined(row: ShareRow): ShareRow {
  return Object.fromEntries(
    Object.entries(row).filter(([, value]) => value !== undefined)
  ) as ShareRow;
}

function buildSetRows(
  templateExerciseId: string,
  received: ShareRow[],
  sets: TemplateSetDetail[]
): ShareRow[] {
  return sets.map((set, index) =>
    withoutUndefined({
      ...received[index],
      id: text(received[index]?.id) ?? randomUUID(),
      template_exercise_id: templateExerciseId,
      target_reps: set.reps,
      target_weight: set.weight,
      rest_time_after: set.restTimeAfter,
      set_type: text(set.setType),
    })
  );
}

function pickedExerciseRow(existing: ShareRow | undefined, exercise: PickedExercise): ShareRow {
  return withoutUndefined({
    ...existing,
    id: exercise.id,
    name: exercise.name ?? '',
    equipment_type: exercise.equipmentType,
  });
}

export function editWorkoutShare(
  envelope: WorkoutShareEnvelope,
  edit: ReviewEdit
): { envelope: WorkoutShareEnvelope; pickedExerciseIds: string[] } {
  const receivedTemplates = rowsById(rowsOf(envelope, 'workout_templates'));
  const receivedExercises = rowsById(rowsOf(envelope, 'exercises'));
  const templatesList = orderedTemplates(envelope);
  const exercisesByTemplate = indexRowsByKey(
    rowsOf(envelope, 'workout_template_exercises'),
    'template_id',
    'exercise_order'
  );
  const setsByExercise = indexRowsByKey(
    rowsOf(envelope, 'workout_template_sets'),
    'template_exercise_id',
    'set_order'
  );
  const picked = new Map<string, ShareRow>();

  switch (edit.type) {
    case 'patch': {
      const targetTemplate = templatesList[edit.position.workout];
      const templateExercisesList = targetTemplate
        ? [...(exercisesByTemplate.get(String(targetTemplate.id)) ?? [])]
        : [];
      const targetRow = templateExercisesList[edit.position.exercise];
      if (!targetTemplate || !targetRow) {
        return { envelope, pickedExerciseIds: [] };
      }

      const currentReview = toReviewExercise(targetRow, receivedExercises, setsByExercise);
      const patched = patchReviewExercise(currentReview, edit.patch);
      templateExercisesList[edit.position.exercise] = withoutUndefined({
        ...targetRow,
        notes: text(patched.notes),
        progression_json: patched.progression
          ? serializeProgressionRule(patched.progression)
          : undefined,
      });
      exercisesByTemplate.set(String(targetTemplate.id), templateExercisesList);

      if (edit.patch.sets) {
        const exerciseRowId = String(targetRow.id);
        const existingSets = setsByExercise.get(exerciseRowId) ?? [];
        setsByExercise.set(exerciseRowId, buildSetRows(exerciseRowId, existingSets, patched.sets));
      }

      break;
    }

    case 'swap': {
      const targetTemplate = templatesList[edit.position.workout];
      const templateExercisesList = targetTemplate
        ? [...(exercisesByTemplate.get(String(targetTemplate.id)) ?? [])]
        : [];
      const targetRow = templateExercisesList[edit.position.exercise];
      if (!targetTemplate || !targetRow) {
        return { envelope, pickedExerciseIds: [] };
      }

      templateExercisesList[edit.position.exercise] = withoutUndefined({
        ...targetRow,
        exercise_id: edit.exercise.id,
        progression_json: undefined,
      });
      exercisesByTemplate.set(String(targetTemplate.id), templateExercisesList);

      const exerciseRowId = String(targetRow.id);
      const existingSets = setsByExercise.get(exerciseRowId) ?? [];
      setsByExercise.set(
        exerciseRowId,
        existingSets.map((set) => ({ ...set, target_weight: 0 }))
      );
      picked.set(
        edit.exercise.id,
        pickedExerciseRow(receivedExercises.get(edit.exercise.id), edit.exercise)
      );
      break;
    }

    case 'remove': {
      const targetTemplate = templatesList[edit.position.workout];
      const templateExercisesList = targetTemplate
        ? (exercisesByTemplate.get(String(targetTemplate.id)) ?? [])
        : [];
      const targetRow = templateExercisesList[edit.position.exercise];
      if (!targetTemplate || !targetRow) {
        return { envelope, pickedExerciseIds: [] };
      }

      exercisesByTemplate.set(
        String(targetTemplate.id),
        templateExercisesList.filter((_, index) => index !== edit.position.exercise)
      );
      setsByExercise.delete(String(targetRow.id));
      break;
    }

    case 'add': {
      let templateId: string;
      if ('workout' in edit.target) {
        const targetTemplate = templatesList[edit.target.workout];
        if (!targetTemplate) {
          return { envelope, pickedExerciseIds: [] };
        }

        templateId = String(targetTemplate.id);
      } else {
        const name = edit.target.name.trim();
        if (!name || envelope.kind === 'workout') {
          return { envelope, pickedExerciseIds: [] };
        }

        templateId = randomUUID();
        templatesList.push({ id: templateId, name });
      }

      const existingRows = exercisesByTemplate.get(templateId) ?? [];
      const newExerciseRowId = randomUUID();
      exercisesByTemplate.set(templateId, [
        ...existingRows,
        {
          id: newExerciseRowId,
          template_id: templateId,
          exercise_id: edit.exercise.id,
          exercise_order: existingRows.length,
        },
      ]);
      setsByExercise.set(
        newExerciseRowId,
        buildSetRows(newExerciseRowId, [], defaultTemplateSets())
      );
      picked.set(
        edit.exercise.id,
        pickedExerciseRow(receivedExercises.get(edit.exercise.id), edit.exercise)
      );
      break;
    }
  }

  const keptTemplates = templatesList.filter((template) => {
    const count = (exercisesByTemplate.get(String(template.id)) ?? []).length;

    return count > 0 || (envelope.kind === 'workout' && template.id === envelope.rootId);
  });

  const templateExercises: ShareRow[] = [];
  const sets: ShareRow[] = [];
  const summaryWorkouts: { name: string; exerciseCount: number }[] = [];

  for (const template of keptTemplates) {
    const templateId = String(template.id);
    const rows = exercisesByTemplate.get(templateId) ?? [];
    summaryWorkouts.push({ name: text(template.name) ?? '', exerciseCount: rows.length });

    let setOrder = 0;
    rows.forEach((row, exerciseOrder) => {
      templateExercises.push(
        row.exercise_order === exerciseOrder ? row : { ...row, exercise_order: exerciseOrder }
      );
      const rowSets = setsByExercise.get(String(row.id)) ?? [];
      sets.push(...rowSets.map((setRow) => ({ ...setRow, set_order: ++setOrder })));
    });
  }

  const used = new Set(templateExercises.map((row) => row.exercise_id));
  const kept = new Set(keptTemplates.map((row) => row.id));
  const records: Record<string, ShareRow[]> = {
    ...envelope.records,
    exercises: [
      ...rowsOf(envelope, 'exercises').filter(
        (row) => used.has(row.id) && !picked.has(String(row.id))
      ),
      ...picked.values(),
    ],
    workout_templates: keptTemplates,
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

  const added = keptTemplates.filter((row) => !receivedTemplates.has(String(row.id)));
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
        workouts: summaryWorkouts,
      },
    },
    pickedExerciseIds: [...picked.keys()],
  };
}
