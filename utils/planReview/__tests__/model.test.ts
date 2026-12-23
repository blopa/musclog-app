import { defaultProgressionRule } from '@/utils/progressionRuleSchema';

import {
  countReviewExercises,
  patchReviewExercise,
  type ReviewExercise,
  repRangeOf,
  type ReviewWorkout,
  swapPatch,
} from '../model';

const exercise = (overrides: Partial<ReviewExercise> = {}): ReviewExercise => ({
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
      exerciseId: 'fx-Fly',
      name: 'Cable fly',
      isBodyweight: false,
    });

    expect(patch).toEqual({
      exerciseId: 'fx-Fly',
      name: 'Cable fly',
      isBodyweight: false,
      sets: [
        { reps: 8, weight: 0, restTimeAfter: 90 },
        { reps: 8, weight: 0 },
      ],
      progression: null,
    });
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
