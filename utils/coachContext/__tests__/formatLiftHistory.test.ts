import { formatLiftHistory, type LiftHistoryInput } from '@/utils/coachContext/formatLiftHistory';

const base: LiftHistoryInput = {
  exerciseName: 'Bench Press',
  unit: 'kg',
  loaded: true,
  sessions: [
    {
      day: new Date(2026, 11, 3, 18),
      sets: [
        { weight: 80, reps: 5, rir: 2 },
        { weight: 82.5, reps: 3, rir: null },
      ],
    },
    { day: new Date(2026, 11, 1, 18), sets: [{ weight: 77.5, reps: 6, rir: 1 }] },
  ],
  totalSessions: 9,
  bestE1rm: 95.4,
  shortCount: 1,
};

describe('formatLiftHistory', () => {
  it('lists every set in the long form and only the top set in the short form', () => {
    const block = formatLiftHistory(base);

    expect(block?.long).toBe(
      [
        'Recent sessions of Bench Press (from the app, newest first):',
        '- Completed sessions of this exercise: 9.',
        '- Best estimated 1RM in the sessions above: 95.4 kg.',
        '- 2026-12-03 Thu: 80 kg x 5 @RIR 2, 82.5 kg x 3.',
        '- 2026-12-01 Tue: 77.5 kg x 6 @RIR 1.',
      ].join('\n')
    );
    expect(block?.short).toBe(
      [
        'Recent sessions of Bench Press (from the app, newest first):',
        '- Completed sessions of this exercise: 9.',
        '- Best estimated 1RM in the sessions above: 95.4 kg.',
        '- 2026-12-03 Thu: top set 82.5 kg x 3.',
      ].join('\n')
    );
  });

  it('keeps the short form shorter than the long form', () => {
    const block = formatLiftHistory(base);

    expect(block!.short.length).toBeLessThan(block!.long.length);
  });

  it('writes pounds when the exercise resolves to imperial', () => {
    const block = formatLiftHistory({ ...base, unit: 'lbs', bestE1rm: 210 });

    expect(block?.long).toContain('- 2026-12-03 Thu: 80 lbs x 5 @RIR 2, 82.5 lbs x 3.');
    expect(block?.long).toContain('Best estimated 1RM in the sessions above: 210 lbs.');
  });

  it('shows reps only for a bodyweight exercise and omits the 1RM line', () => {
    const block = formatLiftHistory({
      ...base,
      loaded: false,
      bestE1rm: null,
      sessions: [{ day: new Date(2026, 11, 3, 18), sets: [{ weight: 0, reps: 12, rir: null }] }],
    });

    expect(block?.long).toContain('- 2026-12-03 Thu: 12 reps.');
    expect(block?.long).not.toContain('1RM');
  });

  it('returns null when there are no sessions', () => {
    expect(
      formatLiftHistory({ ...base, sessions: [], totalSessions: 0, bestE1rm: null })
    ).toBeNull();
  });
});
