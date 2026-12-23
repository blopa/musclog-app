import type { WorkoutShareEnvelope } from '@/utils/share/shareEnvelope';
import { defaultProgressionRule, serializeProgressionRule } from '@/utils/progressionRuleSchema';
import { planShareImport } from '@/utils/share/shareImportPlan';
import { WORKOUT_PLAN_SHARE_SPEC } from '@/utils/share/shareKinds';

import {
  addReviewExercise,
  editReviewExercise,
  removeReviewExercise,
  swapReviewExercise,
} from '../model';
import { editWorkoutShare, reviewWorkoutsFromShare } from '../share';

const editShare = (envelope: WorkoutShareEnvelope, edit: Parameters<typeof editWorkoutShare>[1]) =>
  editWorkoutShare(envelope, edit).envelope;

function planEnvelope(): WorkoutShareEnvelope {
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
        { name: 'A', exerciseCount: 2 },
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
          group_id: 'ss',
          progression_json: serializeProgressionRule(defaultProgressionRule('double_progression')),
        },
        { id: 'te2', template_id: 'w1', exercise_id: 'fx-Row', exercise_order: 1, group_id: 'ss' },
        { id: 'te3', template_id: 'w2', exercise_id: 'fx-Bench', exercise_order: 0 },
      ],
      workout_template_sets: [
        {
          id: 's1',
          template_exercise_id: 'te1',
          target_reps: 8,
          target_weight: 40,
          set_order: 0,
          set_type: 'normal',
        },
        {
          id: 's2',
          template_exercise_id: 'te1',
          target_reps: 8,
          target_weight: 40,
          set_order: 1,
          set_type: 'normal',
        },
        {
          id: 's3',
          template_exercise_id: 'te2',
          target_reps: 12,
          target_weight: 20,
          set_order: 2,
          set_type: 'normal',
        },
        {
          id: 's4',
          template_exercise_id: 'te3',
          target_reps: 5,
          target_weight: 60,
          set_order: 0,
          set_type: 'normal',
        },
      ],
      schedules: [{ id: 'sch', template_id: 'w2', day_of_week: 'Monday' }],
      exercises: [
        { id: 'fx-Bench', name: 'Bench', source: 'app', equipment_type: 'barbell' },
        { id: 'fx-Row', name: 'Row', source: 'app', equipment_type: 'bodyweight' },
      ],
      exercise_muscles: [
        { id: 'em1', exercise_id: 'fx-Bench', muscle_id: 'chest' },
        { id: 'em2', exercise_id: 'fx-Row', muscle_id: 'back' },
      ],
      exercise_aliases: [{ id: 'ea1', exercise_id: 'fx-Row', name: 'Rowing' }],
      muscles: [],
    },
  } as unknown as WorkoutShareEnvelope;
}

function workoutEnvelope(): WorkoutShareEnvelope {
  const envelope = planEnvelope();
  return {
    ...envelope,
    kind: 'workout',
    rootId: 'w1',
    rootTable: 'workout_templates',
    summary: { name: 'A', workouts: [{ name: 'A', exerciseCount: 2 }] },
    records: {
      ...envelope.records,
      workout_plans: [],
      workout_plan_templates: [],
      schedules: [],
      workout_templates: [{ id: 'w1', name: 'A' }],
      workout_template_exercises: envelope.records.workout_template_exercises.filter(
        (row) => row.template_id === 'w1'
      ),
      workout_template_sets: envelope.records.workout_template_sets.filter(
        (row) => row.template_exercise_id !== 'te3'
      ),
    },
  } as unknown as WorkoutShareEnvelope;
}

const setOrdersByTemplate = (envelope: WorkoutShareEnvelope) => {
  const owner = new Map(
    envelope.records.workout_template_exercises.map((row) => [row.id, row.template_id])
  );
  const orders = new Map<unknown, number[]>();
  for (const set of envelope.records.workout_template_sets) {
    const templateId = owner.get(set.template_exercise_id);
    orders.set(templateId, [...(orders.get(templateId) ?? []), set.set_order as number]);
  }
  return orders;
};

describe('adding to a workout share', () => {
  const localExercise = { id: 'local-dip', name: 'Dip', equipmentType: 'bodyweight' };

  it('adds an exercise to an existing workout without changing the source', () => {
    const envelope = planEnvelope();
    const original = JSON.stringify(envelope);
    const edited = editShare(envelope, addReviewExercise({ workout: 0 }, localExercise));

    expect(JSON.stringify(envelope)).toBe(original);
    expect(reviewWorkoutsFromShare(edited)[0].exercises.map((item) => item.name)).toEqual([
      'Bench',
      'Row',
      'Dip',
    ]);
    expect(edited.summary.workouts[0].exerciseCount).toBe(3);
    expect(edited.records.schedules).toEqual(envelope.records.schedules);
    expect(edited.records.exercises).toContainEqual({
      id: 'local-dip',
      name: 'Dip',
      equipment_type: 'bodyweight',
    });
    const added = edited.records.workout_template_exercises.find(
      (row) => row.exercise_id === 'local-dip'
    );
    expect(added).toMatchObject({ template_id: 'w1', exercise_order: 2 });
    const sets = edited.records.workout_template_sets.filter(
      (row) => row.template_exercise_id === added?.id
    );
    expect(sets).toHaveLength(3);
    expect(sets.map((row) => row.set_order)).toEqual([4, 5, 6]);
    expect(sets[0]).toMatchObject({ target_reps: 10, target_weight: 0, set_type: 'normal' });
  });

  it('adds a new unscheduled workout to an emptied plan', () => {
    let envelope = planEnvelope();
    envelope = editShare(envelope, removeReviewExercise({ workout: 0, exercise: 0 }));
    envelope = editShare(envelope, removeReviewExercise({ workout: 0, exercise: 0 }));
    envelope = editShare(envelope, removeReviewExercise({ workout: 0, exercise: 0 }));
    const edited = editShare(envelope, addReviewExercise({ name: 'New day' }, localExercise));

    expect(reviewWorkoutsFromShare(edited)).toMatchObject([
      { name: 'New day', exercises: [{ name: 'Dip' }] },
    ]);
    expect(edited.summary.workouts).toEqual([{ name: 'New day', exerciseCount: 1 }]);
    expect(edited.records.workout_plan_templates[0]).toMatchObject({
      plan_id: 'plan',
      position: 0,
      template_id: edited.records.workout_templates[0].id,
    });
    expect(edited.records.schedules).toEqual([]);
    const planned = planShareImport(WORKOUT_PLAN_SHARE_SPEC, edited.records, {
      nowMs: 42,
      rootId: edited.rootId,
      resolutions: { exercises: { 'local-dip': 'local-dip' } },
    });
    const added = planned.creates.find((item) => item.table === 'workout_template_exercises');
    const membership = planned.creates.find((item) => item.table === 'workout_plan_templates');
    expect(added?.row.exercise_id).toBe('local-dip');
    expect(added?.row.template_id).toBe(membership?.row.template_id);
    expect(planned.creates.filter((item) => item.table === 'workout_template_sets')).toHaveLength(
      3
    );
  });

  it('adds to an empty standalone workout and does not create another workout', () => {
    let envelope = workoutEnvelope();
    envelope = editShare(envelope, removeReviewExercise({ workout: 0, exercise: 0 }));
    envelope = editShare(envelope, removeReviewExercise({ workout: 0, exercise: 0 }));
    const edited = editShare(envelope, addReviewExercise({ workout: 0 }, localExercise));
    expect(edited.summary.workouts).toEqual([{ name: 'A', exerciseCount: 1 }]);
    expect(edited.records.workout_templates.map((row) => row.id)).toEqual(['w1']);
    expect(editWorkoutShare(edited, addReviewExercise({ name: 'Other' }, localExercise))).toEqual({
      envelope: edited,
      pickedExerciseIds: [],
    });
    expect(
      editWorkoutShare(edited, addReviewExercise({ name: 'Other' }, localExercise)).envelope
    ).toBe(edited);
  });

  it('preserves catalogue metadata when the chosen exercise is already present', () => {
    const envelope = planEnvelope();
    envelope.records.exercises[0].catalogue_origin_id = 'fx-Bench';
    const edited = editShare(
      envelope,
      addReviewExercise(
        { workout: 0 },
        {
          id: 'fx-Bench',
          name: 'Local bench name',
          equipmentType: 'barbell',
        }
      )
    );
    expect(edited.records.exercises.find((row) => row.id === 'fx-Bench')).toMatchObject({
      catalogue_origin_id: 'fx-Bench',
      source: 'app',
      name: 'Local bench name',
    });
  });
});

describe('reviewWorkoutsFromShare', () => {
  it('orders workouts by their plan position and exercises by their order', () => {
    const envelope = planEnvelope();
    envelope.records.workout_plan_templates = [
      { id: 'm1', plan_id: 'plan', template_id: 'w1', position: 1 },
      { id: 'm2', plan_id: 'plan', template_id: 'w2', position: 0 },
    ];
    envelope.records.workout_template_exercises.reverse();

    const workouts = reviewWorkoutsFromShare(envelope);

    expect(workouts.map((workout) => workout.name)).toEqual(['B', 'A']);
    expect(workouts[1].exercises.map((exercise) => exercise.exerciseId)).toEqual([
      'fx-Bench',
      'fx-Row',
    ]);
  });

  it('reads names, bodyweight, superset, progression and sets', () => {
    const [first] = reviewWorkoutsFromShare(planEnvelope());

    expect(first.exercises[0]).toMatchObject({
      exerciseId: 'fx-Bench',
      name: 'Bench',
      isBodyweight: false,
      groupId: 'ss',
      progression: defaultProgressionRule('double_progression'),
      sets: [
        { reps: 8, weight: 40, restTimeAfter: undefined, setType: 'normal' },
        { reps: 8, weight: 40, restTimeAfter: undefined, setType: 'normal' },
      ],
    });
    expect(first.exercises[1].isBodyweight).toBe(true);
  });
});

describe('editWorkoutShare', () => {
  it('does not mutate the envelope it received', () => {
    const envelope = planEnvelope();
    const snapshot = JSON.stringify(envelope);

    editShare(
      envelope,
      editReviewExercise({ workout: 0, exercise: 0 }, { sets: [{ reps: 5, weight: 0 }] })
    );
    editShare(envelope, removeReviewExercise({ workout: 0, exercise: 1 }));

    expect(JSON.stringify(envelope)).toBe(snapshot);
  });

  it('replaces the sets of one exercise and renumbers set_order per template', () => {
    const edited = editShare(
      planEnvelope(),
      editReviewExercise(
        { workout: 0, exercise: 0 },
        {
          sets: [
            { reps: 10, weight: 45 },
            { reps: 10, weight: 45 },
            { reps: 10, weight: 45 },
          ],
        }
      )
    );

    const bench = edited.records.workout_template_exercises.find((row) => row.id === 'te1');
    expect(bench).toMatchObject({ exercise_id: 'fx-Bench' });
    expect(bench?.notes).toBeUndefined();
    const sets = edited.records.workout_template_sets.filter(
      (row) => row.template_exercise_id === 'te1'
    );
    expect(sets.map((row) => [row.target_reps, row.target_weight])).toEqual([
      [10, 45],
      [10, 45],
      [10, 45],
    ]);
    const orders = setOrdersByTemplate(edited).get('w1') ?? [];
    expect([...orders].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6].slice(0, orders.length));
    expect(new Set(orders).size).toBe(orders.length);
    expect(orders).toHaveLength(4);
  });

  it('keeps the rep range note when the top reps change', () => {
    const envelope = planEnvelope();
    envelope.records.workout_template_exercises[0].notes = 'Target 6–8 reps • Pause';

    const edited = editShare(
      envelope,
      editReviewExercise(
        { workout: 0, exercise: 0 },
        {
          sets: [{ reps: 7, weight: 40 }],
        }
      )
    );

    expect(edited.records.workout_template_exercises[0].notes).toBe('Target 6–7 reps • Pause');
  });

  it('removes an exercise and the catalogue rows only it used', () => {
    const edited = editShare(planEnvelope(), removeReviewExercise({ workout: 0, exercise: 1 }));

    expect(edited.records.workout_template_exercises.map((row) => row.id)).toEqual(['te1', 'te3']);
    expect(edited.records.exercises.map((row) => row.id)).toEqual(['fx-Bench']);
    expect(edited.records.exercise_muscles.map((row) => row.id)).toEqual(['em1']);
    expect(edited.records.exercise_aliases).toEqual([]);
    expect(edited.summary.workouts).toEqual([
      { name: 'A', exerciseCount: 1 },
      { name: 'B', exerciseCount: 1 },
    ]);
  });

  it('drops an emptied workout with its schedule and plan membership', () => {
    const edited = editShare(planEnvelope(), removeReviewExercise({ workout: 1, exercise: 0 }));

    expect(edited.records.workout_templates.map((row) => row.id)).toEqual(['w1']);
    expect(edited.records.workout_plan_templates.map((row) => row.id)).toEqual(['m1']);
    expect(edited.records.schedules).toEqual([]);
    expect(edited.records.workout_template_sets.map((row) => row.id)).toEqual(['s1', 's2', 's3']);
    expect(edited.summary.workouts).toEqual([{ name: 'A', exerciseCount: 2 }]);
  });

  it('keeps the root template even when every exercise is removed from it', () => {
    const edited = editShare(workoutEnvelope(), removeReviewExercise({ workout: 0, exercise: 0 }));
    const edited2 = editShare(edited, removeReviewExercise({ workout: 0, exercise: 0 }));

    expect(edited2.records.workout_templates.map((row) => row.id)).toEqual(['w1']);
    expect(edited2.records.workout_template_exercises).toEqual([]);
    expect(edited2.summary.workouts).toEqual([{ name: 'A', exerciseCount: 0 }]);
  });

  it('swaps an exercise for a local replacement row and zeroes its weights', () => {
    const edited = editShare(
      planEnvelope(),
      swapReviewExercise(
        { workout: 0, exercise: 1 },
        { id: 'local-dip', name: 'Dip', equipmentType: 'bodyweight' }
      )
    );

    expect(edited.records.workout_template_exercises.find((row) => row.id === 'te2')).toMatchObject(
      { exercise_id: 'local-dip' }
    );
    expect(edited.records.exercises).toContainEqual({
      id: 'local-dip',
      name: 'Dip',
      equipment_type: 'bodyweight',
    });
    expect(edited.records.exercises.map((row) => row.id)).toEqual(['fx-Bench', 'local-dip']);
    expect(edited.records.exercise_muscles.map((row) => row.id)).toEqual(['em1']);
    const swappedSets = edited.records.workout_template_sets.filter(
      (row) => row.template_exercise_id === 'te2'
    );
    expect(swappedSets.map((row) => row.target_weight)).toEqual([0]);
    expect(edited.records.workout_template_exercises[0].progression_json).toBeDefined();
  });

  it('leaves every other received template-exercise row unchanged when one exercise is edited', () => {
    const received = planEnvelope().records.workout_template_exercises;
    const edited = editShare(
      planEnvelope(),
      editReviewExercise({ workout: 0, exercise: 1 }, { sets: [{ reps: 5, weight: 25 }] })
    );

    const bench = edited.records.workout_template_exercises.find((row) => row.id === 'te1');
    expect(bench).toEqual(received[0]);
    expect(bench?.progression_json).toBe(received[0].progression_json);
    expect(edited.records.workout_template_exercises.find((row) => row.id === 'te3')).toEqual(
      received[2]
    );
    expect(JSON.stringify(bench)).toBe(JSON.stringify(received[0]));
  });

  it('changes only exercise_order on a sibling when an earlier exercise is removed', () => {
    const received = planEnvelope().records.workout_template_exercises;
    const edited = editShare(planEnvelope(), removeReviewExercise({ workout: 0, exercise: 0 }));

    const row = edited.records.workout_template_exercises.find((item) => item.id === 'te2');
    expect(row).toEqual({ ...received[1], exercise_order: 0 });
    expect(JSON.stringify({ ...row, exercise_order: 1 })).toBe(JSON.stringify(received[1]));
  });

  it('clears the progression rule of a swapped exercise', () => {
    const edited = editShare(
      planEnvelope(),
      swapReviewExercise(
        { workout: 0, exercise: 0 },
        { id: 'fx-Bench', name: 'Bench', equipmentType: 'barbell' }
      )
    );

    expect(edited.records.workout_template_exercises[0].progression_json).toBeUndefined();
    expect(edited.records.workout_template_exercises[0].group_id).toBe('ss');
  });

  it('keeps an explicit empty name on a picked exercise without stripping empty strings globally', () => {
    const edited = editShare(
      planEnvelope(),
      swapReviewExercise(
        { workout: 0, exercise: 1 },
        { id: 'local-unnamed', name: '', equipmentType: 'barbell' }
      )
    );

    expect(edited.records.exercises).toContainEqual({
      id: 'local-unnamed',
      name: '',
      equipment_type: 'barbell',
    });
  });
});
