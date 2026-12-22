import { freshStartProgress } from '@/utils/freshStart/progress';
import { freshStartWindow } from '@/utils/freshStart/season';
import type { FreshStartState } from '@/utils/freshStart/types';

const JOINED_MONDAY = new Date(2026, 11, 28);

const state = (overrides: Partial<FreshStartState> = {}): FreshStartState => ({
  seasonYear: 2026,
  status: 'joined',
  joinedAt: JOINED_MONDAY.getTime(),
  training: { perWeek: 3, weekdays: [], time: '18:00', remind: false },
  food: null,
  ...overrides,
});

const run = (
  today: Date,
  workoutDayIsos: string[],
  overrides: Partial<FreshStartState> = {},
  foodDayIsos: string[] = []
) =>
  freshStartProgress({
    today,
    state: state(overrides),
    window: freshStartWindow(today)!,
    workoutDayIsos,
    foodDayIsos,
  });

describe('freshStartProgress', () => {
  it('is behind on Thursday with nothing done against a target of three', () => {
    const progress = run(new Date(2026, 11, 31), []);

    expect(progress.tracks).toEqual([{ track: 'training', target: 3, done: 0, behind: true }]);
  });

  it('is not behind on Thursday with two done', () => {
    const progress = run(new Date(2026, 11, 31), ['2026-12-28', '2026-12-30']);

    expect(progress.tracks[0]).toMatchObject({ done: 2, behind: false });
  });

  it('is not behind once the target is met', () => {
    const progress = run(new Date(2026, 11, 31), ['2026-12-28', '2026-12-29', '2026-12-30']);

    expect(progress.tracks[0]).toMatchObject({ done: 3, behind: false });
  });

  it('is not behind when the target can no longer be reached', () => {
    const progress = run(new Date(2027, 0, 3), []);

    expect(progress.tracks[0]).toMatchObject({ done: 0, behind: false });
  });

  it('is not behind on the day of joining', () => {
    expect(run(JOINED_MONDAY, []).tracks[0].behind).toBe(false);
  });

  it('counts only distinct days of the Monday-first week up to today', () => {
    const progress = run(new Date(2026, 11, 30), [
      '2026-12-27',
      '2026-12-28',
      '2026-12-28',
      '2026-12-31',
    ]);

    expect(progress.tracks[0].done).toBe(1);
  });

  it('restarts the count on the following Monday', () => {
    const progress = run(new Date(2027, 0, 4), ['2026-12-28', '2027-01-04']);

    expect(progress.tracks[0].done).toBe(1);
  });

  it('reports one entry per committed track', () => {
    const progress = run(new Date(2026, 11, 29), ['2026-12-28'], { food: { daysPerWeek: 5 } }, [
      '2026-12-28',
      '2026-12-29',
    ]);

    expect(progress.tracks.map((entry) => [entry.track, entry.target, entry.done])).toEqual([
      ['training', 3, 1],
      ['food', 5, 2],
    ]);
  });

  it('flags only the last joined day', () => {
    expect(run(new Date(2027, 0, 17), []).isLastDay).toBe(false);
    expect(run(new Date(2027, 0, 18), []).isLastDay).toBe(true);
  });

  it('totals distinct days since the join day, inclusive', () => {
    const progress = run(
      new Date(2027, 0, 6),
      ['2026-12-27', '2026-12-28', '2026-12-28', '2027-01-05'],
      { food: { daysPerWeek: 5 } },
      ['2026-12-30', '2027-01-07']
    );

    expect(progress.totals).toEqual({ training: 2, food: 1 });
  });
});
