import { formatMuscleLoad } from '@/utils/coachContext/formatMuscleLoad';

describe('formatMuscleLoad', () => {
  const lines = [
    { slug: 'quadriceps', level: 3, weeklySets: 14 },
    { slug: 'upper-back', level: 2, weeklySets: 4 },
    { slug: 'biceps', level: 1, weeklySets: 22.5 },
  ];

  it('states counted sets against the weekly range and says it is not readiness', () => {
    const block = formatMuscleLoad({ lines, shortCount: 3 });

    expect(block?.long).toBe(
      [
        'Recent training load by muscle, from the app (counted sets in the last 7 days; what was trained, not whether a muscle is ready):',
        '- quadriceps: high load; counted sets this week: 14, within 10 to 20.',
        '- upper back: moderate load; counted sets this week: 4, below 10.',
        '- biceps: light load; counted sets this week: 22.5, above 20.',
      ].join('\n')
    );
    expect(block?.long.split('\n').slice(1).join('\n')).not.toMatch(
      /recover|ready|fatigu|can train/i
    );
  });

  it('keeps only the top muscles in the short form', () => {
    const block = formatMuscleLoad({ lines, shortCount: 1 });

    expect(block?.short).toContain('quadriceps');
    expect(block?.short).not.toContain('biceps');
    expect(block!.short.length).toBeLessThan(block!.long.length);
  });

  it('returns null when no muscle has load', () => {
    expect(formatMuscleLoad({ lines: [], shortCount: 3 })).toBeNull();
  });
});
