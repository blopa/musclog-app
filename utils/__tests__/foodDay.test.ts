import { utcNormalizedDayKey } from '@/utils/calendarDate';
import {
  foodDayDate,
  foodDayDateTime,
  foodDayKey,
  foodDayKeyRange,
  foodToday,
} from '@/utils/foodDay';
import { DAY_START_CHOICES, parseDayStartMinutes } from '@/constants/dayStart';
import { setDayStartMinutes } from '@/utils/foodClock';

const SIX = 6 * 60;
const utc = (day: number, hour: number, minute = 0) => Date.UTC(2026, 11, day, hour, minute);
const dayKey = (day: number) => Date.UTC(2026, 11, day);
const local = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

describe('parseDayStartMinutes', () => {
  it('offers midnight to noon in half hours', () => {
    expect(DAY_START_CHOICES).toHaveLength(25);
    expect(DAY_START_CHOICES[DAY_START_CHOICES.length - 1]).toBe(720);
  });

  it.each(['', '400', '-30', '750', 'six', null])('reads %p as midnight', (raw) => {
    expect(parseDayStartMinutes(raw)).toBe(0);
  });

  it('reads a choice', () => {
    expect(parseDayStartMinutes('390')).toBe(390);
  });
});

describe('foodDayKey', () => {
  it('counts a time before the day start for the previous day', () => {
    expect(foodDayKey(utc(23, 2), '+00:00', SIX)).toBe(dayKey(22));
    expect(foodDayKey(utc(23, 5, 59), '+00:00', SIX)).toBe(dayKey(22));
    expect(foodDayKey(utc(23, 6), '+00:00', SIX)).toBe(dayKey(23));
  });

  it('reads the wall clock in the recorded offset', () => {
    expect(foodDayKey(utc(23, 0), '+02:00', SIX)).toBe(dayKey(22));
    expect(foodDayKey(utc(23, 5), '+02:00', SIX)).toBe(dayKey(23));
  });

  it('leaves an entry at exact midnight, which has no time, on its day', () => {
    expect(foodDayKey(utc(23, 0), '+00:00', SIX)).toBe(dayKey(23));
  });

  it('is the calendar day key when the day starts at midnight', () => {
    for (const instant of [utc(23, 0), utc(23, 0, 1), utc(23, 12), utc(23, 23, 59)]) {
      expect(foodDayKey(instant, '+05:30', 0)).toBe(utcNormalizedDayKey(instant, '+05:30'));
    }
  });
});

describe('foodDayKeyRange', () => {
  it('reaches past midnight far enough to fetch the night', () => {
    const range = foodDayKeyRange(dayKey(22), dayKey(22), { dayStartMinutes: 12 * 60 });

    expect(range.matches(utc(23, 11, 59), '+00:00')).toBe(true);
    expect(range.matches(utc(23, 12), '+00:00')).toBe(false);
    expect(utc(23, 11, 59)).toBeLessThan(range.upperMs);
  });
});

describe('foodToday', () => {
  afterEach(() => setDayStartMinutes(0));

  it('stays on the previous day until the day starts', () => {
    setDayStartMinutes(SIX);
    expect(foodToday(local(23, 5, 59))).toEqual(local(22, 0));
    expect(foodToday(local(23, 6))).toEqual(local(23, 0));

    setDayStartMinutes(0);
    expect(foodToday(local(23, 0))).toEqual(local(23, 0));
  });
});

describe('foodDayDateTime', () => {
  afterEach(() => setDayStartMinutes(0));

  it('puts a time before the day start on the next calendar date', () => {
    setDayStartMinutes(SIX);
    expect(foodDayDateTime(local(22, 0), local(1, 1, 30))).toEqual(local(23, 1, 30));
    expect(foodDayDateTime(local(22, 0), local(1, 21))).toEqual(local(22, 21));
  });

  it('keeps a picked midnight on the chosen food day', () => {
    setDayStartMinutes(SIX);
    const picked = foodDayDateTime(local(22, 0), local(1, 0));

    expect(foodDayDate(picked.getTime(), null)).toEqual(local(22, 0));
  });

  it('is the plain combination when the day starts at midnight', () => {
    expect(foodDayDateTime(local(22, 0), local(1, 0))).toEqual(local(22, 0));
  });
});
