import {
  DEFAULT_HISTORY_PERIOD,
  HISTORY_PERIODS,
  historyPeriodRange,
  isHistoryPeriod,
} from '@/utils/historyPeriod';

describe('historyPeriodRange', () => {
  const now = new Date(2026, 11, 15, 14, 30);

  it('offers every period ending with all time and starts on the shortest', () => {
    expect(HISTORY_PERIODS).toEqual(['30D', '3M', '6M', '1Y', 'ALL']);
    expect(DEFAULT_HISTORY_PERIOD).toBe('30D');
  });

  it('starts each window at local midnight and ends at the close of today', () => {
    const endOfToday = new Date(2026, 11, 15, 23, 59, 59, 999).getTime();

    expect(historyPeriodRange('30D', now)).toEqual({
      startDate: new Date(2026, 10, 15).getTime(),
      endDate: endOfToday,
    });
    expect(historyPeriodRange('3M', now)).toEqual({
      startDate: new Date(2026, 8, 15).getTime(),
      endDate: endOfToday,
    });
    expect(historyPeriodRange('6M', now)).toEqual({
      startDate: new Date(2026, 5, 15).getTime(),
      endDate: endOfToday,
    });
    expect(historyPeriodRange('1Y', now)).toEqual({
      startDate: new Date(2025, 11, 15).getTime(),
      endDate: endOfToday,
    });
  });

  it('has no range for all time, so nothing is cut off', () => {
    expect(historyPeriodRange('ALL', now)).toBeUndefined();
  });

  it('keeps an entry from this morning inside the window a long-open screen computed earlier', () => {
    const morning = new Date(2026, 11, 15, 8, 0);
    const range = historyPeriodRange('30D', morning);

    expect(range).toBeDefined();
    expect(new Date(2026, 11, 15, 22, 0).getTime()).toBeLessThanOrEqual(range!.endDate);
  });
});

describe('isHistoryPeriod', () => {
  it('accepts the offered periods and nothing else', () => {
    for (const period of HISTORY_PERIODS) {
      expect(isHistoryPeriod(period)).toBe(true);
    }

    expect(isHistoryPeriod('2Y')).toBe(false);
    expect(isHistoryPeriod('')).toBe(false);
    expect(isHistoryPeriod('30d')).toBe(false);
  });
});
