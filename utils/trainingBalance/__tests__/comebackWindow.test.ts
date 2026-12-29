import { addDays } from 'date-fns';

import { defaultComebackState, type ComebackState } from '@/utils/comeback/comebackState';
import { comebackEffect } from '@/utils/trainingBalance/comebackWindow';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 9, 20, 12).getTime();

function stateWith(overrides: Partial<ComebackState>): ComebackState {
  return { ...defaultComebackState(), ...overrides };
}

describe('comebackEffect', () => {
  it('is inactive without a comeback', () => {
    expect(comebackEffect(defaultComebackState(), NOW)).toEqual({
      easingBackIn: false,
      window: null,
    });
  });

  it('marks an active ramp that tracks workouts as easing back in, open until now or later', () => {
    const startedAt = NOW - 3 * DAY;
    const effect = comebackEffect(stateWith({ status: 'active', track: 'both', startedAt }), NOW);

    expect(effect.easingBackIn).toBe(true);
    expect(effect.window?.from).toBe(startedAt);
    expect(effect.window?.until).toBeGreaterThan(NOW);
  });

  it('ignores a nutrition-only comeback', () => {
    const effect = comebackEffect(
      stateWith({ status: 'active', track: 'nutrition', startedAt: NOW - 3 * DAY }),
      NOW
    );

    expect(effect).toEqual({ easingBackIn: false, window: null });
  });

  it('closes an ended comeback at its end date without easing back in', () => {
    const startedAt = NOW - 30 * DAY;
    const endedAt = NOW - 5 * DAY;
    const effect = comebackEffect(stateWith({ status: 'ended', startedAt, endedAt }), NOW);

    expect(effect).toEqual({
      easingBackIn: false,
      window: { from: startedAt, until: endedAt },
    });
  });

  it('ends the window 28 calendar days after the start once a four-week ramp has graduated', () => {
    const startedAt = NOW - 60 * DAY;
    const outcomes = [1, 2, 3, 4].map((calendarWeek) => ({
      calendarWeek,
      goal: 'workouts' as const,
      done: 2,
      target: 2,
    }));
    const effect = comebackEffect(
      stateWith({
        status: 'active',
        track: 'both',
        startedAt,
        adaptive: { durationWeeks: 4, outcomes },
      }),
      NOW
    );

    expect(effect.easingBackIn).toBe(false);
    expect(effect.window).toEqual({
      from: startedAt,
      until: addDays(new Date(startedAt), 28).getTime(),
    });
  });
});
