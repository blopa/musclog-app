import { SETTINGS } from '@/constants/settingDefinitions';
import { refreshAllNotifications, refreshNutritionOverview } from '@/services/notificationRefresh';
import { DEFAULT_COMEBACK_STATE } from '@/utils/comeback/comebackState';

const mockRun = jest.fn(async (..._args: unknown[]) => undefined);
const mockActivity = jest.fn();
const mockState = jest.fn();
const mockFocus = jest.fn();
const mockSettingGet = jest.fn();
const mockNotificationsEnabled = jest.fn();
const mockOverviewEnabled = jest.fn();

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('@/services/NotificationService', () => ({
  NotificationService: {
    scheduleWorkoutReminders: (options: unknown) => mockRun('workout', options),
    scheduleGoalAtRiskReminder: (options: unknown) => mockRun('goal', options),
  },
}));
jest.mock('@/services/NutritionNotificationService', () => ({
  NutritionNotificationService: {
    scheduleNutritionOverview: (options: unknown) => mockRun('overview', options),
    scheduleCheckinNotifications: (options?: unknown) => mockRun('checkin', options),
  },
}));
jest.mock('@/services/ComebackNotificationService', () => ({
  ComebackNotificationService: {
    scheduleWelcomeBack: (context: unknown) => mockRun('welcome', context),
  },
}));
jest.mock('@/database/repositories/ActivityRepository', () => ({
  ActivityRepository: { lastActivity: () => mockActivity() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: (setting: { type: string }) => {
      const { SETTINGS: settings } = require('@/constants/settingDefinitions');
      if (setting.type === settings.notifications.type) return mockNotificationsEnabled();
      if (setting.type === settings.notificationsNutritionOverview.type)
        return mockOverviewEnabled();
      return mockSettingGet(setting);
    },
  },
}));
jest.mock('@/services/YearReviewNotificationService', () => ({
  YearReviewNotificationService: {
    scheduleYearReview: (options: unknown) => mockRun('yearReview', options),
  },
}));
jest.mock('@/services/FreshStartNotificationService', () => ({
  FreshStartNotificationService: {
    scheduleFreshStartReminders: () => mockRun('freshStart'),
  },
}));
jest.mock('@/services/CycleNotificationService', () => ({
  CycleNotificationService: { scheduleMenstrualCycleNotifications: () => mockRun() },
}));

const DAY = 24 * 60 * 60 * 1000;

describe('refreshAllNotifications', () => {
  beforeEach(() => {
    mockRun.mockClear();
    mockActivity.mockClear();
    mockFocus.mockClear();
    mockSettingGet.mockClear();
    mockNotificationsEnabled.mockResolvedValue(true);
    mockOverviewEnabled.mockResolvedValue(true);
    mockActivity.mockResolvedValue({
      lastWorkoutAt: Date.now() - DAY,
      lastFoodAt: null,
      lastWeighInAt: null,
    });
    mockState.mockResolvedValue({ status: 'none' });
    mockFocus.mockResolvedValue('both');
    mockSettingGet.mockImplementation(async (setting: unknown) =>
      setting === SETTINGS.trackingFocus ? mockFocus() : mockState()
    );
  });

  const optionsFor = (name: string) => mockRun.mock.calls.find(([key]) => key === name)?.[1];

  it('re-plans every reminder family', async () => {
    await refreshAllNotifications();
    expect(mockRun).toHaveBeenCalledTimes(8);
  });

  it('passes the same back-off to the year-review planner', async () => {
    await refreshAllNotifications();
    expect(optionsFor('yearReview')).toEqual({ backOff: false });
  });

  it('a failed year-review plan does not stop the other reminders', async () => {
    const { YearReviewNotificationService } = jest.requireMock(
      '@/services/YearReviewNotificationService'
    );
    const original = YearReviewNotificationService.scheduleYearReview;
    YearReviewNotificationService.scheduleYearReview = async () => {
      throw new Error('scheduler down');
    };
    try {
      await expect(refreshAllNotifications()).resolves.toBeUndefined();
      expect(optionsFor('workout')).toEqual({ backOff: false });
    } finally {
      YearReviewNotificationService.scheduleYearReview = original;
    }
  });

  it('a failed fresh-start plan does not stop the other reminders', async () => {
    const { FreshStartNotificationService } = jest.requireMock(
      '@/services/FreshStartNotificationService'
    );
    const original = FreshStartNotificationService.scheduleFreshStartReminders;
    FreshStartNotificationService.scheduleFreshStartReminders = async () => {
      throw new Error('scheduler down');
    };
    try {
      await expect(refreshAllNotifications()).resolves.toBeUndefined();
      expect(optionsFor('workout')).toEqual({ backOff: false });
    } finally {
      FreshStartNotificationService.scheduleFreshStartReminders = original;
    }
  });

  it('keeps reminders on for someone who is active', async () => {
    await refreshAllNotifications();
    expect(optionsFor('workout')).toEqual({ backOff: false });
    expect(optionsFor('overview')).toEqual({ backOff: false });
  });

  it('backs the reminders off after two weeks of silence, but not during a comeback', async () => {
    mockActivity.mockResolvedValue({
      lastWorkoutAt: Date.now() - 40 * DAY,
      lastFoodAt: null,
      lastWeighInAt: null,
    });
    await refreshAllNotifications();
    expect(optionsFor('workout')).toEqual({ backOff: true });
    expect(optionsFor('goal')).toEqual({ backOff: true });
    expect(optionsFor('overview')).toEqual({ backOff: true });

    mockRun.mockClear();
    mockState.mockResolvedValue({ status: 'active' });
    await refreshAllNotifications();
    expect(optionsFor('workout')).toEqual({ backOff: false });
  });

  it('treats a comeback that graduated a while ago as over', async () => {
    mockState.mockResolvedValue({
      ...DEFAULT_COMEBACK_STATE,
      status: 'active',
      startedAt: Date.now() - 100 * DAY,
      adaptive: {
        durationWeeks: 4,
        outcomes: [1, 2, 3, 4].map((calendarWeek) => ({
          calendarWeek,
          goal: 'workouts',
          done: 2,
          target: 2,
        })),
      },
    });
    await refreshAllNotifications();
    expect(optionsFor('welcome')).toMatchObject({ comebackActive: false });
  });

  it('still plans reminders when the activity read fails', async () => {
    mockActivity.mockRejectedValue(new Error('db'));
    await refreshAllNotifications();
    expect(optionsFor('workout')).toEqual({ backOff: false });
  });

  it('keeps both activities active and passes both focus when trackingFocus is both', async () => {
    mockFocus.mockResolvedValue('both');
    await refreshAllNotifications();
    expect(optionsFor('workout')).toEqual({ backOff: false });
    expect(optionsFor('goal')).toEqual({ backOff: false });
    expect(optionsFor('overview')).toEqual({ backOff: false });
    expect(optionsFor('checkin')).toEqual({ focus: 'both' });
  });

  it('skips workout reminders and goal-at-risk on nutrition focus', async () => {
    mockFocus.mockResolvedValue('nutrition');
    await refreshAllNotifications();
    expect(optionsFor('workout')).toEqual({ backOff: true });
    expect(optionsFor('goal')).toEqual({ backOff: true });
    expect(optionsFor('overview')).toEqual({ backOff: false });
    expect(optionsFor('checkin')).toEqual({ focus: 'nutrition' });
  });

  it('skips nutrition overview and passes workout focus to check-ins on workout focus', async () => {
    mockFocus.mockResolvedValue('workout');
    await refreshAllNotifications();
    expect(optionsFor('workout')).toEqual({ backOff: false });
    expect(optionsFor('goal')).toEqual({ backOff: false });
    expect(optionsFor('overview')).toEqual({ backOff: true });
    expect(optionsFor('checkin')).toEqual({ focus: 'workout' });
  });

  it('defaults trackingFocus to both when reading it fails', async () => {
    mockFocus.mockRejectedValue(new Error('db'));
    await refreshAllNotifications();
    expect(optionsFor('workout')).toEqual({ backOff: false });
    expect(optionsFor('goal')).toEqual({ backOff: false });
    expect(optionsFor('overview')).toEqual({ backOff: false });
    expect(optionsFor('checkin')).toEqual({ focus: 'both' });
  });

  it('judges the back-off from the focused activity only', async () => {
    mockActivity.mockResolvedValue({
      lastWorkoutAt: Date.now() - DAY,
      lastFoodAt: Date.now() - 40 * DAY,
      lastWeighInAt: null,
    });
    mockFocus.mockResolvedValue('nutrition');
    await refreshAllNotifications();
    expect(optionsFor('overview')).toEqual({ backOff: true });
    expect(optionsFor('welcome')).toMatchObject({ comebackActive: false });
    expect((optionsFor('welcome') as { lastActivityAt: number }).lastActivityAt).toBeLessThan(
      Date.now() - 39 * DAY
    );

    mockRun.mockClear();
    mockFocus.mockResolvedValue('both');
    await refreshAllNotifications();
    expect(optionsFor('overview')).toEqual({ backOff: false });
  });

  it('still calls the planners of the unfocused activity so they cancel what they scheduled', async () => {
    mockFocus.mockResolvedValue('nutrition');
    await refreshAllNotifications();
    const names = mockRun.mock.calls.map(([key]) => key);
    expect(names).toEqual(expect.arrayContaining(['workout', 'goal']));
    expect(optionsFor('workout')).toEqual({ backOff: true });
    expect(optionsFor('goal')).toEqual({ backOff: true });

    mockRun.mockClear();
    mockFocus.mockResolvedValue('workout');
    await refreshAllNotifications();
    expect(mockRun.mock.calls.map(([key]) => key)).toContain('overview');
    expect(optionsFor('overview')).toEqual({ backOff: true });
  });
});

describe('refreshNutritionOverview', () => {
  beforeEach(() => {
    mockRun.mockClear();
    mockActivity.mockClear();
    mockFocus.mockClear();
    mockSettingGet.mockClear();
    mockNotificationsEnabled.mockResolvedValue(true);
    mockOverviewEnabled.mockResolvedValue(true);
    mockActivity.mockResolvedValue({
      lastWorkoutAt: null,
      lastFoodAt: Date.now() - DAY,
      lastWeighInAt: null,
    });
    mockState.mockResolvedValue({ status: 'none' });
    mockFocus.mockResolvedValue('both');
    mockSettingGet.mockImplementation(async (setting: unknown) =>
      setting === SETTINGS.trackingFocus ? mockFocus() : mockState()
    );
  });

  it('short-circuits before reading activity or trackingFocus when notifications are disabled', async () => {
    mockNotificationsEnabled.mockResolvedValue(false);

    await refreshNutritionOverview();

    expect(mockActivity).not.toHaveBeenCalled();
    expect(mockSettingGet).not.toHaveBeenCalled();
    expect(mockRun).toHaveBeenCalledWith('overview', { backOff: true });
  });

  it('short-circuits before reading activity or trackingFocus when nutrition overview is disabled', async () => {
    mockOverviewEnabled.mockResolvedValue(false);

    await refreshNutritionOverview();

    expect(mockActivity).not.toHaveBeenCalled();
    expect(mockSettingGet).not.toHaveBeenCalled();
    expect(mockRun).toHaveBeenCalledWith('overview', { backOff: true });
  });

  it('short-circuits before reading activity when trackingFocus is workout', async () => {
    mockFocus.mockResolvedValue('workout');

    await refreshNutritionOverview();

    expect(mockActivity).not.toHaveBeenCalled();
    expect(mockRun).toHaveBeenCalledWith('overview', { backOff: true });
  });

  it('loads comeback context and schedules with backOff false when active and enabled', async () => {
    await refreshNutritionOverview();

    expect(mockActivity).toHaveBeenCalledTimes(1);
    expect(mockRun).toHaveBeenCalledWith('overview', { backOff: false });
  });

  it('backs off after two weeks without nutrition or weigh-in activity', async () => {
    mockActivity.mockResolvedValue({
      lastWorkoutAt: Date.now() - DAY,
      lastFoodAt: Date.now() - 40 * DAY,
      lastWeighInAt: null,
    });
    mockFocus.mockResolvedValue('nutrition');

    await refreshNutritionOverview();

    expect(mockActivity).toHaveBeenCalledTimes(1);
    expect(mockRun).toHaveBeenCalledWith('overview', { backOff: true });
  });
});
