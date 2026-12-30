import {
  formatGoals,
  MAX_EXERCISE_GOAL_LINES,
  type GoalsInput,
} from '@/utils/coachContext/formatGoals';

const BASE: GoalsInput = {
  units: 'metric',
  targets: { calories: 2400, protein: 180, carbs: 220, fat: 70, fiber: 30 },
  eatingPhase: 'cut',
  bodyTargets: null,
  fitnessGoal: 'hypertrophy',
  weightGoal: 'lose',
  oneRmGoals: [],
  consistencySessionsPerWeek: null,
};

describe('formatGoals', () => {
  it('returns null when nothing is set', () => {
    expect(
      formatGoals({
        ...BASE,
        targets: null,
        eatingPhase: null,
        fitnessGoal: null,
        weightGoal: null,
      })
    ).toBeNull();
  });

  it('short form has targets and one-liner goals only', () => {
    const text = formatGoals({
      ...BASE,
      oneRmGoals: [{ exercise: 'Bench Press', targetWeightKg: 100, targetDate: '2027-03-01' }],
    });

    expect(text?.short).toBe(
      [
        'Goals, from the app (use only these numbers and goals):',
        '- Nutrition targets per day: 2400 kcal, protein 180 g, carbs 220 g net, fat 70 g, fiber 30 g.',
        '- Eating phase: cut.',
        '- Fitness goal: Hypertrophy (Build Muscle).',
        '- Weight goal: lose.',
      ].join('\n')
    );
  });

  it('long form adds 1RM and consistency goals, capped', () => {
    const text = formatGoals({
      ...BASE,
      oneRmGoals: [
        { exercise: 'Bench Press', targetWeightKg: 100, targetDate: '2027-03-01' },
        { exercise: 'Squat', targetWeightKg: null, targetDate: null },
        { exercise: 'Deadlift', targetWeightKg: 180, targetDate: null },
      ],
      consistencySessionsPerWeek: 3,
    });
    const lines = text?.long.split('\n') ?? [];
    const extra = lines.filter(
      (line) => line.startsWith('- 1RM') || line.startsWith('- Consistency')
    );

    expect(extra).toEqual([
      '- 1RM goal: Bench Press, to 100 kg, by 2027-03-01.',
      '- 1RM goal: Squat, no target weight set.',
      '- 1RM goal: Deadlift, to 180 kg.',
    ]);
    expect(extra.length).toBe(MAX_EXERCISE_GOAL_LINES);
    expect(text?.short).not.toContain('1RM goal');
  });

  it('shows the consistency goal when it is the only goal', () => {
    const text = formatGoals({
      ...BASE,
      targets: null,
      eatingPhase: null,
      fitnessGoal: null,
      weightGoal: null,
      consistencySessionsPerWeek: 3,
    });

    expect(text?.short).toContain('- Consistency goal: 3 sessions per week.');
  });

  it('converts 1RM targets to pounds in imperial units', () => {
    const text = formatGoals({
      ...BASE,
      units: 'imperial',
      oneRmGoals: [{ exercise: 'Bench Press', targetWeightKg: 100, targetDate: null }],
    });

    expect(text?.long).toContain('- 1RM goal: Bench Press, to 220 lbs.');
  });

  it('formats a saved weight target in the display units and omits an unset deadline', () => {
    const text = formatGoals({
      ...BASE,
      units: 'imperial',
      bodyTargets: { weightKg: 80, bodyFatPercent: null, date: null },
    });

    expect(text?.short).toContain('- Target body weight: 176.4 lbs.');
    expect(text?.short).not.toContain('deadline');
  });

  it('rounds a saved body fat target to one decimal', () => {
    const text = formatGoals({
      ...BASE,
      bodyTargets: { weightKg: null, bodyFatPercent: 17.499999, date: null },
    });

    expect(text?.short).toContain('- Target body fat: 17.5%.');
  });

  it('omits calories when there are no targets', () => {
    const text = formatGoals({ ...BASE, targets: null, eatingPhase: null });

    expect(text?.short).not.toContain('kcal');
    expect(text?.short).toContain('- Fitness goal: Hypertrophy (Build Muscle).');
  });
});
