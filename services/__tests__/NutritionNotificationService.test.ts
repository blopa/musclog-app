import * as Notifications from 'expo-notifications';

import { SETTINGS, type SettingDefinition } from '@/constants/settingDefinitions';
import { database } from '@/database';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import { settingsGetMock } from '@/database/services/__tests__/settingsGetMock';
import { NutritionNotificationService } from '@/services/NutritionNotificationService';
import { localDayStartMs } from '@/utils/calendarDate';
import { parseComebackState } from '@/utils/comeback/comebackState';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '@/utils/notificationPolicy';
import { weeklyReviewPeriod } from '@/utils/weeklyReviewPeriod';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn(),
    eq: jest.fn((value) => value),
    notEq: jest.fn((value) => value),
    or: jest.fn(),
    between: jest.fn(),
    gte: jest.fn(),
  },
}));

jest.mock('@/database/models/NutritionCheckin', () => ({ __esModule: true, default: class {} }));

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { WEEKLY: 'weekly', DATE: 'date', TIME_INTERVAL: 'timeInterval' },
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));

jest.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
    select: jest.fn((choices) => choices.ios ?? choices.default),
  },
}));

jest.mock('@/database', () => ({
  database: { get: jest.fn() },
}));

jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getCurrent: jest.fn(), getGoalForDate: jest.fn() },
}));

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { getDailyNutrients: jest.fn() },
}));

jest.mock('@/database/services/NutritionTargetService', () => ({
  NutritionTargetService: { resolve: jest.fn() },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(),
    getNotificationPreferences: jest.fn(),
  },
}));

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: {
    t: jest.fn((key: string, options?: Record<string, unknown>) =>
      options ? `${key}|${JSON.stringify(options)}` : key
    ),
  },
}));

const mockDatabase = database as jest.Mocked<typeof database>;
const mockGoalService = NutritionGoalService as jest.Mocked<typeof NutritionGoalService>;
const mockSettingsService = SettingsService as jest.Mocked<typeof SettingsService>;

function overrideSettingRead(setting: SettingDefinition<unknown>, read: () => Promise<unknown>) {
  const current = (mockSettingsService.get as jest.Mock).getMockImplementation();
  (mockSettingsService.get as jest.Mock).mockImplementation(async (requested: unknown) =>
    requested === setting ? read() : current?.(requested)
  );
}
const mockNotifications = Notifications as jest.Mocked<typeof Notifications>;

function installTables(tables: Record<string, any[]>) {
  mockDatabase.get.mockImplementation(
    (table: string) =>
      ({
        query: jest.fn().mockReturnValue({
          fetch: jest.fn().mockResolvedValue(tables[table] ?? []),
          fetchCount: jest.fn().mockResolvedValue((tables[table] ?? []).length),
        }),
      }) as any
  );
}

describe('NutritionNotificationService', () => {
  // Monday 2026-10-12 07:00 local; reviewWeekday = 1 => period.end is today 00:00, reminder at 08:00 is still upcoming
  const now = new Date(2026, 9, 12, 7, 0, 0);
  const period = weeklyReviewPeriod(now, 1);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(now);
    mockSettingsService.getNotificationPreferences.mockResolvedValue(
      DEFAULT_NOTIFICATION_PREFERENCES
    );
    mockSettingsService.get.mockImplementation(
      settingsGetMock({
        notifications: true,
        notificationsNutritionOverview: true,
        notificationsWeeklyReview: true,
        reviewWeekday: 1,
        trackingFocus: 'both',
      })
    );
    mockGoalService.getCurrent.mockResolvedValue({ id: 'goal-1', targetMode: 'daily' } as any);
    mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([]);
    mockNotifications.scheduleNotificationAsync.mockResolvedValue('scheduled');
    mockNotifications.cancelScheduledNotificationAsync.mockResolvedValue(undefined as never);
    installTables({
      workout_logs: [],
      weekly_reviews: [],
      nutrition_checkins: [],
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const scheduledWeeklyReviewDate = (): Date => {
    const call = mockNotifications.scheduleNotificationAsync.mock.calls.find(
      ([req]) => req.content?.data?.type === 'weekly-review'
    );
    expect(call).toBeDefined();
    return (call![0].trigger as { date: Date }).date;
  };

  describe('scheduleWeeklyReviewNotification', () => {
    it('schedules nothing while the comeback is paused', async () => {
      mockSettingsService.get.mockImplementation(
        settingsGetMock({
          notifications: true,
          notificationsNutritionOverview: true,
          notificationsWeeklyReview: true,
          reviewWeekday: 1,
          comebackState: {
            ...parseComebackState(null),
            status: 'active',
            startedAt: period.start,
            support: { pauses: [{ from: period.start, until: null }] },
          },
        })
      );
      installTables({ workout_logs: [], weekly_reviews: [] });

      await NutritionNotificationService.scheduleWeeklyReviewNotification();

      expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    it('moves the reminder to period.next when a user who has never trained finishes their nutrition review', async () => {
      installTables({
        workout_logs: [],
        weekly_reviews: [
          {
            id: 'rev-1',
            periodEnd: period.end,
            nutritionGoalId: 'goal-1',
            trainingReviewedAt: null,
            nutritionReviewedAt: now.getTime() - 1000,
          },
        ],
      });

      await NutritionNotificationService.scheduleWeeklyReviewNotification();

      const expected = new Date(period.next);
      expected.setHours(8, 0, 0, 0);
      expect(scheduledWeeklyReviewDate().getTime()).toBe(expected.getTime());
    });

    it('keeps the reminder on period.end when a user who has trained has not reviewed training yet', async () => {
      installTables({
        workout_logs: [{ id: 'w-1', completedAt: period.start + 3600_000 }],
        weekly_reviews: [
          {
            id: 'rev-1',
            periodEnd: period.end,
            nutritionGoalId: 'goal-1',
            trainingReviewedAt: null,
            nutritionReviewedAt: now.getTime() - 1000,
          },
        ],
      });

      await NutritionNotificationService.scheduleWeeklyReviewNotification();

      const expected = new Date(period.end);
      expected.setHours(8, 0, 0, 0);
      expect(scheduledWeeklyReviewDate().getTime()).toBe(expected.getTime());
    });

    it('with workout focus, ignores an unreviewed nutrition goal once training is reviewed', async () => {
      mockSettingsService.get.mockImplementation(
        settingsGetMock({
          notifications: true,
          notificationsNutritionOverview: true,
          notificationsWeeklyReview: true,
          reviewWeekday: 1,
          trackingFocus: 'workout',
        })
      );
      installTables({
        workout_logs: [{ id: 'w-1', completedAt: period.start + 3600_000 }],
        weekly_reviews: [
          {
            id: 'rev-1',
            periodEnd: period.end,
            nutritionGoalId: null,
            trainingReviewedAt: now.getTime() - 1000,
            nutritionReviewedAt: null,
          },
        ],
      });

      await NutritionNotificationService.scheduleWeeklyReviewNotification();

      const expected = new Date(period.next);
      expected.setHours(8, 0, 0, 0);
      expect(scheduledWeeklyReviewDate().getTime()).toBe(expected.getTime());
    });

    it('with nutrition focus, ignores past workouts once nutrition is reviewed', async () => {
      mockSettingsService.get.mockImplementation(
        settingsGetMock({
          notifications: true,
          notificationsNutritionOverview: true,
          notificationsWeeklyReview: true,
          reviewWeekday: 1,
          trackingFocus: 'nutrition',
        })
      );
      installTables({
        workout_logs: [{ id: 'w-1', completedAt: period.start + 3600_000 }],
        weekly_reviews: [
          {
            id: 'rev-1',
            periodEnd: period.end,
            nutritionGoalId: 'goal-1',
            trainingReviewedAt: null,
            nutritionReviewedAt: now.getTime() - 1000,
          },
        ],
      });

      await NutritionNotificationService.scheduleWeeklyReviewNotification();

      const expected = new Date(period.next);
      expected.setHours(8, 0, 0, 0);
      expect(scheduledWeeklyReviewDate().getTime()).toBe(expected.getTime());
    });

    it('moves to period.next when neither half counts under the active focus', async () => {
      mockSettingsService.get.mockImplementation(
        settingsGetMock({
          notifications: true,
          notificationsNutritionOverview: true,
          notificationsWeeklyReview: true,
          reviewWeekday: 1,
          trackingFocus: 'workout',
        })
      );
      installTables({
        workout_logs: [],
        weekly_reviews: [],
      });

      await NutritionNotificationService.scheduleWeeklyReviewNotification();

      const expected = new Date(period.next);
      expected.setHours(8, 0, 0, 0);
      expect(scheduledWeeklyReviewDate().getTime()).toBe(expected.getTime());
    });
  });

  describe('scheduleCheckinNotifications', () => {
    const tomorrow = new Date(2026, 9, 13, 0, 0, 0);

    it('with workout focus, cancels existing check-ins, skips scheduling new ones, and still schedules weekly review', async () => {
      mockSettingsService.get.mockImplementation(
        settingsGetMock({
          notifications: true,
          notificationsNutritionOverview: true,
          notificationsWeeklyReview: true,
          reviewWeekday: 1,
          trackingFocus: 'workout',
        })
      );
      mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([
        { identifier: 'old-checkin', content: { data: { type: 'nutrition-checkin' } } },
      ] as any);
      installTables({
        workout_logs: [],
        weekly_reviews: [],
        nutrition_checkins: [
          { id: 'c-1', checkinDate: tomorrow.getTime(), nutritionGoalId: 'goal-1' },
        ],
      });

      const weeklySpy = jest.spyOn(
        NutritionNotificationService,
        'scheduleWeeklyReviewNotification'
      );

      await NutritionNotificationService.scheduleCheckinNotifications({ focus: 'workout' });

      expect(weeklySpy).toHaveBeenCalledWith({ focus: 'workout' });
      expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
        'old-checkin'
      );
      const scheduledTypes = mockNotifications.scheduleNotificationAsync.mock.calls.map(
        ([req]) => req.content?.data?.type
      );
      expect(scheduledTypes).not.toContain('nutrition-checkin');
      expect(scheduledTypes).toContain('weekly-review');

      weeklySpy.mockRestore();
    });

    it('with nutrition focus, schedules pending check-ins and passes focus to weekly review', async () => {
      mockSettingsService.get.mockImplementation(
        settingsGetMock({
          notifications: true,
          notificationsNutritionOverview: true,
          notificationsWeeklyReview: true,
          reviewWeekday: 1,
          trackingFocus: 'nutrition',
        })
      );
      installTables({
        workout_logs: [],
        weekly_reviews: [],
        nutrition_checkins: [
          { id: 'c-1', checkinDate: tomorrow.getTime(), nutritionGoalId: 'goal-1' },
        ],
      });

      const weeklySpy = jest.spyOn(
        NutritionNotificationService,
        'scheduleWeeklyReviewNotification'
      );

      await NutritionNotificationService.scheduleCheckinNotifications({ focus: 'nutrition' });

      expect(weeklySpy).toHaveBeenCalledWith({ focus: 'nutrition' });
      const scheduledTypes = mockNotifications.scheduleNotificationAsync.mock.calls.map(
        ([req]) => req.content?.data?.type
      );
      expect(scheduledTypes).toContain('nutrition-checkin');
      expect(scheduledTypes).toContain('weekly-review');

      weeklySpy.mockRestore();
    });

    it('sends no check-in reminder while the Weekly Review reminder is off', async () => {
      mockSettingsService.get.mockImplementation(
        settingsGetMock({
          notifications: true,
          notificationsNutritionOverview: true,
          notificationsWeeklyReview: false,
          reviewWeekday: 1,
          trackingFocus: 'nutrition',
        })
      );
      installTables({
        workout_logs: [],
        weekly_reviews: [],
        nutrition_checkins: [
          { id: 'c-1', checkinDate: tomorrow.getTime(), nutritionGoalId: 'goal-1' },
        ],
      });

      await NutritionNotificationService.scheduleCheckinNotifications({ focus: 'nutrition' });

      expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    it('reads trackingFocus from settings when options.focus is omitted and skips check-ins on workout focus', async () => {
      mockSettingsService.get.mockImplementation(
        settingsGetMock({
          notifications: true,
          notificationsNutritionOverview: true,
          notificationsWeeklyReview: true,
          reviewWeekday: 1,
          trackingFocus: 'workout',
        })
      );
      installTables({
        workout_logs: [],
        weekly_reviews: [],
        nutrition_checkins: [
          { id: 'c-1', checkinDate: tomorrow.getTime(), nutritionGoalId: 'goal-1' },
        ],
      });

      await NutritionNotificationService.scheduleCheckinNotifications();

      const scheduledTypes = mockNotifications.scheduleNotificationAsync.mock.calls.map(
        ([req]) => req.content?.data?.type
      );
      expect(scheduledTypes).not.toContain('nutrition-checkin');
      expect(scheduledTypes).toContain('weekly-review');
    });
  });

  describe('nutrition overview reminder body', () => {
    const GENERIC_BODY = 'notifications.types.nutritionOverview.body';
    const overviewCalls = () =>
      mockNotifications.scheduleNotificationAsync.mock.calls.filter(
        ([req]) => req.content?.data?.type === 'nutrition-overview'
      );
    const bodyByDay = () =>
      overviewCalls().map(([req]) => ({
        date: (req.trigger as { date: Date }).date,
        body: req.content.body as string,
      }));

    beforeEach(() => {
      mockSettingsService.get.mockImplementation(
        settingsGetMock({
          notifications: true,
          notificationsNutritionOverview: true,
          notificationsWeeklyReview: true,
          reviewWeekday: 1,
          trackingFocus: 'both',
        })
      );
      jest.mocked(NutritionService.getDailyNutrients).mockResolvedValue({
        calories: 1500,
        protein: 100,
      } as any);
      jest.mocked(NutritionGoalService.getGoalForDate).mockResolvedValue({ id: 'goal-1' } as any);
      jest
        .mocked(NutritionTargetService.resolve)
        .mockResolvedValue({ totalCalories: 2000, protein: 150 } as any);
    });

    it('gives only today’s reminder the numbered body and later days the generic one', async () => {
      await NutritionNotificationService.scheduleNutritionOverview();

      const days = bodyByDay();
      const today = days.filter(
        ({ date }) => date.getFullYear() === 2026 && date.getMonth() === 9 && date.getDate() === 12
      );
      const later = days.filter(({ date }) => date.getDate() !== 12);

      expect(today).toHaveLength(1);
      expect(today[0].body).toContain('leftBoth');
      expect(today[0].body).toContain('500');
      expect(later.length).toBeGreaterThan(0);
      for (const { body } of later) {
        expect(body).toBe(GENERIC_BODY);
      }
    });

    it('uses the generic body for every day in intuitive eating mode', async () => {
      mockSettingsService.get.mockImplementation(
        settingsGetMock({
          notifications: true,
          notificationsNutritionOverview: true,
          notificationsWeeklyReview: true,
          reviewWeekday: 1,
          intuitiveEatingMode: true,
        })
      );

      await NutritionNotificationService.scheduleNutritionOverview();

      expect(bodyByDay().every(({ body }) => body === GENERIC_BODY)).toBe(true);
      expect(NutritionService.getDailyNutrients).not.toHaveBeenCalled();
    });

    it('uses the generic body while the nutrition lock scope is on', async () => {
      mockSettingsService.get.mockImplementation(
        settingsGetMock({
          notifications: true,
          notificationsNutritionOverview: true,
          notificationsWeeklyReview: true,
          reviewWeekday: 1,
          appLockScopes: ['nutrition'],
        })
      );

      await NutritionNotificationService.scheduleNutritionOverview();

      expect(bodyByDay().every(({ body }) => body === GENERIC_BODY)).toBe(true);
      expect(NutritionService.getDailyNutrients).not.toHaveBeenCalled();
    });

    it('uses the generic body while the whole-app lock is on', async () => {
      mockSettingsService.get.mockImplementation(
        settingsGetMock({
          notifications: true,
          notificationsNutritionOverview: true,
          notificationsWeeklyReview: true,
          reviewWeekday: 1,
          appLockScopes: ['app'],
        })
      );

      await NutritionNotificationService.scheduleNutritionOverview();

      expect(bodyByDay().every(({ body }) => body === GENERIC_BODY)).toBe(true);
    });

    it('uses the generic body when the lock screen shows minimal details', async () => {
      mockSettingsService.getNotificationPreferences.mockResolvedValue({
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        lockScreenDetail: 'minimal',
      });

      await NutritionNotificationService.scheduleNutritionOverview();

      expect(bodyByDay().every(({ body }) => body === GENERIC_BODY)).toBe(true);
      expect(NutritionService.getDailyNutrients).not.toHaveBeenCalled();
    });

    it('uses the generic body when there is no calorie goal', async () => {
      jest.mocked(NutritionGoalService.getGoalForDate).mockResolvedValue(null as any);

      await NutritionNotificationService.scheduleNutritionOverview();

      expect(bodyByDay().every(({ body }) => body === GENERIC_BODY)).toBe(true);
    });

    it('uses deterministic per-day identifiers and avoids cancelling or rescheduling when unchanged', async () => {
      await NutritionNotificationService.scheduleNutritionOverview();

      const scheduledFromFirstRun = overviewCalls().map(([req]) => ({
        identifier: req.identifier,
        content: req.content,
        trigger: req.trigger,
      }));
      expect(scheduledFromFirstRun.length).toBeGreaterThan(1);
      for (const item of scheduledFromFirstRun) {
        const triggerDate = (item.trigger as { date: Date }).date;
        expect(item.identifier).toBe(`nutrition-overview-${localDayStartMs(triggerDate)}`);
        expect(item.content.data?.triggerAt).toBe(triggerDate.getTime());
      }

      mockNotifications.scheduleNotificationAsync.mockClear();
      mockNotifications.cancelScheduledNotificationAsync.mockClear();
      mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue(
        scheduledFromFirstRun as any
      );

      await NutritionNotificationService.scheduleNutritionOverview();

      expect(mockNotifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
      expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    it('keeps iOS timeInterval-serialized overview notifications when data.triggerAt and copy match', async () => {
      await NutritionNotificationService.scheduleNutritionOverview();

      const iosSerialized = overviewCalls().map(([req]) => ({
        identifier: req.identifier,
        content: req.content,
        trigger: { type: 'timeInterval', seconds: 3600, repeats: false },
      }));

      mockNotifications.scheduleNotificationAsync.mockClear();
      mockNotifications.cancelScheduledNotificationAsync.mockClear();
      mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue(iosSerialized as any);

      await NutritionNotificationService.scheduleNutritionOverview();

      expect(mockNotifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
      expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    it('cancels and reschedules only today when only today’s body changes', async () => {
      await NutritionNotificationService.scheduleNutritionOverview();

      const scheduledFromFirstRun = overviewCalls().map(([req]) => ({
        identifier: req.identifier,
        content: req.content,
        trigger: req.trigger,
      }));
      const todayId = `nutrition-overview-${localDayStartMs(now)}`;

      mockNotifications.scheduleNotificationAsync.mockClear();
      mockNotifications.cancelScheduledNotificationAsync.mockClear();
      mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue(
        scheduledFromFirstRun as any
      );
      jest.mocked(NutritionService.getDailyNutrients).mockResolvedValue({
        calories: 1800,
        protein: 100,
      } as any);

      await NutritionNotificationService.scheduleNutritionOverview();

      expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
      expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(todayId);
      expect(mockNotifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
      expect(mockNotifications.scheduleNotificationAsync.mock.calls[0][0].identifier).toBe(todayId);
      expect(mockNotifications.scheduleNotificationAsync.mock.calls[0][0].content.body).toContain(
        '200'
      );
    });

    it('cancels only stale reminders and skips nutrition queries after today’s trigger time has passed', async () => {
      const lateNight = new Date(2026, 9, 12, 22, 0, 0);
      jest.setSystemTime(lateNight);

      await NutritionNotificationService.scheduleNutritionOverview();
      expect(NutritionService.getDailyNutrients).not.toHaveBeenCalled();

      const futureScheduled = overviewCalls().map(([req]) => ({
        identifier: req.identifier,
        content: req.content,
        trigger: req.trigger,
      }));
      const staleTodayId = `nutrition-overview-${localDayStartMs(lateNight)}`;

      mockNotifications.scheduleNotificationAsync.mockClear();
      mockNotifications.cancelScheduledNotificationAsync.mockClear();
      mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([
        {
          identifier: staleTodayId,
          content: {
            title: 'notifications.types.nutritionOverview.title',
            body: GENERIC_BODY,
            data: { type: 'nutrition-overview' },
          },
          trigger: { type: 'date', date: new Date(2026, 9, 12, 21, 0, 0) },
        },
        ...futureScheduled,
      ] as any);

      await NutritionNotificationService.scheduleNutritionOverview();

      expect(NutritionService.getDailyNutrients).not.toHaveBeenCalled();
      expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
      expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(staleTodayId);
      expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    it('skips cancelling when disabled or backed off and nothing is scheduled', async () => {
      overrideSettingRead(SETTINGS.notificationsNutritionOverview, async () => false);
      mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([
        { identifier: 'weekly-review-1', content: { data: { type: 'weekly-review' } } },
      ] as any);

      await NutritionNotificationService.scheduleNutritionOverview();

      expect(mockNotifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
      expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    it('cancels only nutrition-overview reminders when backed off and some are scheduled', async () => {
      mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([
        { identifier: 'nutrition-overview-1', content: { data: { type: 'nutrition-overview' } } },
        { identifier: 'weekly-review-1', content: { data: { type: 'weekly-review' } } },
      ] as any);

      await NutritionNotificationService.scheduleNutritionOverview({ backOff: true });

      expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
      expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
        'nutrition-overview-1'
      );
      expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });
  });
});
