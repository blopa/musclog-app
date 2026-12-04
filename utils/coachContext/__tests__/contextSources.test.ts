import enUs from '@/lang/locales/en-us/coach.json';
import {
  type CoachContextCopyKey,
  type CoachContextSource,
  describeCoachContextSource,
  mergeCoachContextSources,
  parseCoachContextReport,
} from '@/utils/coachContext/contextSources';

const formatDay = (isoDay: string) => `D(${isoDay})`;

type Call = { key: string; options?: Record<string, unknown> };

function describeWithCalls(source: CoachContextSource) {
  const calls: Call[] = [];
  const t = (key: CoachContextCopyKey, options?: Record<string, unknown>) => {
    calls.push({ key, options });
    return `${key}|${JSON.stringify(options)}`;
  };
  const text = describeCoachContextSource(source, { t, formatDay });
  return { text, calls };
}

const ALL_SAMPLE_SOURCES: CoachContextSource[] = [
  { kind: 'profile' },
  { kind: 'today' },
  { kind: 'memories' },
  { kind: 'conversation' },
  { kind: 'foodToday', itemized: true },
  { kind: 'foodToday', itemized: false },
  { kind: 'foodDay', day: '2026-01-05', itemized: true },
  { kind: 'foodDay', day: '2026-01-05', itemized: false },
  { kind: 'foodDays', from: '2026-01-01', to: '2026-01-07', days: 5 },
  { kind: 'foodDays', from: '2026-01-01', to: '2026-01-07', days: null },
  { kind: 'foodEntries', count: 1 },
  { kind: 'foodEntries', count: 3 },
  { kind: 'recentWorkouts', count: 1 },
  { kind: 'recentWorkouts', count: 4 },
  { kind: 'workoutDays', from: '2026-01-01', to: '2026-01-07' },
  { kind: 'liftSessions', exercise: 'Squat', count: 1 },
  { kind: 'liftSessions', exercise: 'Squat', count: 3 },
  { kind: 'liftSessions', exercise: 'Squat', count: 0 },
  { kind: 'muscleLoad', days: 1 },
  { kind: 'muscleLoad', days: 7 },
  { kind: 'plan', day: '2026-01-05' },
  { kind: 'body' },
  { kind: 'goals' },
  { kind: 'weeklyReview' },
  { kind: 'appHelp', count: 1 },
  { kind: 'appHelp', count: 2 },
  { kind: 'meal' },
  { kind: 'workout' },
];

describe('parseCoachContextReport', () => {
  it('accepts a valid report', () => {
    const report = {
      sources: [
        { kind: 'profile' },
        { kind: 'recentWorkouts', count: 4 },
        { kind: 'foodDays', from: '2026-01-01', to: '2026-01-07', days: 5 },
      ],
      onDevice: false,
    };

    expect(parseCoachContextReport(report)).toEqual(report);
  });

  it('drops unknown kinds and malformed sources but keeps the valid ones', () => {
    const parsed = parseCoachContextReport({
      sources: [
        { kind: 'mystery' },
        { kind: 'workoutDays', from: '2026-1-5', to: '2026-01-07' },
        { kind: 'recentWorkouts', count: 0 },
        { kind: 'recentWorkouts', count: 1.5 },
        { kind: 'liftSessions', exercise: '   ', count: 2 },
        { kind: 'memories' },
      ],
      onDevice: true,
    });

    expect(parsed).toEqual({ sources: [{ kind: 'memories' }], onDevice: true });
  });

  it('returns null when no valid source remains', () => {
    expect(
      parseCoachContextReport({ sources: [{ kind: 'recentWorkouts', count: 0 }], onDevice: false })
    ).toBeNull();
  });

  it('returns null when onDevice is missing', () => {
    expect(parseCoachContextReport({ sources: [{ kind: 'profile' }] })).toBeNull();
  });

  it.each([null, undefined, 'report', 42, []])('returns null for a non-object %p', (value) => {
    expect(parseCoachContextReport(value)).toBeNull();
  });

  it('keeps a lift session with zero sessions', () => {
    expect(
      parseCoachContextReport({
        sources: [{ kind: 'liftSessions', exercise: 'Bench Press', count: 0 }],
        onDevice: false,
      })
    ).toEqual({
      sources: [{ kind: 'liftSessions', exercise: 'Bench Press', count: 0 }],
      onDevice: false,
    });
  });

  it('cuts an exercise name longer than 120 characters to 120', () => {
    const longName = 'a'.repeat(150);
    const parsed = parseCoachContextReport({
      sources: [{ kind: 'liftSessions', exercise: longName, count: 2 }],
      onDevice: false,
    });

    expect(parsed?.sources).toEqual([
      { kind: 'liftSessions', exercise: 'a'.repeat(120), count: 2 },
    ]);
  });

  it('accepts a food range with days null', () => {
    expect(
      parseCoachContextReport({
        sources: [{ kind: 'foodDays', from: '2026-01-01', to: '2026-01-07', days: null }],
        onDevice: false,
      })?.sources
    ).toEqual([{ kind: 'foodDays', from: '2026-01-01', to: '2026-01-07', days: null }]);
  });
});

describe('describeCoachContextSource', () => {
  it('uses the itemized food key for foodToday when itemized', () => {
    expect(describeWithCalls({ kind: 'foodToday', itemized: true }).calls).toEqual([
      { key: 'coach.contextInfo.sources.foodTodayItems', options: undefined },
    ]);
  });

  it('uses the totals food key for foodToday when not itemized', () => {
    expect(describeWithCalls({ kind: 'foodToday', itemized: false }).calls).toEqual([
      { key: 'coach.contextInfo.sources.foodTodayTotals', options: undefined },
    ]);
  });

  it('formats the day for foodDay', () => {
    expect(describeWithCalls({ kind: 'foodDay', day: '2026-01-05', itemized: true }).calls).toEqual(
      [
        {
          key: 'coach.contextInfo.sources.foodDayItems',
          options: { day: 'D(2026-01-05)' },
        },
      ]
    );
    expect(
      describeWithCalls({ kind: 'foodDay', day: '2026-01-05', itemized: false }).calls
    ).toEqual([
      {
        key: 'coach.contextInfo.sources.foodDayTotals',
        options: { day: 'D(2026-01-05)' },
      },
    ]);
  });

  it('gives foodDays its count and formatted range', () => {
    expect(
      describeWithCalls({ kind: 'foodDays', from: '2026-01-01', to: '2026-01-07', days: 5 }).calls
    ).toEqual([
      {
        key: 'coach.contextInfo.sources.foodDays',
        options: { from: 'D(2026-01-01)', to: 'D(2026-01-07)', count: 5 },
      },
    ]);
  });

  it('falls back to the range key for foodDays with days null', () => {
    expect(
      describeWithCalls({ kind: 'foodDays', from: '2026-01-01', to: '2026-01-07', days: null })
        .calls
    ).toEqual([
      {
        key: 'coach.contextInfo.sources.foodDaysRange',
        options: { from: 'D(2026-01-01)', to: 'D(2026-01-07)' },
      },
    ]);
  });

  it('gives recentWorkouts its count', () => {
    expect(describeWithCalls({ kind: 'recentWorkouts', count: 4 }).calls).toEqual([
      { key: 'coach.contextInfo.sources.recentWorkouts', options: { count: 4 } },
    ]);
  });

  it('uses the lift sessions key with count 3', () => {
    expect(describeWithCalls({ kind: 'liftSessions', exercise: 'Squat', count: 3 }).calls).toEqual([
      {
        key: 'coach.contextInfo.sources.liftSessions',
        options: { exercise: 'Squat', count: 3 },
      },
    ]);
  });

  it('uses the no-sessions key for a lift with count 0', () => {
    expect(describeWithCalls({ kind: 'liftSessions', exercise: 'Squat', count: 0 }).calls).toEqual([
      { key: 'coach.contextInfo.sources.liftSessionsNone', options: { exercise: 'Squat' } },
    ]);
  });

  it('gives muscleLoad the number of days as its count', () => {
    expect(describeWithCalls({ kind: 'muscleLoad', days: 7 }).calls).toEqual([
      { key: 'coach.contextInfo.sources.muscleLoad', options: { count: 7 } },
    ]);
  });

  it('formats the day for plan', () => {
    expect(describeWithCalls({ kind: 'plan', day: '2026-01-05' }).calls).toEqual([
      { key: 'coach.contextInfo.sources.plan', options: { day: 'D(2026-01-05)' } },
    ]);
  });

  it('uses the app help key with its count', () => {
    expect(describeWithCalls({ kind: 'appHelp', count: 2 }).calls).toEqual([
      { key: 'coach.contextInfo.sources.appHelp', options: { count: 2 } },
    ]);
  });

  it('uses the profile key for a simple source', () => {
    expect(describeWithCalls({ kind: 'profile' }).calls).toEqual([
      { key: 'coach.contextInfo.sources.profile', options: undefined },
    ]);
  });

  it('returns the translated text', () => {
    expect(describeWithCalls({ kind: 'profile' }).text).toBe(
      'coach.contextInfo.sources.profile|undefined'
    );
  });

  it('only produces keys that exist in the English copy', () => {
    const copy = enUs.coach.contextInfo.sources as Record<string, string>;
    const pluralSources = new Set([
      'foodDays',
      'foodEntries',
      'recentWorkouts',
      'liftSessions',
      'muscleLoad',
      'appHelp',
    ]);
    const missing: string[] = [];

    for (const source of ALL_SAMPLE_SOURCES) {
      for (const { key } of describeWithCalls(source).calls) {
        const name = key.replace('coach.contextInfo.sources.', '');
        const variants = pluralSources.has(name) ? [`${name}_one`, `${name}_other`] : [name];
        for (const variant of variants) {
          if (!(variant in copy)) {
            missing.push(variant);
          }
        }
      }
    }

    expect(missing).toEqual([]);
  });
});

describe('mergeCoachContextSources', () => {
  it('removes exact duplicates and keeps first-seen order', () => {
    const merged = mergeCoachContextSources(
      [{ kind: 'profile' }, { kind: 'recentWorkouts', count: 2 }],
      [{ kind: 'recentWorkouts', count: 2 }, { kind: 'body' }, { kind: 'profile' }],
      [{ kind: 'recentWorkouts', count: 3 }]
    );

    expect(merged).toEqual([
      { kind: 'profile' },
      { kind: 'recentWorkouts', count: 2 },
      { kind: 'body' },
      { kind: 'recentWorkouts', count: 3 },
    ]);
  });
});
