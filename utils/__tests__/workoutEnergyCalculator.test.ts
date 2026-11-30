import {
  calculateExerciseKcal,
  calculateWorkoutKcal,
  type MWEMInput,
} from '@/utils/workoutEnergyCalculator';

const BASE_USER = { weightKg: 80, heightCm: 180, gender: 'male' as const };

describe('calculateExerciseKcal', () => {
  it('compound barbell squat (legs) — male, 100kg × 5 reps', () => {
    const input: MWEMInput = {
      user: BASE_USER,
      exercise: {
        mechanicType: 'compound',
        muscleGroup: 'quads',
        equipmentType: 'barbell',
        loadMultiplier: 1,
      },
      sets: [{ weight: 100, reps: 5 }],
    };
    const result = calculateExerciseKcal(input);
    expect(result).toBeGreaterThan(10);
    expect(result).toBeLessThan(13);
  });

  it('isolation curl (biceps) — displacement factor 0.25', () => {
    const input: MWEMInput = {
      user: BASE_USER,
      exercise: {
        mechanicType: 'isolation',
        muscleGroup: 'biceps',
        equipmentType: 'dumbbell',
        loadMultiplier: 1,
      },
      sets: [{ weight: 20, reps: 10 }],
    };
    const result = calculateExerciseKcal(input);
    expect(result).toBeGreaterThan(1.0);
    expect(result).toBeLessThan(1.6);
  });

  it('bodyweight pushup — uses full bodyweight, anaerobic 1.5', () => {
    const input: MWEMInput = {
      user: BASE_USER,
      exercise: {
        mechanicType: 'compound',
        muscleGroup: 'chest',
        equipmentType: 'bodyweight',
        loadMultiplier: 1,
      },
      sets: [{ weight: 0, reps: 15 }],
    };
    const result = calculateExerciseKcal(input);
    expect(result).toBeGreaterThan(10);
    expect(result).toBeLessThan(15);
  });

  it('female gender factor reduces result by 10%', () => {
    const exerciseBase = {
      mechanicType: 'compound' as const,
      muscleGroup: 'chest' as const,
      equipmentType: 'barbell' as const,
      loadMultiplier: 1,
    };
    const sets = [{ weight: 60, reps: 8 }];

    const male = calculateExerciseKcal({ user: BASE_USER, exercise: exerciseBase, sets });
    const female = calculateExerciseKcal({
      user: { ...BASE_USER, gender: 'female' },
      exercise: exerciseBase,
      sets,
    });

    expect(female).toBeCloseTo(male * 0.9, 5);
  });

  it('skips sets with zero weight on non-bodyweight exercises', () => {
    const input: MWEMInput = {
      user: BASE_USER,
      exercise: {
        mechanicType: 'compound',
        muscleGroup: 'back',
        equipmentType: 'barbell',
        loadMultiplier: 1,
      },
      sets: [
        { weight: 0, reps: 5 },
        { weight: 80, reps: 5 },
      ],
    };
    const withSkip = calculateExerciseKcal(input);
    const withoutSkip = calculateExerciseKcal({
      ...input,
      sets: [{ weight: 80, reps: 5 }],
    });
    expect(withSkip).toBeCloseTo(withoutSkip, 5);
  });

  it('skips sets with zero reps', () => {
    const input: MWEMInput = {
      user: BASE_USER,
      exercise: {
        mechanicType: 'isolation',
        muscleGroup: 'triceps',
        equipmentType: 'cable',
        loadMultiplier: 1,
      },
      sets: [{ weight: 30, reps: 0 }],
    };
    expect(calculateExerciseKcal(input)).toBe(0);
  });

  it.each([
    ['legs', 'quads'],
    ['arms', 'biceps'],
  ])('treats the coarse group %s the same as the fine-grained %s', (coarse, fine) => {
    const exercise = {
      mechanicType: 'compound' as const,
      equipmentType: 'barbell' as const,
      loadMultiplier: 1,
    };
    const sets = [{ weight: 100, reps: 5 }];

    expect(
      calculateExerciseKcal({
        user: BASE_USER,
        exercise: { ...exercise, muscleGroup: coarse },
        sets,
      })
    ).toBeCloseTo(
      calculateExerciseKcal({
        user: BASE_USER,
        exercise: { ...exercise, muscleGroup: fine },
        sets,
      }),
      5
    );
  });

  it('gives a coarse-group leg compound the full bodyweight contribution', () => {
    const legs = calculateExerciseKcal({
      user: BASE_USER,
      exercise: {
        mechanicType: 'compound',
        muscleGroup: 'legs',
        equipmentType: 'barbell',
        loadMultiplier: 1,
      },
      sets: [{ weight: 100, reps: 5 }],
    });
    const upperBody = calculateExerciseKcal({
      user: BASE_USER,
      exercise: {
        mechanicType: 'compound',
        muscleGroup: 'back',
        equipmentType: 'barbell',
        loadMultiplier: 1,
      },
      sets: [{ weight: 100, reps: 5 }],
    });

    expect(legs).toBeGreaterThan(upperBody);
  });

  it('scores a bodyweight exercise from the fraction of body mass it moves', () => {
    const pullUp = calculateExerciseKcal({
      user: BASE_USER,
      exercise: {
        mechanicType: 'compound',
        muscleGroup: 'back',
        equipmentType: 'bodyweight',
        loadMultiplier: 0.99,
      },
      sets: [{ weight: 0, reps: 8 }],
    });
    const pushUp = calculateExerciseKcal({
      user: BASE_USER,
      exercise: {
        mechanicType: 'compound',
        muscleGroup: 'chest',
        equipmentType: 'bodyweight',
        loadMultiplier: 0.7,
      },
      sets: [{ weight: 0, reps: 8 }],
    });

    expect(pushUp).toBeGreaterThan(0);
    expect(pullUp).toBeGreaterThan(pushUp);
  });

  it('scores an isometric hold at 0 rather than treating it as unloaded bodyweight', () => {
    expect(
      calculateExerciseKcal({
        user: BASE_USER,
        exercise: {
          mechanicType: 'compound',
          muscleGroup: 'core',
          equipmentType: 'bodyweight',
          loadMultiplier: 0,
        },
        sets: [{ weight: 0, reps: 3 }],
      })
    ).toBe(0);
  });

  it('loadMultiplier scales the result proportionally', () => {
    const base: MWEMInput = {
      user: BASE_USER,
      exercise: {
        mechanicType: 'compound',
        muscleGroup: 'shoulders',
        equipmentType: 'barbell',
        loadMultiplier: 1,
      },
      sets: [{ weight: 50, reps: 6 }],
    };
    const doubled = { ...base, exercise: { ...base.exercise, loadMultiplier: 2 } };
    expect(calculateExerciseKcal(doubled)).toBeCloseTo(calculateExerciseKcal(base) * 2, 5);
  });
});

describe('calculateWorkoutKcal', () => {
  it('sums across multiple exercises', () => {
    const squat: MWEMInput = {
      user: BASE_USER,
      exercise: {
        mechanicType: 'compound',
        muscleGroup: 'quads',
        equipmentType: 'barbell',
        loadMultiplier: 1,
      },
      sets: [{ weight: 100, reps: 5 }],
    };
    const curl: MWEMInput = {
      user: BASE_USER,
      exercise: {
        mechanicType: 'isolation',
        muscleGroup: 'biceps',
        equipmentType: 'dumbbell',
        loadMultiplier: 1,
      },
      sets: [{ weight: 20, reps: 10 }],
    };
    const total = calculateWorkoutKcal([squat, curl]);
    expect(total).toBeCloseTo(calculateExerciseKcal(squat) + calculateExerciseKcal(curl), 5);
  });

  it('returns 0 for empty input', () => {
    expect(calculateWorkoutKcal([])).toBe(0);
  });
});
