import { addDays } from 'date-fns';
import { enUS } from 'date-fns/locale';

import {
  consumedDateTimeOnDay,
  formatLocalCalendarDayDdMm,
  formatLocalCalendarDayIso,
  formatLocalCalendarDayMmDdYyyy,
  formatLocalCalendarMonthDayNumericIntl,
  formatLocalCalendarMonthKey,
  formatLocalMonthYearLongFromMonthKey,
  getLocalCalendarYear,
  isSameLocalCalendarDay,
  localCalendarDayDate,
  localCalendarDayDateFromDayKeyMs,
  localCalendarDayFromParam,
  localCalendarDayPlusDays,
  localCalendarWeekIndexSince,
  localDayClosedRangeMaxMs,
  localDayHalfOpenRange,
  localDayKeyPlusCalendarDays,
  localDayKeyPlusCalendarDaysFromNow,
  localDayStartFromUtcMs,
  localDayStartMs,
  localDayStartMsFromIsoDateOnly,
  localDayStartOfRecordedDay,
  localNextDayStartMsFromDate,
  MS_PER_SOLAR_DAY,
  parseLocalCalendarDate,
  utcDayKeyFromLocalDate,
  utcNormalizedDayKey,
  followTodayAfterRollover,
  hasTimeOfDay,
} from '@/utils/calendarDate';
import { offsetMinutesToTimezone } from '@/utils/timezoneOffset';

describe('calendarDate', () => {
  it('parseLocalCalendarDate: yyyy-MM-dd matches local start of that calendar day', () => {
    const iso = '2026-06-15';
    expect(parseLocalCalendarDate(iso).getTime()).toBe(
      localDayStartMs(new Date(2026, 5, 15, 12, 0, 0))
    );
    expect(localDayStartMsFromIsoDateOnly(iso)).toBe(localDayStartMs(parseLocalCalendarDate(iso)));
  });

  it('localDayStartMs: same calendar day yields same value', () => {
    const base = new Date(2026, 2, 15, 14, 30, 0);
    const morning = new Date(2026, 2, 15, 8, 0, 0);
    expect(localDayStartMs(base)).toBe(localDayStartMs(morning));
  });

  it('localCalendarDayDate matches localDayStartMs as Date', () => {
    const withTime = new Date(2026, 4, 20, 15, 45, 30);
    const normalized = localCalendarDayDate(withTime);
    expect(normalized.getTime()).toBe(localDayStartMs(withTime));
    expect(normalized.getHours()).toBe(0);
    expect(normalized.getMinutes()).toBe(0);
  });

  it('localCalendarDayDateFromDayKeyMs matches localCalendarDayDate(new Date(ms))', () => {
    const key = localDayStartMs(new Date(2026, 3, 8, 18, 0, 0));
    expect(localCalendarDayDateFromDayKeyMs(key).getTime()).toBe(
      localCalendarDayDate(new Date(key)).getTime()
    );
  });

  it('MS_PER_SOLAR_DAY is 24h in ms', () => {
    expect(MS_PER_SOLAR_DAY).toBe(86_400_000);
  });

  it('localDayStartFromUtcMs normalizes instants to local day start', () => {
    const noon = new Date(2026, 5, 1, 12, 0, 0).getTime();
    const start = new Date(2026, 5, 1, 0, 0, 0).getTime();
    expect(localDayStartFromUtcMs(noon)).toBe(start);
  });

  it('localDayHalfOpenRange: start < nextStart and next is next calendar day', () => {
    const d = new Date(2026, 0, 10, 12, 0, 0);
    const { start, nextStart } = localDayHalfOpenRange(d);
    expect(start).toBeLessThan(nextStart);
    expect(nextStart).toBe(localDayStartMs(addDays(d, 1)));
  });

  it('localNextDayStartMsFromDate matches addDays(startOfDay)', () => {
    const d = new Date(2026, 0, 10, 23, 59, 59);
    expect(localNextDayStartMsFromDate(d)).toBe(localDayStartMs(addDays(d, 1)));
  });

  it('localDayClosedRangeMaxMs is nextStart - 1', () => {
    const d = new Date(2026, 0, 10, 0, 0, 0);
    const { nextStart } = localDayHalfOpenRange(d);
    expect(localDayClosedRangeMaxMs(d)).toBe(nextStart - 1);
  });

  it('localDayKeyPlusCalendarDays moves by calendar days, not fixed 24h blocks', () => {
    const day = localDayStartMs(new Date(2026, 2, 15, 12, 0, 0));
    expect(localDayKeyPlusCalendarDays(day, -7)).toBe(
      localDayStartMs(new Date(2026, 2, 8, 0, 0, 0))
    );
    expect(localDayKeyPlusCalendarDays(day, 1)).toBe(
      localDayStartMs(new Date(2026, 2, 16, 0, 0, 0))
    );
  });

  it('localDayKeyPlusCalendarDaysFromNow matches today start + delta', () => {
    const now = new Date();
    expect(localDayKeyPlusCalendarDaysFromNow(90)).toBe(
      localDayKeyPlusCalendarDays(localDayStartMs(now), 90)
    );
  });

  it('isSameLocalCalendarDay matches same local day for Date and ms', () => {
    const noon = new Date(2026, 5, 10, 15, 30, 0);
    const evening = new Date(2026, 5, 10, 22, 0, 0);
    expect(isSameLocalCalendarDay(noon, evening)).toBe(true);
    expect(isSameLocalCalendarDay(noon.getTime(), evening.getTime())).toBe(true);
    expect(isSameLocalCalendarDay(noon, new Date(2026, 5, 11, 1, 0, 0))).toBe(false);
  });

  it('formatLocalCalendarDayIso: yyyy-MM-dd in local calendar', () => {
    expect(formatLocalCalendarDayIso(new Date(2026, 6, 3, 15, 0, 0))).toBe('2026-07-03');
  });

  it('getLocalCalendarYear matches local calendar', () => {
    expect(getLocalCalendarYear(new Date(2026, 0, 15))).toBe(2026);
  });

  it('formatLocalCalendarMonthKey: yyyy-MM', () => {
    expect(formatLocalCalendarMonthKey(new Date(2026, 2, 8, 12, 0, 0))).toBe('2026-03');
  });

  it('formatLocalMonthYearLongFromMonthKey uses local first of month', () => {
    expect(formatLocalMonthYearLongFromMonthKey('2026-03', enUS)).toMatch(/March 2026/);
  });

  it('formatLocalCalendarDayMmDdYyyy: accepts Date or day-key ms', () => {
    const d = new Date(2026, 6, 3, 15, 0, 0);
    expect(formatLocalCalendarDayMmDdYyyy(d)).toBe('07/03/2026');
    expect(formatLocalCalendarDayMmDdYyyy(localDayStartMs(d))).toBe('07/03/2026');
  });

  it('formatLocalCalendarMonthDayNumericIntl follows locale order', () => {
    const d = new Date(2026, 6, 3, 15, 0, 0);
    expect(formatLocalCalendarMonthDayNumericIntl(d, 'en-US')).toMatch(/7\/3/);
    expect(formatLocalCalendarMonthDayNumericIntl(d, 'de-DE')).toMatch(/3\.7/);
  });

  it('formatLocalCalendarDayDdMm: en-US-style month/day (legacy alias)', () => {
    const d = new Date(2026, 6, 3, 15, 0, 0);
    expect(formatLocalCalendarDayDdMm(d)).toBe(formatLocalCalendarMonthDayNumericIntl(d, 'en-US'));
    expect(formatLocalCalendarDayDdMm(localDayStartMs(d))).toBe(
      formatLocalCalendarMonthDayNumericIntl(d, 'en-US')
    );
  });

  it('localCalendarWeekIndexSince: rolling 7-calendar-day buckets from range start', () => {
    const start = localDayStartMs(new Date(2026, 0, 1, 12, 0, 0));
    expect(localCalendarWeekIndexSince(localDayStartMs(new Date(2026, 0, 1, 8, 0, 0)), start)).toBe(
      0
    );
    expect(localCalendarWeekIndexSince(localDayStartMs(new Date(2026, 0, 8, 0, 0, 0)), start)).toBe(
      1
    );
    expect(
      localCalendarWeekIndexSince(localDayStartMs(new Date(2026, 0, 7, 23, 0, 0)), start)
    ).toBe(0);
  });

  it('localCalendarDayPlusDays matches addDays + local start', () => {
    const d = new Date(2026, 0, 15, 22, 0, 0);
    expect(localCalendarDayPlusDays(d, -1).getTime()).toBe(
      localDayStartMs(new Date(2026, 0, 14, 12, 0, 0))
    );
    expect(localCalendarDayPlusDays(d, 1).getTime()).toBe(
      localDayStartMs(new Date(2026, 0, 16, 12, 0, 0))
    );
  });
});

describe('fasting-day timezone round-trip', () => {
  const days = [
    new Date(2026, 0, 15),
    new Date(2026, 6, 8),
    new Date(2026, 2, 29),
    new Date(2026, 9, 25),
  ];

  it.each(days)('stored (date, timezone) resolves to the picked calendar day (%s)', (day) => {
    const selected = localCalendarDayDate(day);
    const stamp = consumedDateTimeOnDay(selected);
    expect(utcNormalizedDayKey(stamp.timestamp, stamp.timezone)).toBe(
      utcDayKeyFromLocalDate(selected)
    );
  });

  it('is independent of the time-of-day captured when marking', () => {
    const selected = localCalendarDayDate(new Date(2026, 6, 8));
    const expected = utcDayKeyFromLocalDate(selected);
    for (const hour of [0, 6, 12, 20, 23]) {
      const stamp = consumedDateTimeOnDay(selected, new Date(2026, 6, 8, hour, 30, 0));
      expect(utcNormalizedDayKey(stamp.timestamp, stamp.timezone)).toBe(expected);
    }
  });
});

describe('localCalendarDayFromParam', () => {
  it('opens on the requested local calendar day', () => {
    const day = localCalendarDayFromParam('2026-03-08');
    expect(formatLocalCalendarDayIso(day)).toBe('2026-03-08');
    expect(day.getHours()).toBe(0);
    expect(formatLocalCalendarDayIso(localCalendarDayFromParam(['2026-03-09', 'x']))).toBe(
      '2026-03-09'
    );
  });

  it('falls back to today for a missing or malformed parameter, never an Invalid Date', () => {
    const today = formatLocalCalendarDayIso(new Date());
    for (const param of [undefined, '', 'yesterday', '2026-02-30', '2026-13-01', '26-03-08']) {
      expect(formatLocalCalendarDayIso(localCalendarDayFromParam(param))).toBe(today);
    }
  });
});

describe('followTodayAfterRollover', () => {
  const yesterday = new Date(2026, 10, 18).getTime();
  const today = new Date(2026, 10, 19).getTime();
  const lastWeek = new Date(2026, 10, 12).getTime();

  it('moves a screen that was showing today to the new today', () => {
    expect(followTodayAfterRollover(yesterday, yesterday, today)?.getTime()).toBe(today);
  });

  it('keeps a day the person picked on purpose', () => {
    expect(followTodayAfterRollover(lastWeek, yesterday, today)).toBeNull();
  });

  it('does nothing while the day has not changed', () => {
    expect(followTodayAfterRollover(today, today, today)).toBeNull();
  });
});

describe('hasTimeOfDay', () => {
  it('is false for a day saved at device-local midnight', () => {
    expect(hasTimeOfDay(new Date(2026, 7, 12).getTime())).toBe(false);
  });

  it('is false when the record timezone reads midnight', () => {
    expect(hasTimeOfDay(Date.UTC(2026, 7, 11, 22, 0), '+02:00')).toBe(false);
  });

  it('uses the record timezone when the timestamp is midnight on the device', () => {
    const deviceMidnight = new Date(2026, 7, 12).getTime();
    const offsetMinutes = -new Date(deviceMidnight).getTimezoneOffset();
    const recordOffset = offsetMinutes >= 0 ? '-12:00' : '+14:00';

    expect(hasTimeOfDay(deviceMidnight, recordOffset)).toBe(true);
  });

  it('keeps record-timezone midnight date-only when the device sees another time', () => {
    const deviceMidnight = new Date(2026, 7, 12).getTime();
    const localOffsetMinutes = -new Date(deviceMidnight).getTimezoneOffset();
    const recordOffsetMinutes =
      localOffsetMinutes >= 0 ? localOffsetMinutes - 60 : localOffsetMinutes + 60;
    const sign = recordOffsetMinutes >= 0 ? '+' : '-';
    const absOffset = Math.abs(recordOffsetMinutes);
    const recordOffset = `${sign}${String(Math.floor(absOffset / 60)).padStart(2, '0')}:${String(absOffset % 60).padStart(2, '0')}`;
    const timestamp = Date.UTC(2026, 7, 12) - recordOffsetMinutes * 60_000;

    expect(hasTimeOfDay(timestamp, recordOffset)).toBe(false);
  });

  it.each([-60, 60])(
    'is false for device midnight stamped %i minutes off, as a date saved across a DST change is',
    (shiftMinutes) => {
      const deviceMidnight = new Date(2026, 7, 12).getTime();
      const deviceOffset = -new Date(deviceMidnight).getTimezoneOffset();

      expect(
        hasTimeOfDay(deviceMidnight, offsetMinutesToTimezone(deviceOffset + shiftMinutes))
      ).toBe(false);
    }
  );

  it('is true for device midnight stamped further off than a DST change', () => {
    const deviceMidnight = new Date(2026, 7, 12).getTime();
    const deviceOffset = -new Date(deviceMidnight).getTimezoneOffset();

    expect(hasTimeOfDay(deviceMidnight, offsetMinutesToTimezone(deviceOffset + 90))).toBe(true);
  });

  it('is true for a reading with a real time', () => {
    expect(hasTimeOfDay(new Date(2026, 7, 12, 9, 5).getTime())).toBe(true);
    expect(hasTimeOfDay(Date.UTC(2026, 7, 12, 10, 3), '+02:00')).toBe(true);
  });

  describe('localDayStartOfRecordedDay', () => {
    const recordedMidnight = (offsetMinutes: number) =>
      Date.UTC(2026, 11, 17) - offsetMinutes * 60000;

    it("returns this timezone's midnight of the calendar day the record was made on", () => {
      const expected = new Date(2026, 11, 17).getTime();

      expect(localDayStartOfRecordedDay(recordedMidnight(-600), '-10:00')).toBe(expected);
      expect(localDayStartOfRecordedDay(recordedMidnight(60), '+01:00')).toBe(expected);
      expect(localDayStartOfRecordedDay(recordedMidnight(840), '+14:00')).toBe(expected);
    });

    it('survives a stamped offset that is an hour off because of daylight saving', () => {
      const expected = new Date(2026, 9, 22).getTime();

      expect(localDayStartOfRecordedDay(Date.UTC(2026, 9, 22) - 120 * 60000, '+01:00')).toBe(
        expected
      );
      expect(localDayStartOfRecordedDay(Date.UTC(2026, 9, 22) - 60 * 60000, '+02:00')).toBe(
        expected
      );
    });

    it('is the identity for a day already anchored in this timezone', () => {
      const midnight = new Date(2026, 5, 3).getTime();

      expect(
        localDayStartOfRecordedDay(
          midnight,
          offsetMinutesToTimezone(-new Date(midnight).getTimezoneOffset())
        )
      ).toBe(midnight);
    });

    it('leaves a record with no readable timezone as stored', () => {
      expect(localDayStartOfRecordedDay(1_800_000_000_000, '')).toBe(1_800_000_000_000);
      expect(localDayStartOfRecordedDay(1_800_000_000_000, undefined)).toBe(1_800_000_000_000);
      expect(localDayStartOfRecordedDay(1_800_000_000_000, 'Europe/Amsterdam')).toBe(
        1_800_000_000_000
      );
    });
  });
});
