import { describe, expect, it } from 'vitest';

import { dayAt, instantAt, offsetMinutesAt, timeAt } from '../src/calendarDay';

const AMSTERDAM = 'Europe/Amsterdam';

describe('offsetMinutesAt', () => {
  it.each([
    [AMSTERDAM, '2026-01-15T12:00:00Z', 60],
    [AMSTERDAM, '2026-07-15T12:00:00Z', 120],
    ['America/New_York', '2026-01-15T12:00:00Z', -300],
    ['America/New_York', '2026-07-15T12:00:00Z', -240],
    ['Asia/Kolkata', '2026-01-15T12:00:00Z', 330],
    ['UTC', '2026-07-15T12:00:00Z', 0],
  ])('reads the offset of %s at %s', (timeZone, iso, minutes) => {
    expect(offsetMinutesAt(timeZone, Date.parse(iso))).toBe(minutes);
  });
});

describe('dayAt and timeAt', () => {
  it.each([
    [AMSTERDAM, '2026-01-15T23:30:00Z', '2026-01-16', '00:30'],
    [AMSTERDAM, '2026-07-15T23:30:00Z', '2026-07-16', '01:30'],
    ['America/New_York', '2026-01-15T03:30:00Z', '2026-01-14', '22:30'],
    ['Asia/Kolkata', '2026-01-15T20:00:00Z', '2026-01-16', '01:30'],
    ['UTC', '2026-01-15T23:30:00Z', '2026-01-15', '23:30'],
  ])('uses the local calendar of %s at %s', (timeZone, iso, day, time) => {
    expect(dayAt(timeZone, Date.parse(iso))).toBe(day);
    expect(timeAt(timeZone, Date.parse(iso))).toBe(time);
  });
});

describe('instantAt', () => {
  it.each([
    [AMSTERDAM, '2026-01-15', '00:00', '2026-01-14T23:00:00Z'],
    [AMSTERDAM, '2026-07-15', '23:59', '2026-07-15T21:59:00Z'],
    ['America/New_York', '2026-01-15', '22:30', '2026-01-16T03:30:00Z'],
    ['Asia/Kolkata', '2026-01-15', '01:00', '2026-01-14T19:30:00Z'],
    ['UTC', '2026-01-15', '12:00', '2026-01-15T12:00:00Z'],
    [AMSTERDAM, '2026-03-29', '00:00', '2026-03-28T23:00:00Z'],
    [AMSTERDAM, '2026-03-29', '01:59', '2026-03-29T00:59:00Z'],
    [AMSTERDAM, '2026-03-29', '03:00', '2026-03-29T01:00:00Z'],
    [AMSTERDAM, '2026-03-29', '23:59', '2026-03-29T21:59:00Z'],
    [AMSTERDAM, '2026-10-25', '00:00', '2026-10-24T22:00:00Z'],
    [AMSTERDAM, '2026-10-25', '03:00', '2026-10-25T02:00:00Z'],
    [AMSTERDAM, '2026-10-25', '23:59', '2026-10-25T22:59:00Z'],
  ])('turns %s %s %s into an instant that reads back', (timeZone, day, time, iso) => {
    const instant = instantAt(timeZone, day, time);

    expect(instant).toBe(Date.parse(iso));
    expect(dayAt(timeZone, instant)).toBe(day);
    expect(timeAt(timeZone, instant)).toBe(time);
  });

  it('keeps a time skipped by the spring change on that day', () => {
    const instant = instantAt(AMSTERDAM, '2026-03-29', '02:30');

    expect(dayAt(AMSTERDAM, instant)).toBe('2026-03-29');
  });

  it('keeps a time repeated by the autumn change on that day and at that time', () => {
    const instant = instantAt(AMSTERDAM, '2026-10-25', '02:30');

    expect(dayAt(AMSTERDAM, instant)).toBe('2026-10-25');
    expect(timeAt(AMSTERDAM, instant)).toBe('02:30');
  });
});
