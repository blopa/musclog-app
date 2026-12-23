import { defaultProgressionRule } from '@/utils/progressionRuleSchema';

import {
  addReviewExercise,
  countReviewExercises,
  editReviewExercise,
  patchReviewExercise,
  removeReviewExercise,
  type ReviewExercise,
  repRangeOf,
  type ReviewWorkout,
  swapPatch,
} from '../model';

const exercise = (overrides: Partial<ReviewExercise> = {}): ReviewExercise => ({
  id: 'row-bench',
  exerciseId: 'fx-Bench',
  name: 'Bench press',
  isBodyweight: false,
  sets: [
    { reps: 12, weight: 60 },
    { reps: 12, weight: 60 },
  ],
  ...overrides,
});

describe('plan review rep ranges', () => {
  it('reads the minimum from a range note and keeps the rest of the note', () => {
    expect(
      repRangeOf({ sets: [{ reps: 12, weight: 0 }], notes: 'Target 8–12 reps • Pause' })
    ).toEqual({
      minReps: 8,
      note: 'Pause',
    });
  });

  it('ignores a range note whose top does not match the sets', () => {
    expect(repRangeOf({ sets: [{ reps: 10, weight: 0 }], notes: 'Target 8–12 reps' })).toEqual({
      note: 'Target 8–12 reps',
    });
  });

  it('keeps the range and the note when the sets change reps', () => {
    const next = patchReviewExercise(exercise({ notes: 'Target 8–12 reps • Pause' }), {
      sets: [{ reps: 10, weight: 60 }],
    });

    expect(next.notes).toBe('Target 8–10 reps • Pause');
    expect(next.sets).toEqual([{ reps: 10, weight: 60 }]);
  });

  it('drops the range once the top reps fall to the minimum', () => {
    const next = patchReviewExercise(exercise({ notes: 'Target 8–12 reps' }), {
      sets: [{ reps: 8, weight: 60 }],
    });

    expect(next.notes).toBeUndefined();
  });

  it('keeps a plain note when no range was set', () => {
    const next = patchReviewExercise(exercise({ notes: 'Slow eccentric' }), {
      sets: [{ reps: 6, weight: 60 }],
    });

    expect(next.notes).toBe('Slow eccentric');
  });

  it('leaves the notes alone for a patch that does not touch the sets', () => {
    const current = exercise({ notes: 'Target 8–12 reps' });
    const next = patchReviewExercise(current, { name: 'Incline bench' });

    expect(next.notes).toBe('Target 8–12 reps');
    expect(next.name).toBe('Incline bench');
  });
});

describe('swapPatch', () => {
  it('takes the replacement, zeroes every weight and clears the progression rule', () => {
    const current = exercise({
      sets: [
        { reps: 8, weight: 80, restTimeAfter: 90 },
        { reps: 8, weight: 85 },
      ],
      progression: defaultProgressionRule('double_progression'),
    });

    const patch = swapPatch(current, {
      id: 'fx-Fly',
      name: 'Cable fly',
      equipmentType: 'cable',
    });

    expect(patch).toEqual({
      exerciseId: 'fx-Fly',
      name: 'Cable fly',
      isBodyweight: false,
      localPick: { equipmentType: 'cable' },
      sets: [
        { reps: 8, weight: 0, restTimeAfter: 90 },
        { reps: 8, weight: 0 },
      ],
      progression: null,
    });
  });
});

describe('swapPatch bodyweight', () => {
  it('marks a bodyweight replacement from its equipment type', () => {
    expect(
      swapPatch(exercise(), { id: 'fx-Dip', name: 'Dip', equipmentType: 'bodyweight' })
    ).toMatchObject({ exerciseId: 'fx-Dip', isBodyweight: true });
  });
});

describe('review edits', () => {
  const dip = { id: 'fx-Dip', name: 'Dip', equipmentType: 'bodyweight' };
  const workouts = (): ReviewWorkout[] => [
    { id: 'push', name: 'Push', exercises: [exercise({ id: 'a' }), exercise({ id: 'b' })] },
    { id: 'pull', name: 'Pull', exercises: [exercise({ id: 'c' })] },
  ];

  it('edits one exercise by position and keeps the others by identity', () => {
    const before = workouts();
    const after = editReviewExercise({ workout: 0, exercise: 1 }, { name: 'Incline' })(before);

    expect(after[0].exercises[1].name).toBe('Incline');
    expect(after[0].exercises[0]).toBe(before[0].exercises[0]);
    expect(after[1]).toBe(before[1]);
    expect(before[0].exercises[1].name).toBe('Bench press');
  });

  it('returns the same array for an edit at a position that does not exist', () => {
    const before = workouts();

    expect(editReviewExercise({ workout: 0, exercise: 9 }, { name: 'x' })(before)).toBe(before);
    expect(editReviewExercise({ workout: 9, exercise: 0 }, { name: 'x' })(before)).toBe(before);
    expect(removeReviewExercise({ workout: 0, exercise: 9 })(before)).toBe(before);
  });

  it('removes one exercise by position', () => {
    const after = removeReviewExercise({ workout: 0, exercise: 0 })(workouts());

    expect(after[0].exercises.map((item) => item.id)).toEqual(['b']);
  });

  it('adds an exercise to an existing workout with a fresh id and default sets', () => {
    const after = addReviewExercise({ workout: 1 }, dip)(workouts());

    expect(after[1].exercises).toHaveLength(2);
    expect(after[1].exercises[1]).toMatchObject({
      exerciseId: 'fx-Dip',
      name: 'Dip',
      isBodyweight: true,
    });
    expect(after[1].exercises[1].id).not.toBe('c');
  });

  it('adds a named workout with one exercise and ignores a blank name', () => {
    const before = workouts();
    const added = addReviewExercise({ name: '  Legs ' }, dip)(before);

    expect(added).toHaveLength(3);
    expect(added[2]).toMatchObject({ name: 'Legs', exercises: [{ exerciseId: 'fx-Dip' }] });
    expect(addReviewExercise({ name: '   ' }, dip)(before)).toBe(before);
  });
});

describe('countReviewExercises', () => {
  it('counts exercises across every workout', () => {
    const workouts: ReviewWorkout[] = [
      { name: 'A', exercises: [exercise(), exercise()] },
      { name: 'B', exercises: [] },
      { name: 'C', exercises: [exercise()] },
    ];

    expect(countReviewExercises(workouts)).toBe(3);
    expect(countReviewExercises([])).toBe(0);
  });
});
