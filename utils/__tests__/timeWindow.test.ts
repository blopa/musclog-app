import { isInAnyTimeWindow, isInTimeWindow, type TimeWindow } from '@/utils/timeWindow';

const WINDOW: TimeWindow = { from: 100, until: 200 };

describe('timeWindow', () => {
  it('contains a time inside the window', () => {
    expect(isInTimeWindow(WINDOW, 150)).toBe(true);
  });

  it('includes the from edge', () => {
    expect(isInTimeWindow(WINDOW, 100)).toBe(true);
  });

  it('excludes the until edge', () => {
    expect(isInTimeWindow(WINDOW, 200)).toBe(false);
  });

  it('excludes a time before the window', () => {
    expect(isInTimeWindow(WINDOW, 99)).toBe(false);
  });

  it('is false for no windows', () => {
    expect(isInAnyTimeWindow([], 150)).toBe(false);
  });

  it('is true when one window contains the time', () => {
    expect(isInAnyTimeWindow([{ from: 0, until: 10 }, WINDOW], 150)).toBe(true);
  });
});
