import {
  FreshStartNotificationService,
  freshStartNotificationIdentifier,
} from '@/services/FreshStartNotificationService';
import type { FreshStartState } from '@/utils/freshStart/types';

const mockSchedule = jest.fn(async (..._args: unknown[]) => 'id');
const mockCancel = jest.fn(async (..._args: unknown[]) => undefined);
const mockNotifications = jest.fn();
const mockState = jest.fn();
const mockActivity = jest.fn();
const mockConfigure = jest.fn(async () => undefined);
const mockRequest = jest.fn();
const mockPlatform = { OS: 'ios' };

jest.mock('react-native', () => ({
  get Platform() {
    return mockPlatform;
  },
}));
jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: (...args: unknown[]) => mockSchedule(...args),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: (setting: { type: string }) =>
      setting.type === require('@/constants/settingDefinitions').SETTINGS.notifications.type
        ? mockNotifications()
        : mockState(),
  },
}));
jest.mock('@/database/repositories/ActivityRepository', () => ({
  ActivityRepository: { lastActivity: () => mockActivity() },
}));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/services/NotificationService', () => ({
  NotificationService: {
    configure: () => mockConfigure(),
    requestPermissions: () => mockRequest(),
  },
}));
jest.mock('@/services/notificationScheduling', () => ({
  cancelScheduledByType: (type: string) => mockCancel(type),
  loadNotificationPreferences: async () => ({
    quietHoursEnabled: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
    pausedUntil: null,
  }),
}));

const joined: FreshStartState = {
  seasonYear: 2026,
  status: 'joined',
  joinedAt: new Date(2026, 11, 27).getTime(),
  training: { perWeek: 2, weekdays: [0, 2], time: '18:00', remind: true },
  food: null,
};

describe('FreshStartNotificationService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 28, 10, 0));
    mockPlatform.OS = 'ios';
    mockNotifications.mockResolvedValue(true);
    mockState.mockResolvedValue(joined);
    mockActivity.mockResolvedValue({ lastWorkoutAt: null });
  });

  afterEach(() => jest.useRealTimers());

  it('does nothing on web', async () => {
    mockPlatform.OS = 'web';
    await FreshStartNotificationService.scheduleFreshStartReminders();
    expect(mockCancel).not.toHaveBeenCalled();
    expect(mockSchedule).not.toHaveBeenCalled();
  });

  it('cancels but schedules nothing with the master switch off', async () => {
    mockNotifications.mockResolvedValue(false);
    await FreshStartNotificationService.scheduleFreshStartReminders();
    expect(mockCancel).toHaveBeenCalledWith('fresh-start');
    expect(mockSchedule).not.toHaveBeenCalled();
  });

  it('schedules nothing without a joined plan', async () => {
    mockState.mockResolvedValue({ ...joined, status: 'none', joinedAt: null, training: null });
    await FreshStartNotificationService.scheduleFreshStartReminders();
    expect(mockSchedule).not.toHaveBeenCalled();
  });

  it('schedules the planned days within the horizon', async () => {
    await FreshStartNotificationService.scheduleFreshStartReminders();
    const first = new Date(2026, 11, 28, 18, 0);
    const second = new Date(2026, 11, 30, 18, 0);
    expect(mockSchedule.mock.calls.map(([arg]) => arg)).toEqual(
      [first, second].map((date) => ({
        identifier: freshStartNotificationIdentifier(date),
        content: {
          title: 'freshStart.notification.title',
          body: 'freshStart.notification.body',
          data: { type: 'fresh-start' },
        },
        trigger: { type: 'date', date },
      }))
    );
    expect(freshStartNotificationIdentifier(first)).toBe('fresh-start-2026-12-28');
  });

  it('skips today when a workout was already finished', async () => {
    mockActivity.mockResolvedValue({ lastWorkoutAt: new Date(2026, 11, 28, 8, 0).getTime() });
    await FreshStartNotificationService.scheduleFreshStartReminders();
    expect(mockSchedule).toHaveBeenCalledTimes(1);
  });

  describe('ensureReminderPermission', () => {
    it('is true when permission is granted and notifications are on', async () => {
      mockRequest.mockResolvedValue(true);
      await expect(FreshStartNotificationService.ensureReminderPermission()).resolves.toBe(true);
    });

    it('is false when permission is refused', async () => {
      mockRequest.mockResolvedValue(false);
      await expect(FreshStartNotificationService.ensureReminderPermission()).resolves.toBe(false);
    });

    it('is false when the master switch is off', async () => {
      mockRequest.mockResolvedValue(true);
      mockNotifications.mockResolvedValue(false);
      await expect(FreshStartNotificationService.ensureReminderPermission()).resolves.toBe(false);
    });

    it('is false on web', async () => {
      mockPlatform.OS = 'web';
      await expect(FreshStartNotificationService.ensureReminderPermission()).resolves.toBe(false);
    });
  });
});
