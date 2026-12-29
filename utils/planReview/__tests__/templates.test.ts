import type {
  ExerciseInWorkout,
  PlanTemplateInput,
} from '@/database/services/WorkoutTemplateService';
import type Exercise from '@/database/models/Exercise';
import { defaultProgressionRule } from '@/utils/progressionRuleSchema';

import {
  addReviewExercise,
  editReviewExercise,
  removeReviewExercise,
  swapReviewExercise,
} from '../model';
import { editPlanTemplates, reviewWorkoutsFromTemplates } from '../templates';

const exercise = (id: string, overrides: Partial<ExerciseInWorkout> = {}): ExerciseInWorkout =>
  ({
    id,
    label: `Exercise ${id}`,
    description: '',
    icon: () => null,
    iconBgColor: '',
    iconColor: '',
    isBodyweight: false,
    sets: [
      { reps: 8, weight: 50 },
      { reps: 8, weight: 50 },
    ],
    ...overrides,
  }) as ExerciseInWorkout;

const workout = (
  name: string,
  exercises: ExerciseInWorkout[],
  position?: number
): PlanTemplateInput => ({
  template: {
    name,
    exercises,
    selectedDays: [],
  },
  weekDays: [1],
  position,
});

const sample = (): PlanTemplateInput[] => [
  workout(
    'Push',
    [
      exercise('fx-Bench', {
        groupId: 'ss-1',
        notes: 'Target 8–12 reps • Pause',
        progression: defaultProgressionRule('double_progression'),
        sets: [
          { reps: 12, weight: 60 },
          { reps: 12, weight: 60 },
        ],
      }),
      exercise('fx-Fly', { groupId: 'ss-1' }),
    ],
    0
  ),
  workout('Pull', [exercise('fx-Row')], 1),
  workout('Legs', [exercise('fx-Squat')], 2),
];

describe('the suggested weight of an exercise', () => {
  const marked = [workout('Push', [{ ...exercise('fx-Bench'), suggestedWeightKg: 50 }], 0)];
  const position = { workout: 0, exercise: 0 };
  const suggestionAfter = (templates: PlanTemplateInput[]) =>
    reviewWorkoutsFromTemplates(templates)[0].exercises[0].suggestedWeightKg;

  it('stays with the exercise through an edit', () => {
    const edited = editPlanTemplates(
      marked,
      editReviewExercise(position, { sets: [{ reps: 8, weight: 70 }] })
    );

    expect(suggestionAfter(edited)).toBe(50);
  });

  it('goes when the exercise is swapped', () => {
    const row = { id: 'fx-Row', name: 'Row', equipmentType: 'barbell' } as Exercise;

    expect(
      suggestionAfter(editPlanTemplates(marked, swapReviewExercise(position, row)))
    ).toBeUndefined();
  });
});

describe('adding exercises to a plan', () => {
  const dip = { id: 'fx-Dip', name: 'Dip', equipmentType: 'bodyweight' } as Exercise;

  it('adds an exercise to a workout without changing the existing plan', () => {
    const templates = sample();
    const snapshot = JSON.stringify(templates);
    const edited = editPlanTemplates(templates, addReviewExercise({ workout: 0 }, dip));

    expect(edited[0].template.exercises.map((item) => item.id)).toEqual([
      'fx-Bench',
      'fx-Fly',
      'fx-Dip',
    ]);
    expect(reviewWorkoutsFromTemplates(edited)[0].exercises[2]).toMatchObject({
      name: 'Dip',
      isBodyweight: true,
      sets: Array(3).fill({ reps: 10, weight: 0, restTimeAfter: 60, setType: 'normal' }),
    });
    expect(JSON.stringify(templates)).toBe(snapshot);
  });

  it('creates an unscheduled workout with its first exercise after all workouts were removed', () => {
    const edited = editPlanTemplates([], addReviewExercise({ name: 'New day' }, dip));

    expect(edited).toHaveLength(1);
    expect(edited[0]).toMatchObject({
      template: { name: 'New day', selectedDays: [], exercises: [{ id: 'fx-Dip' }] },
      position: 0,
    });
    expect(edited[0].weekDays).toBeUndefined();
  });

  it('appends a new workout after the existing ones', () => {
    const edited = editPlanTemplates(sample(), addReviewExercise({ name: 'Extra' }, dip));

    expect(edited[3]).toMatchObject({ template: { name: 'Extra' }, position: 3 });
  });

  it('returns the same templates array for an add that the review refuses', () => {
    const templates = sample();

    expect(editPlanTemplates(templates, addReviewExercise({ workout: 10 }, dip))).toBe(templates);
    expect(editPlanTemplates(templates, addReviewExercise({ name: '  ' }, dip))).toBe(templates);
  });

  it('returns the same templates array for an edit at a missing position', () => {
    const templates = sample();

    expect(
      editPlanTemplates(templates, editReviewExercise({ workout: 0, exercise: 9 }, { sets: [] }))
    ).toBe(templates);
    expect(editPlanTemplates(templates, removeReviewExercise({ workout: 7, exercise: 0 }))).toBe(
      templates
    );
  });
});

describe('reviewWorkoutsFromTemplates', () => {
  it('maps every template and exercise, keeping supersets and progression', () => {
    const reviewed = reviewWorkoutsFromTemplates(sample());

    expect(reviewed.map((item) => item.name)).toEqual(['Push', 'Pull', 'Legs']);
    expect(reviewed[0].exercises[0]).toMatchObject({
      exerciseId: 'fx-Bench',
      name: 'Exercise fx-Bench',
      groupId: 'ss-1',
      notes: 'Target 8–12 reps • Pause',
      progression: defaultProgressionRule('double_progression'),
    });
    expect(reviewed[0].exercises[0].sets).toEqual([
      { reps: 12, weight: 60 },
      { reps: 12, weight: 60 },
    ]);
    expect(reviewed[0].exercises[1].groupId).toBe('ss-1');
  });
});

describe('editPlanTemplates', () => {
  it('replaces the sets of one exercise and keeps its range, superset and progression', () => {
    const edited = editPlanTemplates(
      sample(),
      editReviewExercise({ workout: 0, exercise: 0 }, { sets: [{ reps: 10, weight: 62.5 }] })
    );

    const bench = edited[0].template.exercises[0];
    expect(bench.sets).toEqual([{ reps: 10, weight: 62.5 }]);
    expect(bench.notes).toBe('Target 8–10 reps • Pause');
    expect(bench.groupId).toBe('ss-1');
    expect(bench.progression).toEqual(defaultProgressionRule('double_progression'));
    expect(edited[0].template.exercises[1].groupId).toBe('ss-1');
  });

  it('removes one exercise and leaves the rest of its workout in order', () => {
    const edited = editPlanTemplates(sample(), removeReviewExercise({ workout: 0, exercise: 0 }));

    expect(edited[0].template.exercises.map((item) => item.id)).toEqual(['fx-Fly']);
  });

  it('drops a workout left with no exercises and renumbers the positions', () => {
    const edited = editPlanTemplates(sample(), removeReviewExercise({ workout: 1, exercise: 0 }));

    expect(edited.map((item) => item.template.name)).toEqual(['Push', 'Legs']);
    expect(edited.map((item) => item.position)).toEqual([0, 1]);
    expect(edited[1].weekDays).toEqual([1]);
  });

  it('does not add a position to workouts that never had one', () => {
    const templates = [workout('A', [exercise('fx-A')]), workout('B', [exercise('fx-B')])];
    const edited = editPlanTemplates(templates, removeReviewExercise({ workout: 0, exercise: 0 }));

    expect(edited).toHaveLength(1);
    expect(edited[0].position).toBeUndefined();
  });

  it('swaps an exercise, zeroes its weights and clears its progression', () => {
    const edited = editPlanTemplates(
      sample(),
      swapReviewExercise(
        { workout: 0, exercise: 0 },
        { id: 'fx-Dip', name: 'Dip', equipmentType: 'bodyweight' }
      )
    );

    const swapped = edited[0].template.exercises[0];
    expect(swapped.id).toBe('fx-Dip');
    expect(swapped.label).toBe('Dip');
    expect(swapped.isBodyweight).toBe(true);
    expect(swapped.sets.map((set) => set.weight)).toEqual([0, 0]);
    expect(swapped.progression).toBeNull();
    expect(swapped.groupId).toBe('ss-1');
  });

  it('does not mutate the templates it was given', () => {
    const templates = sample();
    const snapshot = JSON.stringify(templates);

    editPlanTemplates(templates, removeReviewExercise({ workout: 0, exercise: 0 }));
    editPlanTemplates(
      templates,
      editReviewExercise({ workout: 0, exercise: 1 }, { sets: [{ reps: 5, weight: 0 }] })
    );

    expect(JSON.stringify(templates)).toBe(snapshot);
  });
});
