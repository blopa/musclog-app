import {
  formatRecentTraining,
  type RecentWorkout,
} from '@/utils/coachContext/formatRecentTraining';

const workouts: RecentWorkout[] = [
  {
    day: new Date(2026, 11, 3, 7),
    name: 'Push A',
    durationMinutes: 52,
    volume: 8400.4,
    exercises: [
      { name: 'Bench Press', loaded: true, topSet: { weight: 80, reps: 5 } },
      { name: 'Push-up', loaded: false, topSet: { weight: 0, reps: 20 } },
    ],
  },
  {
    day: new Date(2026, 11, 1, 7),
    name: 'Pull B',
    durationMinutes: null,
    volume: 6000,
    exercises: [],
  },
];

describe('formatRecentTraining', () => {
  it('writes one detailed line per workout in the long form', () => {
    const block = formatRecentTraining({ unit: 'kg', workouts, shortCount: 2 });

    expect(block?.long).toBe(
      [
        'Recent completed workouts (from the app, newest first):',
        '- 2026-12-03 Thu, Push A (volume 8400 kg, 52 min). Exercises: Bench Press top set 80 kg x 5; Push-up top set 20 reps.',
        '- 2026-12-01 Tue, Pull B (volume 6000 kg).',
      ].join('\n')
    );
  });

  it('keeps one line per workout in the short form', () => {
    const block = formatRecentTraining({ unit: 'kg', workouts, shortCount: 1 });

    expect(block?.short).toBe(
      [
        'Recent completed workouts (from the app, newest first):',
        '- 2026-12-03 Thu, Push A: volume 8400 kg.',
      ].join('\n')
    );
    expect(block!.short.length).toBeLessThan(block!.long.length);
  });

  it('states the pounds unit for imperial accounts', () => {
    const block = formatRecentTraining({ unit: 'lbs', workouts: workouts.slice(1), shortCount: 2 });

    expect(block?.long).toContain('(volume 6000 lbs).');
  });

  it('returns null without workouts', () => {
    expect(formatRecentTraining({ unit: 'kg', workouts: [], shortCount: 2 })).toBeNull();
  });
});
