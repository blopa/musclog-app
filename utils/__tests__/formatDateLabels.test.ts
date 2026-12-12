import { de, enUS } from 'date-fns/locale';
import type { TFunction } from 'i18next';

import {
  formatDateRangeLabel,
  formatMetricEntryDate,
  formatMonthDay,
  formatRelativeDay,
} from '@/utils/formatDateLabels';

const t = ((key: string) => key) as unknown as TFunction;

describe('formatDateRangeLabel', () => {
  it('writes both ends day-first in German', () => {
    expect(formatDateRangeLabel(new Date(2025, 11, 1), new Date(2026, 0, 7), de)).toBe(
      '1. Dez. 2025 - 7. Jan. 2026'
    );
  });

  it('shows one label when both ends are the same calendar day', () => {
    expect(formatDateRangeLabel(new Date(2026, 2, 14), new Date(2026, 2, 14), de)).toBe(
      '14. März 2026'
    );
  });

  it('keeps a range when the same month and day fall in different years', () => {
    expect(formatDateRangeLabel(new Date(2025, 2, 14), new Date(2026, 2, 14), de)).toBe(
      '14. März 2025 - 14. März 2026'
    );
  });

  it('keeps US order in English', () => {
    expect(formatDateRangeLabel(new Date(2025, 11, 1), new Date(2026, 0, 7), enUS)).toBe(
      'Dec 1, 2025 - Jan 7, 2026'
    );
  });
});

describe('formatMetricEntryDate', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 7, 12, 15, 0));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows today with a 24-hour time in German', () => {
    expect(formatMetricEntryDate(new Date(2026, 7, 12, 9, 5).getTime(), t, de)).toBe(
      'bodyMetrics.dateFormats.today, 09:05'
    );
  });

  it('shows yesterday with a 24-hour time in German', () => {
    expect(formatMetricEntryDate(new Date(2026, 7, 11, 9, 5).getTime(), t, de)).toBe(
      'bodyMetrics.dateFormats.yesterday, 09:05'
    );
  });

  it('shows an earlier day of this week as a short weekday with a 24-hour time in German', () => {
    expect(formatMetricEntryDate(new Date(2026, 7, 10, 9, 5).getTime(), t, de)).toBe('Mo., 09:05');
  });

  it('keeps the 24-hour time for an older day in German', () => {
    expect(formatMetricEntryDate(new Date(2026, 6, 1, 9, 5).getTime(), t, de)).toMatch(/, 09:05$/);
  });

  it('shows a 12-hour time in English', () => {
    expect(formatMetricEntryDate(new Date(2026, 7, 12, 9, 5).getTime(), t, enUS)).toBe(
      'bodyMetrics.dateFormats.today, 9:05 AM'
    );
  });

  it('shows only the day when the entry has no time of day', () => {
    const label = (day: number, month = 7) =>
      formatMetricEntryDate(new Date(2026, month, day).getTime(), t, de, false);

    expect(label(12)).toBe('bodyMetrics.dateFormats.today');
    expect(label(11)).toBe('bodyMetrics.dateFormats.yesterday');
    expect(label(10)).toBe('Mo.');
    expect(label(1, 6)).toBe('1. Juli');
  });
});

describe('formatMonthDay', () => {
  it('orders day and month the way the locale does', () => {
    const date = new Date(2026, 2, 5);

    expect(formatMonthDay(date, de)).toBe('5. März');
    expect(formatMonthDay(date, enUS)).toBe('Mar 5');
  });
});

describe('formatRelativeDay', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 7, 12, 12, 0));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const on = (month: number, day: number) => new Date(2026, month, day, 9, 5).getTime();

  it('names today, yesterday and an earlier weekday of this week', () => {
    expect(formatRelativeDay(on(7, 12), t, enUS)).toBe('common.today');
    expect(formatRelativeDay(on(7, 11), t, enUS)).toBe('common.yesterday');
    expect(formatRelativeDay(on(7, 10), t, enUS)).toBe('Monday');
  });

  it('writes an older day in the locale order, without the year', () => {
    expect(formatRelativeDay(on(2, 5), t, de)).toBe('5. März');
  });

  it('adds the year when the caller asks for a full date', () => {
    expect(formatRelativeDay(on(2, 5), t, de, 'PP')).toBe('5. März 2026');
    expect(formatRelativeDay(on(2, 5), t, de, 'P')).toBe('05.03.2026');
  });
});
