import { createdId, isInsideWrite, mockDatabase, wire } from './importShareEnvelopeHarness';
import { importShareEnvelope } from '@/database/share/importShareEnvelope';
import { addReviewExercise } from '@/utils/planReview/model';
import { editWorkoutShare } from '@/utils/planReview/share';
import type { ShareRow, WorkoutShareEnvelope } from '@/utils/share/shareEnvelope';
import { validateShareEnvelope } from '@/utils/share/shareEnvelope';

function workoutPlanEnvelope(): WorkoutShareEnvelope {
  const exercise = (id: string, name: string, source: string): ShareRow => ({
    id,
    name,
    source,
    description: '',
    muscle_group: 'chest',
    equipment_type: 'barbell',
    mechanic_type: 'compound',
    load_multiplier: 1,
  });
  return {
    _musclogShare: 1,
    createdAtMs: 1,
    kind: 'workoutPlan',
    kindVersion: 1,
    rootId: 'plan',
    rootTable: 'workout_plans',
    summary: {
      name: 'Plan',
      workouts: [
        { name: 'A', exerciseCount: 3 },
        { name: 'B', exerciseCount: 1 },
      ],
    },
    records: {
      workout_plans: [{ id: 'plan', name: 'Plan', cycle_type: 'weekly' }],
      workout_plan_templates: [
        { id: 'm1', plan_id: 'plan', template_id: 'w1', position: 0, week_days_json: '[1]' },
        { id: 'm2', plan_id: 'plan', template_id: 'w2', position: 1, week_days_json: '[3]' },
      ],
      workout_templates: [
        { id: 'w1', name: 'A' },
        { id: 'w2', name: 'B' },
      ],
      workout_template_exercises: [
        {
          id: 'te1',
          template_id: 'w1',
          exercise_id: 'fx-Bench',
          exercise_order: 0,
          group_id: 'sender-group',
          progression_json: '{"type":"double"}',
        },
        {
          id: 'te2',
          template_id: 'w1',
          exercise_id: 'fx-Missing',
          exercise_order: 1,
          group_id: 'sender-group',
        },
        { id: 'te3', template_id: 'w1', exercise_id: 'custom', exercise_order: 2 },
        { id: 'te4', template_id: 'w2', exercise_id: 'fx-Bench', exercise_order: 0 },
      ],
      workout_template_sets: [
        {
          id: 'set',
          template_exercise_id: 'te1',
          target_reps: 8,
          target_weight: 42,
          set_order: 0,
          set_type: 'normal',
        },
      ],
      schedules: [
        { id: 'schedule', template_id: 'w2', day_of_week: 'Monday', reminder_time: '10:00' },
      ],
      exercises: [
        exercise('fx-Bench', 'Sender name', 'app'),
        exercise('fx-Missing', 'Missing', 'app'),
        exercise('custom', 'Same name', 'user'),
      ],
      exercise_muscles: [],
      exercise_aliases: [],
      muscles: [],
    },
  };
}

describe('importShareEnvelope — workout plan', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (mockDatabase.batch as jest.Mock).mockImplementation(async () => {
      expect(isInsideWrite()).toBe(true);
    });
  });

  it('reuses catalogue IDs and preserves all plan relationships while creating other exercises', async () => {
    const { created } = wire({
      exercises: [
        { id: 'fx-Bench', name: 'Different local name', source: 'app', deleted_at: null },
        { id: 'local-custom', name: 'Same name', source: 'user', deleted_at: null },
      ],
    });
    const incoming = validateShareEnvelope(workoutPlanEnvelope());
    const result = await importShareEnvelope({ envelope: incoming });
    expect(result.reused).toContainEqual({
      table: 'exercises',
      sourceId: 'fx-Bench',
      localId: 'fx-Bench',
    });
    expect(created.exercises).toHaveLength(2);
    const missing = created.exercises.find((r: any) => r._raw.name === 'Missing')._raw;
    const custom = created.exercises.find((r: any) => r._raw.name === 'Same name')._raw;
    expect(missing.source).toBe('user');
    expect(custom.source).toBe('user');
    expect(custom.id).not.toBe('local-custom');
    const templates = created.workout_templates.map((r: any) => r._raw);
    const memberships = created.workout_plan_templates.map((r: any) => r._raw);
    const blocks = created.workout_template_exercises.map((r: any) => r._raw);
    expect(result.rootId).toBe(createdId(created.workout_plans));
    expect(
      memberships.map((r: any) => [r.plan_id, r.template_id, r.position, r.week_days_json])
    ).toEqual([
      [result.rootId, templates[0].id, 0, '[1]'],
      [result.rootId, templates[1].id, 1, '[3]'],
    ]);
    expect(blocks.map((r: any) => [r.template_id, r.exercise_id])).toEqual([
      [templates[0].id, 'fx-Bench'],
      [templates[0].id, missing.id],
      [templates[0].id, custom.id],
      [templates[1].id, 'fx-Bench'],
    ]);
    expect(blocks[0].group_id).toBe(blocks[1].group_id);
    expect(blocks[0].group_id).not.toBe('sender-group');
    expect(blocks[0].progression_json).toBe('{"type":"double"}');
    expect(created.workout_template_sets[0]._raw).toMatchObject({
      template_exercise_id: blocks[0].id,
      target_reps: 8,
      target_weight: 42,
    });
    expect(created.schedules[0]._raw).toMatchObject({
      template_id: templates[1].id,
      day_of_week: 'Monday',
      reminder_time: '10:00',
    });
  });

  it('remembers a missing catalogue exercise and reuses it on a later receipt', async () => {
    const first = wire();
    await importShareEnvelope({ envelope: validateShareEnvelope(workoutPlanEnvelope()) });
    const copy = first.created.exercises.find((record) => record._raw.name === 'Missing')._raw;
    expect(copy.catalogue_origin_id).toBe('fx-Missing');

    const next = wire({
      exercises: [{ ...copy, catalogueOriginId: copy.catalogue_origin_id }],
    });
    const incoming = workoutPlanEnvelope();
    const result = await importShareEnvelope({ envelope: validateShareEnvelope(incoming) });
    expect(result.reused).toContainEqual({
      table: 'exercises',
      sourceId: 'fx-Missing',
      localId: copy.id,
    });
    expect(next.created.exercises.some((record) => record._raw.name === 'Missing')).toBe(false);
    expect(next.created.workout_template_exercises[1]._raw.exercise_id).toBe(copy.id);
  });

  it('matches a forwarded fallback to the installed catalogue entry and ignores deleted copies', async () => {
    const { created } = wire({
      exercises: [
        { id: 'fx-Bench', source: 'app', deleted_at: null },
        {
          id: 'copy',
          source: 'user',
          catalogue_origin_id: 'fx-Bench',
          catalogueOriginId: 'fx-Bench',
        },
        {
          id: 'deleted-copy',
          source: 'user',
          catalogue_origin_id: 'fx-Missing',
          catalogueOriginId: 'fx-Missing',
          deleted_at: 1,
        },
      ],
    });
    const incoming = workoutPlanEnvelope();
    incoming.records.exercises[0] = {
      ...incoming.records.exercises[0],
      id: 'forwarded',
      source: 'user',
      catalogue_origin_id: 'fx-Bench',
    };
    for (const row of incoming.records.workout_template_exercises) {
      if (row.exercise_id === 'fx-Bench') {
        row.exercise_id = 'forwarded';
      }
    }

    await importShareEnvelope({ envelope: validateShareEnvelope(incoming) });
    expect(created.workout_template_exercises[0]._raw.exercise_id).toBe('fx-Bench');
    expect(created.exercises.find((row) => row._raw.name === 'Missing')?._raw.id).not.toBe(
      'deleted-copy'
    );
    expect(created.exercises).toHaveLength(2);
  });

  it('creates one fallback when a plan contains both a shipped exercise and a forwarded copy', async () => {
    const { created } = wire();
    const incoming = workoutPlanEnvelope();
    incoming.records.exercises.push({
      ...incoming.records.exercises[0],
      id: 'forwarded',
      source: 'user',
      catalogue_origin_id: 'fx-Bench',
    });
    incoming.records.workout_template_exercises[3].exercise_id = 'forwarded';

    await importShareEnvelope({ envelope: validateShareEnvelope(incoming) });
    expect(created.exercises).toHaveLength(3);
    const blocks = created.workout_template_exercises;
    expect(blocks[0]._raw.exercise_id).toBe(blocks[3]._raw.exercise_id);
  });

  it('rejects a missing exercise dependency before writing', async () => {
    wire();
    const incoming = workoutPlanEnvelope();
    incoming.records.exercises = incoming.records.exercises.filter(
      (row) => row.id !== 'fx-Missing'
    );
    expect(() => validateShareEnvelope(incoming)).toThrow(
      'invalid workout_template_exercises.exercise_id reference'
    );
    expect(mockDatabase.batch).not.toHaveBeenCalled();
  });
});

describe('importShareEnvelope — workout plan with a local exercise picked in review', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (mockDatabase.batch as jest.Mock).mockImplementation(async () => {
      expect(isInsideWrite()).toBe(true);
    });
  });

  it('reuses a listed local exercise instead of creating a new row for it', async () => {
    const { created } = wire({
      exercises: [
        { id: 'fx-Bench', name: 'Bench', source: 'app', deleted_at: null },
        { id: 'local-dip', name: 'Dip', source: 'user', deleted_at: null },
      ],
    });
    const incoming = workoutPlanEnvelope();
    incoming.records.exercises[1] = {
      ...incoming.records.exercises[1],
      id: 'local-dip',
      name: 'Dip',
      source: 'user',
    };
    incoming.records.workout_template_exercises[1].exercise_id = 'local-dip';
    const envelope = validateShareEnvelope(incoming);

    const result = await importShareEnvelope({
      envelope,
      localExerciseIds: ['local-dip'],
    });

    expect(result.reused).toContainEqual({
      table: 'exercises',
      sourceId: 'local-dip',
      localId: 'local-dip',
    });
    expect(created.exercises.some((record) => record._raw.name === 'Dip')).toBe(false);
    expect(created.exercises.some((record) => record._raw.name === 'Missing')).toBe(false);
    const blocks = created.workout_template_exercises.map((record) => record._raw);
    expect(blocks[1].exercise_id).toBe('local-dip');
  });

  it('imports a new workout and reuses the exercise chosen during review', async () => {
    const { created } = wire({
      exercises: [{ id: 'local-dip', name: 'Dip', source: 'user', deleted_at: null }],
    });
    const { envelope: edited } = editWorkoutShare(
      workoutPlanEnvelope(),
      addReviewExercise(
        { name: 'New day' },
        {
          id: 'local-dip',
          name: 'Dip',
          equipmentType: 'bodyweight',
        }
      )
    );
    const envelope = validateShareEnvelope(edited);
    const result = await importShareEnvelope({ envelope, localExerciseIds: ['local-dip'] });

    const template = created.workout_templates.find(
      (record) => record._raw.name === 'New day'
    )._raw;
    const membership = created.workout_plan_templates.find(
      (record) => record._raw.template_id === template.id
    )._raw;
    expect(membership).toMatchObject({ plan_id: result.rootId, position: 2 });
    expect(membership.week_days_json).toBeUndefined();
    const exercise = created.workout_template_exercises.find(
      (record) => record._raw.template_id === template.id
    )._raw;
    expect(exercise.exercise_id).toBe('local-dip');
    expect(created.exercises.some((record) => record._raw.name === 'Dip')).toBe(false);
    const sets = created.workout_template_sets
      .map((record) => record._raw)
      .filter((row) => row.template_exercise_id === exercise.id);
    expect(sets).toHaveLength(3);
    expect(sets.map((row) => [row.target_reps, row.target_weight, row.set_type])).toEqual([
      [10, 0, 'normal'],
      [10, 0, 'normal'],
      [10, 0, 'normal'],
    ]);
  });
});
