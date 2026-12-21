import { addDays } from 'date-fns';

import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { assessHabits, freshStartLookback, usualWeekdays } from '@/utils/freshStart/habits';

const SEASON = 2026;

const dayIso = (offset: number) =>
  formatLocalCalendarDayIso(addDays(freshStartLookback(SEASON).start, offset));

const weekDays = (week: number, count: number) =>
  Array.from({ length: count }, (_, index) => dayIso(week * 7 + index));

const weeks = (counts: number[]) => counts.flatMap((count, week) => weekDays(week, count));

const assess = (workout: string[], food: string[] = []) =>
  assessHabits({ workoutDayIsos: workout, foodDayIsos: food, seasonYear: SEASON });

describe('freshStartLookback', () => {
  it('spans the 56 days ending 23 December', () => {
    const { start, end } = freshStartLookback(SEASON);

    expect([start.getMonth(), start.getDate()]).toEqual([9, 29]);
    expect([end.getMonth(), end.getDate()]).toEqual([11, 23]);
  });
});

describe('assessHabits', () => {
  it('counts distinct days per block and ignores duplicates and days outside', () => {
    const isos = [...weekDays(0, 2), dayIso(0), '2026-10-28', '2026-12-24', '2026-12-30'];

    expect(assess(isos).training.weeklyCounts).toEqual([2, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('establishes training at six weeks with one day and not at five', () => {
    expect(assess(weeks([1, 1, 1, 1, 1, 1, 0, 0])).training.established).toBe(true);
    expect(assess(weeks([1, 1, 1, 1, 1, 0, 0, 0])).training.established).toBe(false);
  });

  it('establishes food at six weeks with five days and not at five', () => {
    expect(assess([], weeks([5, 5, 5, 5, 5, 5, 0, 0])).food.established).toBe(true);
    expect(assess([], weeks([5, 5, 5, 5, 5, 4, 4, 0])).food.established).toBe(false);
  });

  it('suggests the floor with no history', () => {
    const { training, food } = assess([]);

    expect(training.suggestion).toBe(2);
    expect(training.suggestionFromHistory).toBe(false);
    expect(food.suggestion).toBe(3);
    expect(food.suggestionFromHistory).toBe(false);
  });

  it('does not suggest from one great week alone', () => {
    const { training } = assess(weeks([6, 0, 0, 0, 0, 0, 0, 0]));

    expect(training.suggestion).toBe(2);
    expect(training.suggestionFromHistory).toBe(false);
  });

  it('suggests the count reached in at least two weeks', () => {
    const { training } = assess(weeks([4, 3, 3, 0, 0, 0, 0, 0]));

    expect(training.suggestion).toBe(3);
    expect(training.suggestionFromHistory).toBe(true);
  });

  it('clamps to the cap but stays from history', () => {
    const { training } = assess(weeks([7, 7, 0, 0, 0, 0, 0, 0]));

    expect(training.suggestion).toBe(5);
    expect(training.suggestionFromHistory).toBe(true);
  });

  it('clamps food to its own floor and cap', () => {
    expect(assess([], weeks([1, 1, 0, 0, 0, 0, 0, 0])).food.suggestion).toBe(3);
    expect(assess([], weeks([7, 7, 0, 0, 0, 0, 0, 0])).food.suggestion).toBe(7);
  });

  it('does not count holiday days after 23 December', () => {
    const holiday = ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'];

    expect(assess(holiday).training.weeklyCounts.every((count) => count === 0)).toBe(true);
  });
});

describe('usualWeekdays', () => {
  it('returns nothing for no history', () => {
    expect(usualWeekdays([], 3)).toEqual([]);
  });

  it('picks the most frequent Monday-first weekdays, ascending', () => {
    const isos = [
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
      '2026-11-04',
      '2026-11-11',
      '2026-11-06',
      '2026-11-08',
    ];

    expect(usualWeekdays(isos, 2)).toEqual([0, 2]);
  });

  it('breaks ties by the lower weekday and ignores duplicates', () => {
    expect(usualWeekdays(['2026-11-03', '2026-11-03', '2026-11-05', '2026-11-04'], 2)).toEqual([
      1, 2,
    ]);
  });

  it('indexes Sunday as 6', () => {
    expect(usualWeekdays(['2026-11-08'], 1)).toEqual([6]);
  });
});
