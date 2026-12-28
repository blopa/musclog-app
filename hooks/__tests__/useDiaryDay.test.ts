/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import { useDiaryDay } from '@/hooks/useDiaryDay';
import { useLocalToday } from '@/hooks/useLocalToday';
import { formatLocalCalendarDayIso, localDayStartMs } from '@/utils/calendarDate';

jest.mock('@/hooks/useLocalToday', () => ({ useLocalToday: jest.fn() }));

const mockUseLocalToday = useLocalToday as jest.Mock;

const JAN_5 = new Date(2026, 0, 5);
const JAN_6 = new Date(2026, 0, 6);
const JAN_2 = new Date(2026, 0, 2);

function setToday(date: Date) {
  jest.setSystemTime(date);
  mockUseLocalToday.mockReturnValue(localDayStartMs(date));
}

type Props = { dateParam: string | undefined; addFoodKey: string | undefined };

function renderDiaryDay(initial: Props) {
  return renderHook((props: Props) => useDiaryDay(props), { initialProps: initial });
}

describe('useDiaryDay', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    setToday(JAN_5);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('starts on the day in the date param', () => {
    const { result } = renderDiaryDay({ dateParam: '2026-03-10', addFoodKey: undefined });

    expect(formatLocalCalendarDayIso(result.current[0])).toBe('2026-03-10');
  });

  it('starts on today without a date param', () => {
    const { result } = renderDiaryDay({ dateParam: undefined, addFoodKey: undefined });

    expect(formatLocalCalendarDayIso(result.current[0])).toBe('2026-01-05');
  });

  it('moves to a new date param', () => {
    const { result, rerender } = renderDiaryDay({
      dateParam: '2026-03-10',
      addFoodKey: undefined,
    });

    rerender({ dateParam: '2026-03-12', addFoodKey: undefined });

    expect(formatLocalCalendarDayIso(result.current[0])).toBe('2026-03-12');
  });

  it('keeps a manual pick across rerenders', () => {
    const { result, rerender } = renderDiaryDay({ dateParam: undefined, addFoodKey: undefined });

    act(() => result.current[1](JAN_2));
    rerender({ dateParam: undefined, addFoodKey: undefined });

    expect(formatLocalCalendarDayIso(result.current[0])).toBe('2026-01-02');
  });

  it('resets to today when a new addFood key arrives', () => {
    const { result, rerender } = renderDiaryDay({ dateParam: undefined, addFoodKey: undefined });

    act(() => result.current[1](JAN_2));
    rerender({ dateParam: undefined, addFoodKey: 'open-1' });

    expect(formatLocalCalendarDayIso(result.current[0])).toBe('2026-01-05');
  });

  it('does not reset a manual pick for the same addFood key', () => {
    const { result, rerender } = renderDiaryDay({ dateParam: undefined, addFoodKey: 'open-1' });

    act(() => result.current[1](JAN_2));
    rerender({ dateParam: undefined, addFoodKey: 'open-1' });

    expect(formatLocalCalendarDayIso(result.current[0])).toBe('2026-01-02');
  });

  it('follows midnight when the diary was showing today', () => {
    const { result, rerender } = renderDiaryDay({ dateParam: undefined, addFoodKey: undefined });

    setToday(JAN_6);
    rerender({ dateParam: undefined, addFoodKey: undefined });

    expect(formatLocalCalendarDayIso(result.current[0])).toBe('2026-01-06');
  });

  it('does not follow midnight when a past day was picked', () => {
    const { result, rerender } = renderDiaryDay({ dateParam: undefined, addFoodKey: undefined });

    act(() => result.current[1](JAN_2));
    setToday(JAN_6);
    rerender({ dateParam: undefined, addFoodKey: undefined });

    expect(formatLocalCalendarDayIso(result.current[0])).toBe('2026-01-02');
  });
});
