import { isTimezoneOffset, offsetMinutesToTimezone } from '@/utils/timezoneOffset';

describe('offsetMinutesToTimezone', () => {
  it('formats UTC as +00:00', () => {
    expect(offsetMinutesToTimezone(0)).toBe('+00:00');
  });

  it('formats positive (east of UTC) offsets with a + sign', () => {
    expect(offsetMinutesToTimezone(60)).toBe('+01:00');
    expect(offsetMinutesToTimezone(330)).toBe('+05:30');
    expect(offsetMinutesToTimezone(840)).toBe('+14:00');
  });

  it('formats negative (west of UTC) offsets with a - sign', () => {
    expect(offsetMinutesToTimezone(-300)).toBe('-05:00');
    expect(offsetMinutesToTimezone(-210)).toBe('-03:30');
    expect(offsetMinutesToTimezone(-720)).toBe('-12:00');
  });

  it('zero-pads single-digit hours and minutes', () => {
    expect(offsetMinutesToTimezone(5)).toBe('+00:05');
    expect(offsetMinutesToTimezone(-5)).toBe('-00:05');
  });

  it('truncates fractional minutes toward zero', () => {
    expect(offsetMinutesToTimezone(90.9)).toBe('+01:30');
    expect(offsetMinutesToTimezone(-90.9)).toBe('-01:30');
  });

  it('always round-trips to a valid offset string', () => {
    for (let m = -14 * 60; m <= 14 * 60; m += 15) {
      expect(isTimezoneOffset(offsetMinutesToTimezone(m))).toBe(true);
    }
  });
});

describe('isTimezoneOffset', () => {
  it('accepts canonical ±HH:MM strings', () => {
    expect(isTimezoneOffset('+00:00')).toBe(true);
    expect(isTimezoneOffset('-05:00')).toBe(true);
    expect(isTimezoneOffset('+05:30')).toBe(true);
  });

  it('rejects IANA zone names and bare labels', () => {
    expect(isTimezoneOffset('America/New_York')).toBe(false);
    expect(isTimezoneOffset('UTC')).toBe(false);
    expect(isTimezoneOffset('GMT')).toBe(false);
  });

  it('rejects malformed offsets', () => {
    expect(isTimezoneOffset('')).toBe(false);
    expect(isTimezoneOffset('+5:00')).toBe(false);
    expect(isTimezoneOffset('05:00')).toBe(false);
    expect(isTimezoneOffset('-05:00:00')).toBe(false);
    expect(isTimezoneOffset('+0500')).toBe(false);
  });
});
