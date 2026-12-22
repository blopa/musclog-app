import { planFreshStartReminders } from '@/utils/freshStart/reminders';
import type { FreshStartState, FreshStartWindow } from '@/utils/freshStart/types';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationPreferences,
} from '@/utils/notificationPolicy';

const prefs = (patch: Partial<NotificationPreferences> = {}): NotificationPreferences => ({
  ...DEFAULT_NOTIFICATION_PREFERENCES,
  ...patch,
});

const WINDOW: FreshStartWindow = {
  seasonYear: 2026,
  start: new Date(2026, 11, 26),
  offerLastDay: new Date(2027, 0, 4),
  joinedLastDay: new Date(2027, 0, 18),
  phase: 'joinedOnly',
};

const joined = (patch: Partial<FreshStartState> = {}): FreshStartState => ({
  seasonYear: 2026,
  status: 'joined',
  joinedAt: new Date(2026, 11, 28, 9).getTime(),
  training: { perWeek: 3, weekdays: [0, 2, 4], time: '18:30', remind: true },
  food: null,
  ...patch,
});

const SUNDAY_3_JAN = new Date(2027, 0, 3, 10, 0, 0);

const plan = (patch: Partial<Parameters<typeof planFreshStartReminders>[0]> = {}) =>
  planFreshStartReminders({
    now: SUNDAY_3_JAN,
    state: joined(),
    window: WINDOW,
    prefs: prefs(),
    trainedToday: false,
    ...patch,
  });

const at = (month: number, day: number, hours: number, minutes: number) =>
  new Date(2027, month, day, hours, minutes);

describe('planFreshStartReminders', () => {
  it('returns nothing unless the person has joined', () => {
    expect(plan({ state: joined({ status: 'dismissed' }) })).toEqual([]);
    expect(plan({ state: joined({ status: 'none' }) })).toEqual([]);
  });

  it('returns nothing when reminders are off', () => {
    const state = joined({
      training: { perWeek: 3, weekdays: [0, 2, 4], time: '18:30', remind: false },
    });
    expect(plan({ state })).toEqual([]);
  });

  it('returns nothing without weekdays or a training plan', () => {
    const noWeekdays = joined({
      training: { perWeek: 0, weekdays: [], time: '18:30', remind: true },
    });
    expect(plan({ state: noWeekdays })).toEqual([]);
    expect(plan({ state: joined({ training: null }) })).toEqual([]);
  });

  it('returns nothing without a joined date', () => {
    expect(plan({ state: joined({ joinedAt: null }) })).toEqual([]);
  });

  it('returns nothing without a window or for another season', () => {
    expect(plan({ window: null })).toEqual([]);
    expect(plan({ window: { ...WINDOW, seasonYear: 2025 } })).toEqual([]);
  });

  it('fires on the chosen weekdays at the chosen time within seven days', () => {
    expect(plan()).toEqual([at(0, 4, 18, 30), at(0, 6, 18, 30), at(0, 8, 18, 30)]);
  });

  it('skips today when already trained and keeps it when not', () => {
    const monday = new Date(2027, 0, 4, 9, 0, 0);
    expect(plan({ now: monday, trainedToday: false })[0]).toEqual(at(0, 4, 18, 30));
    expect(plan({ now: monday, trainedToday: true })).not.toContainEqual(at(0, 4, 18, 30));
  });

  it('skips a reminder time already past today', () => {
    const lateMonday = new Date(2027, 0, 4, 19, 0, 0);
    expect(plan({ now: lateMonday })).toEqual([at(0, 6, 18, 30), at(0, 8, 18, 30)]);
  });

  it('skips days before the joined day', () => {
    const result = plan({
      now: new Date(2026, 11, 26, 8, 0, 0),
      state: joined({
        joinedAt: new Date(2026, 11, 28, 9).getTime(),
        training: { perWeek: 1, weekdays: [5], time: '18:30', remind: true },
      }),
      horizonDays: 14,
    });
    expect(result).toEqual([new Date(2027, 0, 2, 18, 30)]);
  });

  it('skips days after the last joined day and keeps that day itself', () => {
    const result = plan({
      now: new Date(2027, 0, 17, 8, 0, 0),
      state: joined({
        training: { perWeek: 7, weekdays: [0, 1, 2, 3, 4, 5, 6], time: '18:30', remind: true },
      }),
      horizonDays: 4,
    });
    expect(result).toEqual([at(0, 17, 18, 30), at(0, 18, 18, 30)]);
  });

  it('suppresses a date inside quiet hours', () => {
    const result = plan({
      prefs: prefs({ quietHoursEnabled: true, quietStart: '18:00', quietEnd: '19:00' }),
    });
    expect(result).toEqual([]);
  });

  it('suppresses dates while paused', () => {
    const pausedUntil = new Date(2027, 0, 5, 0, 0).getTime();
    expect(plan({ prefs: prefs({ pausedUntil }) })).toEqual([at(0, 6, 18, 30), at(0, 8, 18, 30)]);
  });

  it('returns dates in ascending order', () => {
    const times = plan({ horizonDays: 14 }).map((d) => d.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times.length).toBeGreaterThan(1);
  });

  it('honours a horizonDays override', () => {
    expect(plan({ horizonDays: 2 })).toEqual([at(0, 4, 18, 30)]);
  });
});
