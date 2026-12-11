import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { rankExerciseUsage } from '@/utils/exerciseUsage';

const ANCHOR = Date.UTC(2026, 0, 31, 12);
const HALF_LIFE_DAYS = 28;
const HALF_LIFE_MS = HALF_LIFE_DAYS * MS_PER_SOLAR_DAY;

describe('rankExerciseUsage', () => {
  it('returns an empty list when there are no sessions', () => {
    expect(rankExerciseUsage([], ANCHOR, HALF_LIFE_DAYS)).toEqual([]);
  });

  it('counts the same exercise twice in one log as a single session', () => {
    const result = rankExerciseUsage(
      [
        { exerciseId: 'bench', logId: 'log-1', startedAt: ANCHOR },
        { exerciseId: 'bench', logId: 'log-1', startedAt: ANCHOR },
      ],
      ANCHOR,
      HALF_LIFE_DAYS
    );

    expect(result).toHaveLength(1);
    expect(result[0].sessions).toBe(1);
    expect(result[0].score).toBeCloseTo(1);
  });

  it('weights a session by its age in half-lives', () => {
    const sessions = [
      { exerciseId: 'one-half-life', logId: 'a', startedAt: ANCHOR - HALF_LIFE_MS },
      { exerciseId: 'at-anchor', logId: 'b', startedAt: ANCHOR },
      { exerciseId: 'two-half-lives', logId: 'c', startedAt: ANCHOR - 2 * HALF_LIFE_MS },
    ];

    const scores = Object.fromEntries(
      rankExerciseUsage(sessions, ANCHOR, HALF_LIFE_DAYS).map((row) => [row.exerciseId, row.score])
    );

    expect(scores['one-half-life']).toBeCloseTo(0.5);
    expect(scores['at-anchor']).toBeCloseTo(1);
    expect(scores['two-half-lives']).toBeCloseTo(0.25);
  });

  it('ranks recent frequent work above older work with more sessions', () => {
    const daysAgo = (days: number) => ANCHOR - days * MS_PER_SOLAR_DAY;
    const sessions = [
      { exerciseId: 'recent', logId: 'r1', startedAt: daysAgo(1) },
      { exerciseId: 'recent', logId: 'r2', startedAt: daysAgo(3) },
      { exerciseId: 'old', logId: 'o1', startedAt: daysAgo(80) },
      { exerciseId: 'old', logId: 'o2', startedAt: daysAgo(82) },
      { exerciseId: 'old', logId: 'o3', startedAt: daysAgo(84) },
      { exerciseId: 'old', logId: 'o4', startedAt: daysAgo(86) },
    ];

    const result = rankExerciseUsage(sessions, ANCHOR, HALF_LIFE_DAYS);

    expect(result.map((row) => row.exerciseId)).toEqual(['recent', 'old']);
    expect(result[0].sessions).toBe(2);
    expect(result[1].sessions).toBe(4);
    expect(result[0].score).toBeGreaterThan(result[1].score);
  });

  it('clamps a session dated after the anchor to a score of one', () => {
    const result = rankExerciseUsage(
      [{ exerciseId: 'future', logId: 'f', startedAt: ANCHOR + 5 * MS_PER_SOLAR_DAY }],
      ANCHOR,
      HALF_LIFE_DAYS
    );

    expect(result[0].score).toBeCloseTo(1);
    expect(result[0].score).toBeLessThanOrEqual(1);
  });

  it('breaks a score tie by the more recent last use', () => {
    const result = rankExerciseUsage(
      [
        { exerciseId: 'older-use', logId: 'a', startedAt: ANCHOR - HALF_LIFE_MS },
        { exerciseId: 'older-use', logId: 'b', startedAt: ANCHOR - HALF_LIFE_MS },
        { exerciseId: 'newer-use', logId: 'c', startedAt: ANCHOR },
      ],
      ANCHOR,
      HALF_LIFE_DAYS
    );

    expect(result.map((row) => row.score)).toEqual([1, 1]);
    expect(result.map((row) => row.exerciseId)).toEqual(['newer-use', 'older-use']);
  });

  it('breaks a score and last-use tie by exercise id ascending', () => {
    const result = rankExerciseUsage(
      [
        { exerciseId: 'squat', logId: 'a', startedAt: ANCHOR },
        { exerciseId: 'deadlift', logId: 'b', startedAt: ANCHOR },
      ],
      ANCHOR,
      HALF_LIFE_DAYS
    );

    expect(result.map((row) => row.exerciseId)).toEqual(['deadlift', 'squat']);
  });

  it('reports the newest start as lastUsedAt and the distinct session count', () => {
    const older = ANCHOR - 10 * MS_PER_SOLAR_DAY;
    const newest = ANCHOR - 2 * MS_PER_SOLAR_DAY;
    const result = rankExerciseUsage(
      [
        { exerciseId: 'row', logId: 'a', startedAt: older },
        { exerciseId: 'row', logId: 'b', startedAt: newest },
        { exerciseId: 'row', logId: 'c', startedAt: ANCHOR - 5 * MS_PER_SOLAR_DAY },
      ],
      ANCHOR,
      HALF_LIFE_DAYS
    );

    expect(result).toHaveLength(1);
    expect(result[0].sessions).toBe(3);
    expect(result[0].lastUsedAt).toBe(newest);
  });
});
